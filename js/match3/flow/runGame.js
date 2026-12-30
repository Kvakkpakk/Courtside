import { readRules } from "../core/rulesRecord.js";
import { createClock, isPeriodOver, startNextPeriod, getPeriod } from "../core/clock.js";
import { turnFloor, markDeadAt } from "../movers/moverModel.js";
import { createRouteCache } from "../movers/routeCache.js";
import { runSlicePossession } from "../slice/runSlicePossession.js";
import { matchDefenders } from "../team/matchTeam.js";
import { mirrorZone } from "../../sets/shapes.js";
import { roll } from "../core/rolls.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { hashOutcome, hashFrames } from "../events/eventWriter.js";
import { ATTACK_DIRECTION } from "../../../data/match3/courtGeometryConfig.js";
import { createGameLog, pushGameEvent, appendPossession } from "./gameLog.js";
import { buildBox } from "./boxScore.js";
import { getNextStart } from "./nextStart.js";
import { getTipOff, getPeriodStarter, makeTipFloor, runTipOff } from "./tipOff.js";
import { runBringUp } from "./advance.js";
import { runInbound } from "./inbound.js";
import { createLineupState, applyForcedChanges, settleEnergy, recoverBreak, runCoachChanges } from "./lineups.js";
import { makeRatingContext } from "./energy.js";
import { createFoulState, resetTeamFouls } from "../fouls/foulState.js";
import { getTimeoutsOfPeriod, runTimeouts } from "./timeouts.js";
import { settleMorale } from "./morale.js";
import { createSchemeState, getSchemeNow, runSchemePicks } from "./schemePicks.js";
import { getUnitsLeft } from "./coachSubs.js";
import { noteInjuries, runInjuryStop } from "./injuryStop.js";
import { runHumanSettings, noteStartingSettings } from "./settingsStep.js";

// Rules (rule-inventory): GAME-01, GAME-26.
// A whole game (docs/planned/flow-plan.md, "runGame"; GAME-05, GAME-06, GAME-08, GAME-13, GAME-14). Fixed five against five; shooting fouls and free throws (fouls/), the other fouls, substitutions and timeouts (flow/timeouts.js).
// The loop: a possession is run by the slice's `runSlicePossession` with the way into it that its start asks for (tip, inbound, bring-up, none for an offensive rebound); what
// ended it says how the next one starts (nextStart.js); a period ends when the clock says so (the buzzer rule is the clock's); overtime while tied, up to rules.maxOvertimes.
//
// game: { seed, teams: { home, away } (matchTeam objects: players, playersById, assignment, zoneOf, setId), rules? }.
// Returns { log: { events, frames, score }, score, box, periods, possessions, hash, clock }.
const OTHER = { home: "away", away: "home" };
const MAX_POSSESSIONS = 2000;

function matchupOf(offense, defense) {
  const byId = matchDefenders(offense, defense);
  const matchup = {};
  for (const id of Object.keys(byId)) {
    matchup[id] = byId[id].id;
  }
  return matchup;
}

// The zone of every man in the set for this possession. A shape and its left-right mirror are the same shape (js/sets/shapes.js), but a set is stored as one of the two (the
// left-heavy one), so each possession the set is played as stored or mirrored by a seeded roll (30 Dec, Ola: left and right balanced). After an offensive rebound the side stays,
// so nobody runs across the court to a mirrored slot.
function getZonesThisPossession(game, state, team, start, offense) {
  if (state.mirrored === undefined) {
    state.mirrored = {};
  }
  if (start.how !== "offensiveRebound" || state.mirrored[team] === undefined) {
    state.mirrored[team] = roll(game.seed, state.possession, ROLL_NAMES.SET_SIDE, team === "home" ? 1 : 2, 0) < 0.5;
  }
  if (!state.mirrored[team]) {
    return offense.zoneOf;
  }
  const mirrored = {};
  for (const id of Object.keys(offense.zoneOf)) {
    mirrored[id] = mirrorZone(offense.zoneOf[id]);
  }
  return mirrored;
}

// The setup of one possession for the side `team` with the start `start` ({ how, handlerId? }) and the floor it starts from (undefined: the tip builds its own).
function makeSetup(game, state, log, team, start, floor) {
  const offense = state.teams[team];
  const defense = state.teams[OTHER[team]];
  const setup = {
    seed: game.seed, door: game.door, possession: state.possession, team, rules: game.rules, clock: state.clock, routeCache: state.routeCache, ratingContext: makeRatingContext(state.energy, state.injury, state.gameMorale, state.shaken), fouls: state.fouls, crew: game.crew, how: start.how, shotClock: start.shotClock,
    offense: { players: offense.players, bench: state.benches[team], settings: state.settings[team], assignment: offense.assignment, zoneOf: getZonesThisPossession(game, state, team, start, offense), setId: offense.setId },
    defense: { players: defense.players, bench: state.benches[OTHER[team]], scheme: getSchemeNow(state, OTHER[team], log.score[OTHER[team]] - log.score[team], getUnitsLeft(state.clock)) }, matchup: matchupOf(offense, defense), floor,
  };
  if (start.how === "tip") {
    setup.tip = start.tip;
    setup.ballPoint = { x: 0, y: 47 };
    setup.floor = makeTipFloor(setup, start.tip.winnerId, start.tip.loserId);
    setup.advance = runTipOff;
  } else if (start.how === "offensiveRebound") {
    setup.handlerId = start.handlerId;
  } else if (start.how === "defensiveRebound" || start.how === "steal") {
    setup.handlerId = start.handlerId;
    setup.advance = runBringUp;
  } else {
    setup.advance = runInbound;
    setup.afterTimeout = start.afterTimeout === true;
  }
  return setup;
}

// The jump ball of the opening and of each overtime.
function getTip(game, state) {
  const sides = { home: state.teams.home.players, away: state.teams.away.players };
  const tip = getTipOff(sides, game.seed, state.possession, state.clock.periodIndex + 1);
  return { how: "tip", tip, team: tip.side };
}

// How the possession after `run` (played by `team`) starts: the side that has the ball, the start, and the floor turned for it.
function getNext(game, state, run, team) {
  const next = getNextStart(run.log.events, run.end);
  if (run.end === "offensiveRebound") {
    const rebound = run.log.events.filter(function (event) { return event.type === "rebound"; }).pop();
    return { team, start: { how: "offensiveRebound", handlerId: rebound.actor }, floor: run.floor };
  }
  if (run.end === "keepBall") {
    markDeadAt(run.floor);
    // A foul that only stopped the play (no throws) goes on with the shot clock it had, at least the short clock; a flagrant foul with throws starts a full one.
    const thrown = run.log.events.some(function (event) { return event.type === "freeThrows"; });
    return { team, start: thrown ? next : { ...next, shotClock: state.clock.shotClock }, floor: run.floor };
  }
  const other = OTHER[team];
  turnFloor(run.floor, matchupOf(state.teams[other], state.teams[team]));
  return { team: other, start: next, floor: run.floor };
}

// The start of a period after the first: Q2 to Q4 an inbound for the arrow's team (the floor of the last possession, turned if the other side has it), an overtime a jump ball.
function getPeriodStart(game, state, last) {
  const period = state.clock.periodIndex + 1;
  if (period > game.rules.quarters) {
    const start = getTip(game, state);
    return { team: start.team, start, floor: undefined };
  }
  const team = getPeriodStarter(period, state.openingWinner);
  if (team !== last.team) {
    turnFloor(last.floor, matchupOf(state.teams[team], state.teams[last.team]));
  }
  return { team, start: { how: "periodStart" }, floor: last.floor };
}

// A stop: the ball is dead (a made basket, a turnover nobody took, a flagrant foul), so men may come on. After a live rebound or a steal the floor goes on (engine-v3-design).
function isStop(run) {
  return run.end !== "offensiveRebound" && ["madeBasket", "deadBall"].includes(getNextStart(run.log.events, run.end).how);
}

function endOfGame(game, state, score) {
  const clock = state.clock;
  const overtimes = clock.periodIndex + 1 - game.rules.quarters;
  return clock.periodIndex + 1 >= game.rules.quarters && (score.home !== score.away || overtimes >= game.rules.maxOvertimes);
}

// One possession of the loop and what follows it (the period's end, the stop's changes, the timeouts); sets m.done at the end of the game.
export function stepGame(m) {
  const { game, state, log, periods, clock } = m;
  const current = m.current;
  const run = runSlicePossession(makeSetup(game, state, log, current.team, current.start, current.floor));
  appendPossession(log, run.log);
  applyForcedChanges(state, run.changes);
  settleEnergy(state, run);
  noteInjuries(state, run);
  settleMorale(state, run);
  state.possession += 1;
  m.last = { team: current.team, floor: run.floor };
  if (isPeriodOver(clock)) {
    pushGameEvent(log, "periodEnd", current.team, { periodName: getPeriod(clock) });
    periods.push({ name: getPeriod(clock), score: { ...log.score } });
    if (endOfGame(game, state, log.score)) {
      m.done = true;
      return;
    }
    recoverBreak(state, game.rules);
    runCoachChanges(game, state, log, m.last.floor, current.team);
    runSchemePicks(game, state, log, "period");
    runHumanSettings(game, state, log, current.team);
    startNextPeriod(clock);
    resetTeamFouls(state.fouls);
    state.timeouts = getTimeoutsOfPeriod(game.rules, clock.periodIndex);
    m.current = getPeriodStart(game, state, m.last);
    pushGameEvent(log, "periodStart", m.current.team, { periodName: getPeriod(clock) });
    return;
  }
  if (isStop(run)) {
    runCoachChanges(game, state, log, run.floor, current.team);
  }
  m.current = runTimeouts(game, state, log, runInjuryStop(game, state, log, getNext(game, state, run, current.team)));
}

// The game as a machine that goes one step at a time (the human-answer interface steps it, js/match3/flow/humanGame.js; runGame runs it to the end). `door` (optional) is the
// decision door (core/decideDoor.js): who of the ten is asked, and the answers so far.
export function createGameMachine(game, door) {
  const rules = readRules(game.rules);
  game = { ...game, rules, door };
  const clock = createClock(rules);
  const state = { ...createLineupState(game), clock, fouls: createFoulState(rules.personalFoulLimit), possession: 0, routeCache: game.routeCache === undefined ? createRouteCache() : game.routeCache, openingWinner: null, timeouts: getTimeoutsOfPeriod(rules, 0), schemes: null, schemeFrom: 0 };
  state.schemes = createSchemeState(game);
  const log = createGameLog(clock);
  const start = getTip(game, state);
  state.openingWinner = start.team;
  pushGameEvent(log, "periodStart", start.team, { periodName: getPeriod(clock) });
  noteStartingSettings(game, state, log, start.team);
  return { game, state, log, clock, periods: [], current: { team: start.team, start, floor: undefined }, last: null, done: false };
}

export function getGameResult(m) {
  const { game, state, log } = m;
  const roster = function (side) { return game.teams[side].players.concat((game.benches || {})[side] || []).map(function (p) { return p.id; }); };
  const sides = { home: roster("home"), away: roster("away") };
  return { log, score: log.score, box: buildBox(log.events, sides), periods: m.periods, possessions: state.possession, hash: hashOutcome(log.events) + hashFrames(log.frames), clock: m.clock };
}

export function runGame(game) {
  const m = createGameMachine(game, undefined);
  while (!m.done && m.state.possession < MAX_POSSESSIONS) {
    stepGame(m);
  }
  return getGameResult(m);
}
