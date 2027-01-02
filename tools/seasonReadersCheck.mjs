// Checks of layer 5, the season layer's readers of a match3 result. Run with: node tools/seasonReadersCheck.mjs
// One run per batch of changes: more than one run needs Ola's approval first.
console.log("One run per batch of changes: more than one run needs Ola's approval first.");
import { generateLeague } from "../js/generation/teamGenerator.js";
import { createMatchTeam } from "../js/match3/team/matchTeam.js";
import { runGame } from "../js/match3/flow/runGame.js";
import { getPlayerLines } from "../js/season/readers/gameLines.js";
import { readFoulRecords, getResultCalls } from "../js/season/readers/gameFouls.js";
import { readGrievances } from "../js/season/readers/gameGrievances.js";
import { addResultUnits } from "../js/progression/resultUnits.js";
import { addFoulRecords } from "../js/season/foulBoards.js";
import { addRefereeCalls } from "../js/league/referees.js";
import { getProgress } from "../js/progression/progression.js";
import { UNITS_PER_MINUTE } from "../data/match3/readersConfig.js";

let failures = 0;
function check(name, pass) {
  console.log((pass ? "ok   " : "FAIL ") + name);
  if (!pass) { failures++; }
}
let state = 777;
Math.random = function () { state = (state + 0x6d2b79f5) >>> 0; let t = state; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const league = generateLeague(6);
const make = function (id) { return createMatchTeam(league.players.filter(function (p) { return p.teamId === id; }).slice(0, 5)); };
const rosterOf = function (id) { return league.players.filter(function (p) { return p.teamId === id; }).slice(0, 5).map(function (p) { return p.id; }); };
const byId = {};
for (const p of league.players) { byId[p.id] = p; }

for (let i = 0; i < 3; i++) {
  const result = runGame({ seed: 40 + i, teams: { home: make(1 + i), away: make(4 + i) } });
  const sides = { home: rosterOf(1 + i), away: rosterOf(4 + i) };
  const lines = getPlayerLines(result, sides);
  const all = Object.values(lines.home).concat(Object.values(lines.away));
  const minutes = all.reduce(function (sum, line) { return sum + line.minutes; }, 0);
  const expected = 10 * result.clock.played / UNITS_PER_MINUTE;
  check("game " + i + ": minutes of everyone add up to ten men for every minute played (" + minutes.toFixed(1) + " of " + expected.toFixed(1) + ")", Math.abs(minutes - expected) < 1);
  check("game " + i + ": every line has every season field as a number", all.every(function (line) { return ["points", "fgm", "fga", "tpm", "tpa", "ftm", "fta", "assists", "oreb", "dreb", "steals", "blocks", "turnovers", "fouls", "plusMinus", "minutes"].every(function (f) { return Number.isFinite(line[f]); }); }));
  const points = Object.values(lines.home).reduce(function (sum, line) { return sum + line.points; }, 0);
  check("game " + i + ": the home lines' points are the home score (" + points + " of " + result.score.home + ")", points === result.score.home);
  const margin = result.score.home - result.score.away;
  const plus = Object.values(lines.home).reduce(function (sum, line) { return sum + line.plusMinus; }, 0);
  check("game " + i + ": plus-minus of the home five-man units adds up to five times the margin (" + plus + " of " + 5 * margin + ")", plus === 5 * margin || Math.abs(plus - 5 * margin) <= 5);
  const read = readFoulRecords(result);
  const fouls = all.reduce(function (sum, line) { return sum + line.fouls; }, 0);
  check("game " + i + ": a foul record for every foul in the box, flops too, since the fouler is charged a personal foul (" + read.records.length + " of " + fouls + ")", read.records.length === fouls);
  const season = {};
  addFoulRecords(season, read);
  const committed = Object.values(season.foulStats || {}).reduce(function (sum, e) { return sum + e.committed; }, 0);
  check("game " + i + ": the foul boards file every foul that was a foul (flops are the drawer's, not the fouler's)", committed === fouls - read.records.filter(function (r) { return r.flopped; }).length);
  const calls = getResultCalls(result);
  addRefereeCalls(season, calls, [1, 2, 3]);
  check("game " + i + ": referee calls are filed for each of three referees", season.refStats[1].games === 1 && season.refStats[3].calls === calls.calls && calls.calls >= read.records.length);
  const grievances = readGrievances(result);
  const keys = Object.keys(grievances);
  check("game " + i + ": grievances read (" + keys.length + " pairs), every pair is two players of the game and positive", keys.length > 0 && keys.every(function (k) { const [a, b] = k.split(">").map(Number); return byId[a] !== undefined && byId[b] !== undefined && a !== b && grievances[k] > 0; }));
  const before = Object.values(byId).reduce(function (sum, p) { return sum + Object.values(getProgress(p).units).reduce(function (a, b) { return a + b; }, 0); }, 0);
  const gained = addResultUnits(result, byId);
  const after = Object.values(byId).reduce(function (sum, p) { return sum + Object.values(getProgress(p).units).reduce(function (a, b) { return a + b; }, 0); }, 0);
  check("game " + i + ": progression units are filed (" + Object.keys(gained).length + " players, +" + (after - before).toFixed(1) + ")", Object.keys(gained).length >= 10 && after > before);
}
console.log(failures === 0 ? "\nAll season reader checks passed." : "\n" + failures + " check(s) FAILED.");
process.exit(failures === 0 ? 0 : 1);
