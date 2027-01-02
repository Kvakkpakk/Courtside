import { createMatchTeam } from "../match3/team/matchTeam.js";
import { getCrew } from "../match3/rules/foulCalls.js";
import { addResultUnits } from "../progression/resultUnits.js";
import { addFoulStats, addFoulRecords } from "./foulBoards.js";
import { getGameCalls } from "../league/referees.js";
import { getPlayerLines } from "./readers/gameLines.js";
import { readFoulRecords, getResultCalls } from "./readers/gameFouls.js";
import { readGrievances } from "./readers/gameGrievances.js";
import { runGame } from "../match3/flow/runGame.js";
import { STARTER_COUNT } from "../../data/match3/seasonMatchConfig.js";
import { UNITS_PER_MINUTE } from "../../data/match3/readersConfig.js";

// What the season files of a finished match, of a match3 game (layer 5). A summary: { score, lines: { home: { id: line }, away }, grievances,
// addUnits(playersById), addFouls(season), getCalls }. A line has the season's stat fields and `minutes`.
export function summaryOfResult(result, sides) {
  return {
    score: result.score,
    lines: getPlayerLines(result, sides),
    grievances: readGrievances(result),
    addUnits: function (playersById) { addResultUnits(result, playersById); },
    addFouls: function (season) { addFoulRecords(season, readFoulRecords(result)); },
    getCalls: function () { return getResultCalls(result); },
  };
}

// The game record of a match3 game from two rosters: the first five of each roster start, the rest are the bench, the crew is picked by the seed, a minutes cap becomes a cap in units.
// options: { seed, referees, minutesCap (minutes or undefined), foulFloor, coaches: { home, away }, control }. Used by the season and by the game page.
export function buildMatchSetup(rosters, options) {
  const teams = {};
  const benches = {};
  for (const side of ["home", "away"]) {
    teams[side] = createMatchTeam(rosters[side].slice(0, STARTER_COUNT));
    benches[side] = rosters[side].slice(STARTER_COUNT);
  }
  const rules = { foulFloor: options.foulFloor || 0 };
  if (options.minutesCap !== undefined && options.minutesCap !== null) {
    rules.playerUnitsCap = options.minutesCap * UNITS_PER_MINUTE;
  }
  const setup = { seed: options.seed, teams, benches, rules, coaches: options.coaches, crew: getCrew(options.referees, options.seed) };
  return options.control === undefined ? setup : { ...setup, control: options.control };
}

// Plays a match with match3 (see buildMatchSetup). Returns { result, summary }.
export function playMatch3(rosters, options) {
  const ids = {};
  for (const side of ["home", "away"]) {
    ids[side] = rosters[side].map(function (player) { return player.id; });
  }
  const result = runGame(buildMatchSetup(rosters, options));
  return { result, summary: summaryOfResult(result, ids) };
}
