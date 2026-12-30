import { createMatchTeam } from "../team/matchTeam.js";
import { isOut } from "../fouls/foulState.js";
import { createEnergy, updateEnergy, recoverAtBreak } from "./energy.js";
import { chooseEnergyChanges, getSeenEnergy, getSideWinChance, getUnitsLeft } from "./coachSubs.js";
import { chooseCapChanges, chooseFoulTroubleChanges, chooseLateChanges, isInFoulTrouble } from "./coachStages.js";
import { swapOnFloor } from "./substitutions.js";
import { pushGameEvent } from "./gameLog.js";
import * as config from "../../../data/match3/energyConfig.js";
import { noteAnnoyed } from "./morale.js";
import * as coachStageConfig from "../../../data/match3/coachStageConfig.js";
import { isCoachAsked, askCoach } from "./coachDoor.js";
import { createSettings } from "./settingsStep.js";
import { ROLL_NAMES } from "../core/rollNames.js";

// Who is on the floor and how tired they are, for the game loop (docs/planned/flow-plan.md "Stamina and the coach's energy changes"). The state holds the teams on the floor (match
// team objects), the benches (men not on the floor and not out), the energy of every man, the second each man came on, and the playersById of both rosters.

const OTHER = { home: "away", away: "home" };

export function createLineupState(game) {
  const benches = { home: ((game.benches || {}).home || []).slice(), away: ((game.benches || {}).away || []).slice() };
  const everyone = [];
  const playersById = {};
  for (const side of ["home", "away"]) {
    for (const player of game.teams[side].players.concat(benches[side])) {
      everyone.push(player.id);
      playersById[player.id] = player;
    }
  }
  const stintStart = {};
  for (const side of ["home", "away"]) {
    for (const player of game.teams[side].players) {
      stintStart[player.id] = 0;
    }
  }
  // keepSets (the harness, 27 Dec): a change of player keeps the team's set instead of picking the best fit again, so a game can be run with a chosen set from start to end.
  return { teams: { ...game.teams }, benches, playersById, energy: createEnergy(everyone), stintStart, played: {}, injury: {}, gameMorale: {}, shaken: {}, settings: createSettings(game), leavers: [], coachStep: 0, keepSets: game.keepSets === true };
}

export function putIn(state, side, outId, inId, keepOut) {
  const team = state.teams[side];
  const incoming = state.benches[side].find(function (player) { return player.id === inId; });
  const leaving = team.players.find(function (player) { return player.id === outId; });
  state.benches[side] = state.benches[side].filter(function (player) { return player.id !== inId; }).concat(keepOut ? [] : [leaving]);
  state.teams[side] = createMatchTeam(team.players.map(function (player) { return player.id === outId ? incoming : player; }), state.keepSets ? team.setId : undefined);
  state.stintStart[inId] = state.clock.played;
}

// A forced change made during the possession (flow/substitutions.js): the floor already has the new man; the lineup, the bench and the stint follow. A man who is out is not kept.
export function applyForcedChanges(state, changes) {
  for (const change of changes) {
    putIn(state, change.side, change.outId, change.inId, true);
    state.benches[change.side] = state.benches[change.side].filter(function (player) { return !isOut(state.fouls, player.id); });
  }
}

// What the possession cost: the men on the floor at its end lose energy, the rest recover.
export function settleEnergy(state, run) {
  const end = run.log.events[run.log.events.length - 1];
  updateEnergy(state.energy, state.playersById, end.onFloor, run.log.events, run.units);
  for (const id of end.onFloor) {
    state.played[id] = (state.played[id] || 0) + run.units;
  }
}

export function recoverBreak(state, rules) {
  const halftime = state.clock.periodIndex === rules.quarters / 2 - 1;
  recoverAtBreak(state.energy, state.playersById, halftime ? config.RECOVERY_HALFTIME : config.RECOVERY_QUARTER_BREAK);
}

function getSideView(game, state, log, side) {
  const lineup = state.teams[side].players;
  const coach = (game.coaches || {})[side];
  const fatigueManagement = coach === undefined || coach.fatigueManagement === undefined ? config.DEFAULT_FATIGUE_MANAGEMENT : coach.fatigueManagement;
  const tactics = coach === undefined || coach.tactics === undefined ? coachStageConfig.DEFAULT_TACTICS : coach.tactics;
  const cap = game.rules.playerUnitsCap;
  const capped = new Set(lineup.concat(state.benches[side]).filter(function (player) { return cap !== null && (state.played[player.id] || 0) >= cap; }).map(function (player) { return player.id; }));
  const bench = state.benches[side].filter(function (player) { return !isOut(state.fouls, player.id); });
  const seen = {};
  for (const player of lineup.concat(bench)) {
    seen[player.id] = getSeenEnergy(game, state.possession, player.id, state.energy[player.id], fatigueManagement);
  }
  const stint = {};
  for (const player of lineup) {
    stint[player.id] = state.clock.played - state.stintStart[player.id];
  }
  const margin = log.score[side] - log.score[OTHER[side]];
  return {
    seed: game.seed, possession: state.possession, lineup, bench, energy: state.energy, stint, seen, fatigueManagement, tactics, played: state.played, fouls: state.fouls.personal, capped, margin,
    unitsLeft: getUnitsLeft(state.clock), winChance: getSideWinChance(margin, getUnitsLeft(state.clock)),
  };
}

// The view the energy stage works from: the men who are capped or in foul trouble do not come on for it.
function getEnergyView(game, state, log, side) {
  const view = getSideView(game, state, log, side);
  return { ...view, bench: view.bench.filter(function (player) { return !view.capped.has(player.id) && !isInFoulTrouble(view, player.id, game.rules.personalFoulLimit); }) };
}

// The changes a coach would make now (flow/coachSubs.js), each with its gain; nothing is changed (the timeout reads them, runCoachChanges makes them).
export function getEnergyChanges(game, state, log, side) {
  return chooseEnergyChanges(getEnergyView(game, state, log, side));
}

// At a stop each coach changes men in stages (GAME-22), each seeing the lineup the stage before left: those who have used their minutes, those in foul trouble, the tired (flow/coachSubs.js),
// then the late lineup (flow/coachStages.js). The floor is the one of the possession just played; the new man takes the old man's place on it.
export function runCoachChanges(game, state, log, floor, team) {
  const limit = game.rules.personalFoulLimit;
  const stages = [
    { reason: "capped", choose: function (side) { return chooseCapChanges(getSideView(game, state, log, side)); } },
    { reason: "foulTrouble", choose: function (side) { return chooseFoulTroubleChanges(getSideView(game, state, log, side), limit); } },
    { reason: "energy", choose: function (side) { return getEnergyChanges(game, state, log, side); } },
    { reason: "late", choose: function (side) { return chooseLateChanges(getSideView(game, state, log, side)); } },
  ];
  // A human coach decides first for his side: the engine's changes as they are (the default), none, or his own swaps one at a time.
  const handled = new Set();
  for (const side of ["home", "away"]) {
    if (isCoachAsked(game, side) && askHumanChanges(game, state, log, floor, team, side) === "none") {
      handled.add(side);
    }
  }
  for (const stage of stages) {
    for (const side of ["home", "away"]) {
      if (handled.has(side)) {
        continue;
      }
      for (const change of stage.choose(side)) {
        if (stage.reason === "foulTrouble") {
          noteAnnoyed(log, team, side, state.teams[side].players.find(function (p) { return p.id === change.outId; }));
        }
        swapOnFloor(floor, change.outId, change.inId);
        putIn(state, side, change.outId, change.inId, false);
        pushGameEvent(log, "substitution", team, { actor: change.outId, side, outId: change.outId, inId: change.inId, reason: stage.reason });
      }
    }
  }
}

const MAX_HUMAN_SWAPS = 5;

// The human coach's changes at a stop. The first prompt offers "engine" (the engine's own stages, the default), "none" and every swap of a man on the floor for one on the bench; after a swap of
// his the prompt offers "done" (the default) and the swaps again, up to MAX_HUMAN_SWAPS. Returns "engine" (the stages run for his side) or "none" (they do not).
function askHumanChanges(game, state, log, floor, team, side) {
  for (let swaps = 0; swaps < MAX_HUMAN_SWAPS; swaps++) {
    const view = getSideView(game, state, log, side);
    const list = [];
    if (swaps === 0) {
      list.push({ id: "engine", detail: {} }, { id: "none", detail: {} });
    } else {
      list.push({ id: "done", detail: {} });
    }
    for (const out of view.lineup) {
      for (const incoming of view.bench) {
        list.push({ id: "sub:" + out.id + ":" + incoming.id, detail: { outId: out.id, inId: incoming.id, seenOut: view.seen[out.id], seenIn: view.seen[incoming.id], fouls: view.fouls[out.id] || 0 } });
      }
    }
    const answer = askCoach(game, state, side, ROLL_NAMES.COACH_SUBS, list, swaps === 0 ? "engine" : "done");
    if (answer === "engine" || answer === "none") {
      return answer;
    }
    if (answer === "done") {
      return "none";
    }
    const chosen = list.find(function (option) { return option.id === answer; }).detail;
    swapOnFloor(floor, chosen.outId, chosen.inId);
    putIn(state, side, chosen.outId, chosen.inId, false);
    pushGameEvent(log, "substitution", team, { actor: chosen.outId, side, outId: chosen.outId, inId: chosen.inId, reason: "coach" });
  }
  return "none";
}
