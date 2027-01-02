import { readRules } from "../core/rulesRecord.js";
import { createClock, isPeriodOver, startNextPeriod, getPeriod } from "../core/clock.js";
import { turnFloor, markDeadAt } from "../movers/moverModel.js";
import { runSlicePossession } from "../slice/runSlicePossession.js";
import { matchDefenders } from "../team/matchTeam.js";
import { mirrorZone } from "../../sets/shapes.js";
import { roll } from "../core/rolls.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { hashOutcome, hashFrames, createEventLog } from "../events/eventWriter.js";
import { createGameLog, pushGameEvent, appendPossession, markLog, cutLog } from "./gameLog.js";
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
import { createSchemeState, getSchemeNow, runSchemePicks, closeSchemeStep } from "./schemePicks.js";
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
// left-heavy one), so each possession the set is played as stored or mirrored by a seeded roll. After an offensive rebound the side stays,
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
    seed: game.seed, door: game.door, possession: state.possession, team, rules: game.rules, clock: state.clock, ratingContext: makeRatingContext(state.energy, state.injury, state.gameMorale, state.shaken), fouls: state.fouls, crew: game.crew, how: start.how, shotClock: start.shotClock,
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
function getNext(state, run, team) {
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

// A stop: the ball is dead for a reason that lets men come on (NBA rule 3, section V, item 10): a foul, a violation or a turnover nobody took, a period break, the last free throw made.
// A made field goal by itself is no stop (the clock runs and the ball is inbounded at once); a live rebound or a steal is not either (engine-v3-design).
export function isStop(run) {
  if (run.end === "offensiveRebound") {
    return false;
  }
  const how = getNextStart(run.log.events, run.end).how;
  if (how === "madeBasket") {
    return run.log.events.some(function (event) { return event.type === "freeThrows"; });
  }
  return how === "deadBall";
}

function endOfGame(game, state, score) {
  const clock = state.clock;
  const overtimes = clock.periodIndex + 1 - game.rules.quarters;
  return clock.periodIndex + 1 >= game.rules.quarters && (score.home !== score.away || overtimes >= game.rules.maxOvertimes);
}

// One possession of the loop and what follows it (the period's end, the stop's changes, the timeouts), played on `work` ({ state, clock, periods, current, last, done }) with a log of
// its own (`log`: ids from 0, the score and the head of the game log at the step's start). Sets work.done at the end of the game.
function playStep(game, work, log) {
  const { state, periods, clock, current } = work;
  const run = runSlicePossession(makeSetup(game, state, log, current.team, current.start, current.floor));
  appendPossession(log, run.log);
  applyForcedChanges(state, run.changes);
  settleEnergy(state, run);
  noteInjuries(state, run);
  settleMorale(state, run);
  state.possession += 1;
  work.last = { team: current.team, floor: run.floor };
  if (isPeriodOver(clock)) {
    pushGameEvent(log, "periodEnd", current.team, { periodName: getPeriod(clock) });
    periods.push({ name: getPeriod(clock), score: { ...log.score } });
    if (endOfGame(game, state, log.score)) {
      work.done = true;
      return;
    }
    recoverBreak(state, game.rules);
    runCoachChanges(game, state, log, work.last.floor, current.team);
    runSchemePicks(game, state, log, "period");
    runHumanSettings(game, state, log, current.team);
    startNextPeriod(clock);
    resetTeamFouls(state.fouls);
    state.timeouts = getTimeoutsOfPeriod(game.rules, clock.periodIndex);
    work.current = getPeriodStart(game, state, work.last);
    pushGameEvent(log, "periodStart", work.current.team, { periodName: getPeriod(clock) });
    return;
  }
  if (isStop(run)) {
    runCoachChanges(game, state, log, run.floor, current.team);
  }
  work.current = runTimeouts(game, state, log, runInjuryStop(state, log, getNext(state, run, current.team)));
}

// One step of the machine, all or nothing: a game with a door (a human's answers) plays the step on a copy and only a finished step is put into the
// machine, so a PromptNeeded thrown from inside it leaves the machine as it was, and the page's log at a prompt is the game log plus the part of the possession played (humanGame.js). A game
// without a door plays on the machine itself (the copy costs about a fifth of a game's time). The step's own log is appended to the game log when the step is done.
export function stepGame(m) {
  const work = m.game.door === undefined ? m : structuredClone({ state: m.state, clock: m.clock, current: m.current, last: m.last, periods: m.periods, done: m.done });
  const log = createEventLog(work.clock);
  Object.assign(log, { score: { ...m.log.score }, possession: m.log.possession, team: m.log.team, attackDir: m.log.attackDir });
  playStep(m.game, work, log);
  closeSchemeStep(work.state, log);
  if (work !== m) {
    Object.assign(m, { state: work.state, clock: work.clock, current: work.current, last: work.last, periods: work.periods, done: work.done });
    m.log.clock = work.clock;
  }
  appendPossession(m.log, log);
}

// A place to come back to (the human-answer interface's undo): the parts of the machine as they are now, by reference, and the log's length and head. A step with a door plays on a
// copy and puts new parts in, so the parts held here are never changed afterwards; only the game log grows, and `rewindGame` cuts it back.
export function markGame(m) {
  return { state: m.state, clock: m.clock, current: m.current, last: m.last, periods: m.periods, done: m.done, log: markLog(m.log) };
}

export function rewindGame(m, mark) {
  const { log, ...parts } = mark;
  Object.assign(m, parts);
  cutLog(m.log, log);
  m.log.clock = m.clock;
}

// The game as a machine that goes one step at a time (the human-answer interface steps it, js/match3/flow/humanGame.js; runGame runs it to the end). `door` (optional) is the
// decision door (core/decideDoor.js): who of the ten is asked, and the answers so far.
export function createGameMachine(game, door) {
  const rules = readRules(game.rules);
  game = { ...game, rules, door };
  const clock = createClock(rules);
  const state = { ...createLineupState(game), clock, fouls: createFoulState(rules.personalFoulLimit), possession: 0, openingWinner: null, timeouts: getTimeoutsOfPeriod(rules, 0), schemes: null, schemeCarry: [], schemeMark: 0 };
  state.schemes = createSchemeState(game);
  const log = createGameLog(clock);
  const start = getTip(game, state);
  state.openingWinner = start.team;
  pushGameEvent(log, "periodStart", start.team, { periodName: getPeriod(clock) });
  noteStartingSettings(state, log, start.team);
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
