// How much movement repeats, and how well the route cache catches it (26 Dec, Ola: build the logic first, see what repeats, extract the common patterns, and use the same
// measurement later to see whether the cache needs updating). node tools/routeRepeat.mjs [--teams 6] [--possessions 3000]
// Prints, for offence and defence, the share of moves that sit in a shape seen more than once (at 0.1 ft, 1 ft and 2 ft), and the route cache's hit rate over the same run.
// A falling hit rate or a falling repeated share after a change to plays or zones means the cache (or the shapes it relies on) needs another look.
import { generateLeague } from "../js/generation/teamGenerator.js";
import { createMatchTeam, matchDefenders } from "../js/match3/team/matchTeam.js";
import { runSlicePossession } from "../js/match3/slice/runSlicePossession.js";
import { createRouteCache, getRouteCacheStats } from "../js/match3/movers/routeCache.js";

function option(name, fallback) {
  const index = process.argv.indexOf("--" + name);
  return index === -1 ? fallback : Number(process.argv[index + 1]);
}
const TEAMS = option("teams", 6);
const POSSESSIONS = option("possessions", 3000);
let state = 12345;
Math.random = function () {
  state = (state + 0x6d2b79f5) >>> 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const league = generateLeague(TEAMS);
const teams = [];
for (let id = 1; id <= TEAMS; id++) {
  teams.push(createMatchTeam(league.players.filter(function (p) { return p.teamId === id; }).slice(0, 5)));
}
function setupFor(index) {
  const side = index % TEAMS;
  const o = teams[side];
  const d = teams[(side + 1 + (Math.floor(index / TEAMS) % (TEAMS - 1))) % TEAMS];
  const byId = matchDefenders(o, d);
  const matchup = {};
  for (const id of Object.keys(byId)) { matchup[id] = byId[id].id; }
  return { seed: 7, possession: index, team: index % 2 === 0 ? "home" : "away", offense: { players: o.players, assignment: o.assignment, zoneOf: o.zoneOf, setId: o.setId }, defense: { players: d.players }, matchup };
}
function shape(m, grid) {
  return [m.kind, Math.round(m.from.x / grid), Math.round(m.from.y / grid), Math.round(m.to.x / grid), Math.round(m.to.y / grid), m.via ? Math.round(m.via[0].x / grid) + "," + Math.round(m.via[0].y / grid) : "-"].join("|");
}
const cache = createRouteCache();
const groups = { offence: [], defence: [] };
const started = Date.now();
for (let i = 0; i < POSSESSIONS; i++) {
  const run = runSlicePossession({ ...setupFor(i), routeCache: cache });
  const offence = new Set(Object.keys(run.log.events[0].matchup).map(Number));
  for (const e of run.log.events) {
    for (const m of e.moves || []) { groups[offence.has(m.playerId) ? "offence" : "defence"].push(m); }
  }
}
console.log("teams " + TEAMS + ", possessions " + POSSESSIONS + ", " + Math.round(POSSESSIONS / ((Date.now() - started) / 1000)) + " per second with the cache on (not frozen)");
for (const [name, moves] of Object.entries(groups)) {
  const cells = [0.1, 1, 2].map(function (grid) {
    const count = new Map();
    for (const m of moves) { const k = shape(m, grid); count.set(k, (count.get(k) || 0) + 1); }
    let repeated = 0;
    for (const c of count.values()) { if (c > 1) { repeated += c; } }
    return (100 * repeated / moves.length).toFixed(1) + "% at " + grid + " ft (" + count.size + " shapes)";
  });
  console.log(name.padEnd(8) + moves.length + " moves, in a repeated shape: " + cells.join(", "));
}
const stats = getRouteCacheStats(cache);
console.log("route cache (one unfrozen cache over the whole run): " + stats.entries + " entries, " + stats.hits + " hits, " + stats.misses + " misses (" + (100 * stats.hitShare).toFixed(1) + "% hit rate)");
