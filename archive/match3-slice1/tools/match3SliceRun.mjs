// Runs many possessions of the vertical slice and reports what the gate needs: determinism, units per possession, points per possession, the share of ways
// a possession ends, speed. Run with: node tools/match3SliceRun.mjs [--possessions 4000] [--games 40]
import { generateLeague } from "../../../js/generation/teamGenerator.js";
import { createMatchTeam, matchDefenders } from "../../../js/match/matchTeam.js";
import { runSlicePossession } from "../js/match3/slice/runSlicePossession.js";
import { hashOutcome, hashFrames } from "../js/match3/events/eventWriter.js";

function option(name, fallback) {
  const index = process.argv.indexOf("--" + name);
  return index === -1 ? fallback : Number(process.argv[index + 1]);
}
const POSSESSIONS = option("possessions", 4000);

let state = 12345;
Math.random = function () {
  state = (state + 0x6d2b79f5) >>> 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const league = generateLeague(6);
function roster(teamId) {
  return league.players.filter(function (player) { return player.teamId === teamId; }).slice(0, 5);
}
const teams = [1, 2, 3, 4, 5, 6].map(function (id) { return createMatchTeam(roster(id)); });

function setupFor(index) {
  const side = index % 6;
  const offense = teams[side];
  const defense = teams[(side + 1 + (Math.floor(index / 6) % 5)) % 6];
  const matchup = {};
  const byId = matchDefenders(offense, defense);
  for (const id of Object.keys(byId)) {
    matchup[id] = byId[id].id;
  }
  return { seed: 7, possession: index, team: index % 2 === 0 ? "home" : "away", offense: { players: offense.players, assignment: offense.assignment, zoneOf: offense.zoneOf, setId: offense.setId }, defense: { players: defense.players }, matchup };
}

const t0 = performance.now();
const ends = {};
const choices = {};
let units = 0;
let points = 0;
let events = 0;
let frames = 0;
let drives = 0;
let stopped = 0;
let kicks = 0;
const outcome = [];
const frameHashes = [];
for (let i = 0; i < POSSESSIONS; i++) {
  const run = runSlicePossession(setupFor(i));
  ends[run.end] = (ends[run.end] || 0) + 1;
  choices[run.choice] = (choices[run.choice] || 0) + 1;
  units += run.units;
  points += run.points;
  events += run.log.events.length;
  frames += run.log.frames.length;
  for (const event of run.log.events) {
    if (event.type === "drive") {
      drives++;
      if (event.stopped) {
        stopped++;
      }
    }
    if (event.type === "pass") {
      kicks++;
    }
  }
  outcome.push(hashOutcome(run.log.events));
  frameHashes.push(hashFrames(run.log.frames));
}
const seconds = (performance.now() - t0) / 1000;

// Determinism: the same setups again give the same hashes.
const again = [];
for (let i = 0; i < POSSESSIONS; i++) {
  again.push(hashOutcome(runSlicePossession(setupFor(i)).log.events));
}
const deterministic = again.every(function (hash, i) { return hash === outcome[i]; });

console.log("possessions " + POSSESSIONS + " in " + seconds.toFixed(2) + " s = " + (POSSESSIONS / seconds).toFixed(0) + " per second");
console.log("deterministic over two runs: " + deterministic);
console.log("units per possession " + (units / POSSESSIONS).toFixed(2) + "  (target about 14.4 for the whole possession; the slice has one half-court action)");
console.log("points per possession " + (points / POSSESSIONS).toFixed(3) + "  (old engine about 1.085 over a whole game)");
console.log("events per possession " + (events / POSSESSIONS).toFixed(1) + ", frames " + (frames / POSSESSIONS).toFixed(1));
console.log("how possessions end", JSON.stringify(ends));
console.log("first choice", JSON.stringify(choices));
console.log("drives " + drives + ", stopped " + stopped + " (" + (100 * stopped / Math.max(1, drives)).toFixed(0) + "%), kick-outs " + kicks);
let helperDrives = 0;
let beatenDrives = 0;
for (let i = 0; i < POSSESSIONS; i++) {
  for (const event of runSlicePossession(setupFor(i)).log.events) {
    if (event.type === "drive" && !event.stopped) {
      beatenDrives++;
      if (event.helperId !== null) {
        helperDrives++;
      }
    }
  }
}
console.log("beaten drives " + beatenDrives + ", with a helper " + helperDrives + " (" + (100 * helperDrives / Math.max(1, beatenDrives)).toFixed(0) + "%)  (old engine: helped 55% of drives that were not stopped)");
