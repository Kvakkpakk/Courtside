// The speed the route cache gives (26 Dec, Ola): the same two teams and the same possessions, once without a cache and once with a warmed, frozen one (warm-up counted separately).
// node tools/routeSpeed.mjs [--possessions 2000] [--rounds 3] [--perGame 200]
// The last line is the break-even (Ola, 26 Dec: keep this test for when the full engine changes the numbers): the warm-up pays only for games longer than that many
// possessions, and the line says whether a game of --perGame possessions is above or below it. A simulated game without a screen to hide the warm-up behind runs without the cache
// unless this says it pays.
import { generateLeague } from "../js/generation/teamGenerator.js";
import { createMatchTeam, matchDefenders } from "../js/match3/team/matchTeam.js";
import { runSlicePossession } from "../js/match3/slice/runSlicePossession.js";
import { createRouteCache, getRouteCacheStats } from "../js/match3/movers/routeCache.js";
import { warmRoutes } from "../js/match3/slice/warmRoutes.js";

function option(name, fallback) {
  const index = process.argv.indexOf("--" + name);
  return index === -1 ? fallback : Number(process.argv[index + 1]);
}
const POSSESSIONS = option("possessions", 2000);
const ROUNDS = option("rounds", 3);
const PER_GAME = option("perGame", 200);
const last = { off: 0, on: 0, warm: 0 };
let state = 12345;
Math.random = function () {
  state = (state + 0x6d2b79f5) >>> 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const league = generateLeague(2);
const teams = [1, 2].map(function (id) { return createMatchTeam(league.players.filter(function (p) { return p.teamId === id; }).slice(0, 5)); });
function baseFor(side) {
  const o = teams[side];
  const d = teams[1 - side];
  const byId = matchDefenders(o, d);
  const matchup = {};
  for (const id of Object.keys(byId)) { matchup[id] = byId[id].id; }
  return { team: side === 0 ? "home" : "away", offense: { players: o.players, assignment: o.assignment, zoneOf: o.zoneOf, setId: o.setId }, defense: { players: d.players }, matchup };
}
const bases = [baseFor(0), baseFor(1)];
function run(cache) {
  const started = process.hrtime.bigint();
  let points = 0;
  for (let i = 0; i < POSSESSIONS; i++) { points += runSlicePossession({ ...bases[i % 2], seed: 7, possession: i, routeCache: cache }).points; }
  return { seconds: Number(process.hrtime.bigint() - started) / 1e9, points };
}
for (let round = 1; round <= ROUNDS; round++) {
  const off = run(undefined);
  const cache = createRouteCache();
  const warmStart = process.hrtime.bigint();
  warmRoutes(cache, bases);
  const warmSeconds = Number(process.hrtime.bigint() - warmStart) / 1e9;
  const on = run(cache);
  const stats = getRouteCacheStats(cache);
  if (round > 1 || ROUNDS === 1) { last.off = off.seconds / POSSESSIONS; last.on = on.seconds / POSSESSIONS; last.warm = warmSeconds; }
  console.log("round " + round + ": no cache " + Math.round(POSSESSIONS / off.seconds) + "/s, warmed cache " + Math.round(POSSESSIONS / on.seconds) + "/s (" + (off.seconds / on.seconds).toFixed(2) + "x), warm-up " + warmSeconds.toFixed(2) + " s, hit share " + stats.hitShare.toFixed(3) + ", points " + off.points + " vs " + on.points);
}
const saving = last.off - last.on;
const breakEven = saving <= 0 ? Infinity : Math.round(last.warm / saving);
console.log("break-even (from the last round, start-up left out): the cache saves " + (saving * 1000).toFixed(2) + " ms a possession and the warm-up costs " + last.warm.toFixed(2) + " s, so it pays above " + breakEven + " possessions a game; a game of " + PER_GAME + " possessions is " + (PER_GAME > breakEven ? "ABOVE: use the cache" : "BELOW: run without the cache"));
