// The slice scorecard (26 Dec, Ola: archive slice 1, build slice 2 with the adjustments, then compare). Runs the same measurements on any tree that has js/match3/
// (the live one, or an archived slice): node tools/sliceScore.mjs [--root archive/match3-slice1] [--possessions 2000]
// Measures only what the event log and the source show, so it works on both slices. Lower is better for every line except speed and the number of plays.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { generateLeague } from "../js/generation/teamGenerator.js";
import { createMatchTeam, matchDefenders } from "../js/match3/team/matchTeam.js";

const here = path.dirname(fileURLToPath(import.meta.url));
function option(name, fallback) {
  const index = process.argv.indexOf("--" + name);
  return index === -1 ? fallback : process.argv[index + 1];
}
const root = path.resolve(here, "..", option("root", "."));
const POSSESSIONS = Number(option("possessions", 2000));
const { runSlicePossession } = await import(pathToFileURL(path.join(root, "js/match3/slice/runSlicePossession.js")).href);
const { createGameRecord } = await import(pathToFileURL(path.join(root, "js/court3/gameRecord.js")).href);

// A man and his own defender may touch on the boards (the box-out; the planner allows it, rebound/runRebound.js).
function isMatched(matchup, a, b) {
  return matchup !== undefined && (matchup[a] === b || matchup[b] === a);
}

let state = 12345;
Math.random = function () {
  state = (state + 0x6d2b79f5) >>> 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const league = generateLeague(6);
const teams = [1, 2, 3, 4, 5, 6].map(function (id) { return createMatchTeam(league.players.filter(function (p) { return p.teamId === id; }).slice(0, 5)); });
function setupFor(index) {
  const side = index % 6;
  const offense = teams[side];
  const defense = teams[(side + 1 + (Math.floor(index / 6) % 5)) % 6];
  const matchup = {};
  const byId = matchDefenders(offense, defense);
  for (const id of Object.keys(byId)) { matchup[id] = byId[id].id; }
  return { seed: 7, possession: index, team: index % 2 === 0 ? "home" : "away", offense: { players: offense.players, assignment: offense.assignment, zoneOf: offense.zoneOf, setId: offense.setId }, defense: { players: defense.players }, matchup };
}

// ---- Measurements on the event log ----
const MAX_FEET_PER_SECOND = 22;
const r = { possessions: 0, outOfBounds: 0, tooFast: 0, moves: 0, screens: 0, screenerDefenderStill: 0, bodyTooClose: 0, points: 0, stoppedDrives: 0, stoppedNotBack: 0, units: 0 };
const t0 = performance.now();
for (let i = 0; i < POSSESSIONS; i++) {
  const run = runSlicePossession(setupFor(i));
  r.possessions++;
  r.units += run.units || 0;
  r.points += run.points || 0;
  const log = run.log;
  let out = false;
  for (const f of log.frames) { for (const p of f.players) { if (p.x < 0 || p.x > 94 || Math.abs(p.y) > 25) { out = true; } } }
  const screen = log.events.find(function (e) { return e.type === "screen"; });
  for (const e of log.events) {
    for (const m of (e.moves || [])) {
      for (const v of (m.via || []).concat([m.to])) { if (v.x < 0 || v.x > 94 || Math.abs(v.y) > 25) { out = true; } }
      r.moves++;
      const feet = (m.via || []).concat([m.to]).reduce(function (sum, point, k, all) { const from = k === 0 ? m.from : all[k - 1]; return sum + Math.hypot(point.x - from.x, point.y - from.y); }, 0);
      if (m.seconds > 0 && feet / m.seconds > MAX_FEET_PER_SECOND) { r.tooFast++; }
    }
    if (e.type === "drive" && (e.stopped || (e.moves || []).some(function (m) { return m.kind === "drive" && Math.hypot(m.to.x - m.from.x, m.to.y - m.from.y) < 1; }))) { r.stoppedDrives++; }
  }
  if (out) { r.outOfBounds++; }
  if (screen !== undefined) {
    r.screens++;
    const defenderId = Object.values(log.events[0].matchup || {}).length ? log.events[0].matchup[screen.actor] : undefined;
    const first = log.frames[0].players.find(function (p) { return p.id === defenderId; });
    const last = log.frames[log.frames.length - 1].players.find(function (p) { return p.id === defenderId; });
    if (first && last && Math.hypot(first.x - last.x, first.y - last.y) < 1) { r.screenerDefenderStill++; }
  }
  const rec = createGameRecord(log);
  const allowed = new Set();
  if (screen !== undefined) { allowed.add(screen.actor); if (screen.handlerId !== undefined) { allowed.add(screen.handlerId); } if (screen.contactWithId !== undefined) { allowed.add(screen.contactWithId); } if (log.events[0].matchup) { allowed.add(log.events[0].matchup[screen.actor]); } }
  const handlerId = log.events[0].actor;
  const hasRebound = log.events.some(function (e) { return e.type === "rebound"; });
  let close = false;
  for (let ms = 0; ms <= rec.duration && !close; ms += 50) {
    const f = rec.sample(ms);
    for (let a = 0; a < f.players.length && !close; a++) {
      for (let b = a + 1; b < f.players.length; b++) {
        const pa = f.players[a], pb = f.players[b];
        const limit = (allowed.has(pa.id) && allowed.has(pb.id)) || ((pa.id === handlerId || pb.id === handlerId) && (log.events[0].matchup && (log.events[0].matchup[handlerId] === pa.id || log.events[0].matchup[handlerId] === pb.id))) || (hasRebound && isMatched(log.events[0].matchup, pa.id, pb.id)) ? 1.0 : 1.3;
        if (Math.hypot(pa.x - pb.x, pa.y - pb.y) < limit) { close = true; break; }
      }
    }
  }
  if (close) { r.bodyTooClose++; }
}
const seconds = (performance.now() - t0) / 1000;

// ---- Measurements on the source ----
function listFiles(dir) {
  return fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).flatMap(function (d) { return d.isDirectory() ? listFiles(path.join(dir, d.name)) : [path.join(dir, d.name)]; }) : [];
}
const files = listFiles(path.join(root, "js/match3")).filter(function (f) { return f.endsWith(".js"); });
let lines = 0;
let longest = { lines: 0, name: "" };
for (const f of files) {
  const text = fs.readFileSync(f, "utf8").split("\n");
  lines += text.length;
  let start = -1, name = "";
  text.forEach(function (line, k) {
    const m = /^(?:export )?(?:async )?function (\w+)/.exec(line);
    if (m) { start = k; name = m[1]; }
    if (line === "}" && start >= 0) { if (k - start + 1 > longest.lines) { longest = { lines: k - start + 1, name }; } start = -1; }
  });
}
const registered = fs.readFileSync(path.join(root, "js/match3/plays/allPlays.js"), "utf8");
const playFiles = files.filter(function (f) { return f.includes(path.sep + "plays" + path.sep) && !/(playRegistry|allPlays|shotOdds)/.test(f) && new RegExp("import \\{ \\w+ \\} from \"\\./" + path.basename(f, ".js") + "\\.js\"").test(registered); });
let crossPlayImports = 0;
let playsTouchingPaths = 0;
for (const f of playFiles) {
  const text = fs.readFileSync(f, "utf8");
  for (const m of text.matchAll(/import \{([^}]*)\} from "\.\/(\w+)\.js"/g)) { if (playFiles.some(function (other) { return path.basename(other, ".js") === m[2]; })) { crossPlayImports += m[1].split(",").length; } }
  if (/planPaths|keepInBounds|isInBounds|getSecondsToRun|getReachInSeconds/.test(text)) { playsTouchingPaths++; }
}
const pct = function (n, d) { return d === 0 ? "n/a" : (Math.round((n / d) * 1000) / 10) + "%"; };
console.log("slice scorecard for " + path.relative(path.resolve(here, ".."), root || ".") || ".");
console.log("possessions                      " + r.possessions + " at " + Math.round(r.possessions / seconds) + " per second");
console.log("points per possession            " + (r.points / r.possessions).toFixed(3));
console.log("possessions with a figure out    " + pct(r.outOfBounds, r.possessions));
console.log("moves faster than 22 ft/s        " + pct(r.tooFast, r.moves));
console.log("possessions with bodies too close " + pct(r.bodyTooClose, r.possessions));
console.log("screens where his defender never moved " + pct(r.screenerDefenderStill, r.screens) + " of " + r.screens);
console.log("source lines in js/match3        " + lines + " in " + files.length + " files");
console.log("longest function                 " + longest.lines + " lines (" + longest.name + ")");
console.log("things one play imports from another " + crossPlayImports);
console.log("plays that handle paths/bounds/speed themselves " + playsTouchingPaths + " of " + playFiles.length);
