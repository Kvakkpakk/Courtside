// Checks of match3, layer by layer. Run with: node tools/match3Check.mjs
// Layer 0 (core): named rolls, rating accessor, stat registry, rules record, integer clock. More layers are added as they are built.
import { roll, rollChance } from "../js/match3/core/rolls.js";
import { ROLL_NAMES } from "../js/match3/core/rollNames.js";
import { getRating } from "../js/match3/core/ratings.js";
import { getStatNames, hasStat } from "../js/match3/core/statRegistry.js";
import { readRules, getPeriodUnits } from "../js/match3/core/rulesRecord.js";
import { toFixed, fromFixed, flipFrame, getRim, distanceToRim, distanceBetween, distanceToSegment, zoneOf } from "../js/match3/movers/geometry.js";
import { getSecondsToRun, getReachInSeconds } from "../js/match3/movers/moverSpeed.js";
import { advance, separate, snapshotFloor } from "../js/match3/movers/moverModel.js";
import { createClock, spend, canStart, isShotClockOn, resetShotClock, isPeriodOver, startNextPeriod, getSecond, getPeriod } from "../js/match3/core/clock.js";

let failures = 0;
function check(name, ok, detail) {
  if (!ok) {
    failures++;
  }
  console.log((ok ? "ok   " : "FAIL ") + name + (detail === undefined ? "" : "  " + detail));
}
function throws(fn) {
  try {
    fn();
  } catch (error) {
    return true;
  }
  return false;
}

// Rolls
const first = roll(7, 3, ROLL_NAMES.SHOT_MAKE, "p1");
roll(7, 3, ROLL_NAMES.PICK_OPTION, "p1");
roll(7, 3, ROLL_NAMES.SHOT_MAKE, "p2");
check("roll: same keys give the same number, whatever else was rolled", roll(7, 3, ROLL_NAMES.SHOT_MAKE, "p1") === first);
check("roll: a different seed, possession, rule or actor gives another number", new Set([first, roll(8, 3, ROLL_NAMES.SHOT_MAKE, "p1"), roll(7, 4, ROLL_NAMES.SHOT_MAKE, "p1"), roll(7, 3, ROLL_NAMES.SHOT_BLOCK, "p1"), roll(7, 3, ROLL_NAMES.SHOT_MAKE, "p2")]).size === 5);
check("roll: an unknown rule name is an error", throws(function () { roll(1, 1, "shotMke", "p1"); }));
let sum = 0;
let low = 1;
let high = 0;
const N = 20000;
for (let i = 0; i < N; i++) {
  const value = roll(11, i, ROLL_NAMES.PASS_COMPLETE, "p1");
  sum += value;
  low = Math.min(low, value);
  high = Math.max(high, value);
}
check("roll: 20,000 rolls have mean near 0.5 and stay in [0,1)", Math.abs(sum / N - 0.5) < 0.01 && low >= 0 && high < 1, "mean " + (sum / N).toFixed(4));
let hits = 0;
for (let i = 0; i < N; i++) {
  if (rollChance(13, i, ROLL_NAMES.SHOT_MAKE, "p1", 0.3)) {
    hits++;
  }
}
check("rollChance: a 0.3 chance hits about 30%", Math.abs(hits / N - 0.3) < 0.015, (hits / N).toFixed(4));

// Stat registry and ratings
const player = { id: "a", threePoint: 70, speed: 60, stamina: 70, morale: 50, resilienceMental: 50, resiliencePhysical: 50, clutch: 80 };
check("registry: knows threePoint, not a typo", hasStat("threePoint") && !hasStat("threePoit") && getStatNames().length > 20, getStatNames().length + " stats");
check("rating: fresh calm player reads his base stat", getRating(player, "threePoint") === 70);
check("rating: unknown stat is an error", throws(function () { getRating(player, "threePoit"); }));
const tired = getRating(player, "threePoint", { states: { a: { energy: 35 } } });
check("rating: fatigue lowers a skill stat (energy 35 of 70 start: 0.5 tired x 0.5 max x 0.6 skill = 15% off)", Math.abs(tired - 70 * (1 - 0.5 * 0.5 * 0.6)) < 1e-9, tired.toFixed(3));
check("rating: stamina itself is never modified", getRating(player, "stamina", { states: { a: { energy: 10, gameMorale: -10 } } }) === 70);
check("rating: game morale +10 gives +4%", Math.abs(getRating(player, "threePoint", { states: { a: { gameMorale: 10 } } }) - 70 * 1.04) < 1e-9);
check("rating: clutch does nothing at leverage 0, and helps a high clutch player at leverage 1", getRating(player, "threePoint", { leverage: 0 }) === 70 && getRating(player, "threePoint", { leverage: 1 }) > 70);

// Rules record
const rules = readRules({ quarterUnits: 600 });
check("rules: defaults fill the gaps, a given value wins", rules.quarterUnits === 600 && rules.overtimeUnits === 300 && rules.challengesPerGame === 1);
check("rules: a record is frozen", Object.isFrozen(rules));
check("rules: unknown field and bad value are errors", throws(function () { readRules({ quarterUnit: 600 }); }) && throws(function () { readRules({ quarterUnits: 12.5 }); }));
check("rules: 4 x 720 = 2,880 units in a default game", (function () { const r = readRules(); return r.quarters * getPeriodUnits(r, 0) === 2880 && getPeriodUnits(r, 4) === 300; })());

// Clock
const clock = createClock(readRules());
const a = spend(clock, 3);
check("clock: spend moves the clock, the game second and the shot clock", clock.unitsLeft === 717 && getSecond(clock) === 3 && clock.shotClock === 21 && a.spent === 3 && !a.cutOff);
resetShotClock(clock, true);
check("clock: shot clock is 14 after an offensive rebound", clock.shotClock === 14);
const expiry = spend(clock, 14);
check("clock: the shot clock expires at 0 and spend says so", clock.shotClock === 0 && expiry.shotClockExpired);
const end = createClock(readRules());
spend(end, 718);
resetShotClock(end, false);
check("clock: a new possession with 2 units left has the shot clock off", end.unitsLeft === 2 && end.shotClock === 24 && !isShotClockOn(end));
const cut = spend(end, 5);
check("clock: an action longer than the time left is cut off and the period ends", cut.cutOff && cut.spent === 2 && isPeriodOver(end) && !canStart(end));
startNextPeriod(end);
check("clock: next period is Q2 with 720 units and a fresh shot clock", getPeriod(end) === "Q2" && end.unitsLeft === 720 && end.shotClock === 24);
check("clock: whole units only", throws(function () { spend(end, 1.5); }));

// Layer 1: geometry and movers
const COURT_LENGTH_CHECK = 94;
const samplePoints = [{ x: 0, y: 28 }, { x: -22, y: 3 }, { x: 17, y: 22 }, { x: 8.5, y: 61 }];
check("geometry: fixed frame round trip for both teams", samplePoints.every(function (p) {
  return [1, -1].every(function (dir) {
    const back = fromFixed(dir, toFixed(dir, p));
    return Math.abs(back.x - p.x) < 1e-9 && Math.abs(back.y - p.y) < 1e-9;
  });
}));
const homeRim = toFixed(1, getRim());
const awayRim = toFixed(-1, getRim());
check("geometry: home attacks the right basket, away the left, both rims 5.25 ft from a baseline", Math.abs(homeRim.x - (COURT_LENGTH_CHECK - 5.25)) < 1e-9 && Math.abs(awayRim.x - 5.25) < 1e-9 && homeRim.y === 0 && awayRim.y === 0);
check("geometry: the same floor spot seen by home and away is one flip apart", (function () { const fixedPoint = toFixed(1, { x: 7, y: 20 }); const awayView = fromFixed(-1, fixedPoint); const flipped = flipFrame({ x: 7, y: 20 }); return Math.abs(awayView.x - flipped.x) < 1e-9 && Math.abs(awayView.y - flipped.y) < 1e-9; })());
check("geometry: left of an attacker is left of the frame for both teams (x negative)", (function () { const homeLeft = toFixed(1, { x: -10, y: 20 }); const awayLeft = toFixed(-1, { x: -10, y: 20 }); return homeLeft.y < 0 && awayLeft.y > 0; })());
check("geometry: distanceToRim and zoneOf", Math.abs(distanceToRim({ x: 0, y: 28 }) - 22.75) < 1e-9 && zoneOf({ x: 0.5, y: 27 }) === "top" && zoneOf({ x: -21, y: 4 }) === "cornerLeft" && zoneOf({ x: 0, y: 6 }) === "rim");
const runner = { speed: 60, lateralQuickness: 60 };
const slow = { speed: 40, lateralQuickness: 40 };
check("movers: reach is the exact inverse of the race time", [3, 8, 12, 20, 35].every(function (feet) { return [false, true].every(function (turn) { return Math.abs(getReachInSeconds(runner, getSecondsToRun(runner, feet, turn), turn) - feet) < 1e-9; }); }));
check("movers: a quicker player runs further in the same time, and a turn costs time", getReachInSeconds(runner, 2, false) > getReachInSeconds(slow, 2, false) && getSecondsToRun(runner, 10, true) > getSecondsToRun(runner, 10, false));
const mover = { id: "m", x: 0, y: 28, heading: 0 };
const run = advance(mover, slow, { x: 0, y: 5 }, 1.5, false);
check("movers: a mover who cannot arrive stops where his speed took him, facing the target", !run.arrived && mover.y > 5 && mover.y < 28 && Math.abs(Math.abs(mover.heading) - 90) < 1e-6 && Math.abs((28 - mover.y) - run.feet) < 1e-9);
const crowd = { movers: [{ id: "a", x: 0, y: 10, heading: 0 }, { id: "b", x: 0.5, y: 10, heading: 0 }], byId: {}, ball: { holder: null } };
separate(crowd);
check("movers: two movers on one spot are pushed apart", distanceBetween(crowd.movers[0], crowd.movers[1]) >= 2 - 1e-9);
const floor = { movers: [{ id: "a", x: 3.33, y: 20.07, heading: 90 }], byId: {}, ball: { holder: "a" } };
floor.byId.a = floor.movers[0];
const shot = snapshotFloor(floor, 1);
check("movers: a snapshot is in the fixed court frame, rounded to 0.1 ft, ball at the holder", shot.players[0].x === 73.9 && shot.players[0].y === 3.3 && shot.ball.x === 73.9);

// Layer 2 and the slice: a seeded possession end to end, the registry, the event writer, court3's reader
import { generateLeague } from "../../../js/generation/teamGenerator.js";
import { createMatchTeam, matchDefenders } from "../../../js/match/matchTeam.js";
import { runSlicePossession } from "../js/match3/slice/runSlicePossession.js";
import { registerPlay, getPlays } from "../js/match3/plays/playRegistry.js";
import { registerAllPlays } from "../js/match3/plays/allPlays.js";
import { hashOutcome, hashFrames, DRAWING_KEYS } from "../js/match3/events/eventWriter.js";
import { createGameRecord } from "../js/court3/gameRecord.js";
import { COURT_LENGTH_FEET, COURT_WIDTH_FEET } from "../data/match3/courtGeometryConfig.js";

let rngState = 12345;
Math.random = function () { rngState = (rngState + 0x6d2b79f5) >>> 0; let t = rngState; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const sliceLeague = generateLeague(6);
const slicePlayers = (id) => sliceLeague.players.filter((p) => p.teamId === id).slice(0, 5);
const sliceTeams = [1, 2, 3, 4, 5, 6].map(function (id) { return createMatchTeam(slicePlayers(id)); });
function sliceSetup(index, seed) {
  const side = index % 6;
  const offense = sliceTeams[side];
  const defense = sliceTeams[(side + 1 + (Math.floor(index / 6) % 5)) % 6];
  const byId = matchDefenders(offense, defense);
  const matchup = {};
  for (const id of Object.keys(byId)) {
    matchup[id] = byId[id].id;
  }
  return { seed, possession: index, team: index % 2 === 0 ? "home" : "away", offense: { players: offense.players, assignment: offense.assignment, zoneOf: offense.zoneOf, setId: offense.setId }, defense: { players: defense.players }, matchup };
}
registerAllPlays();
check("registry: drive and kick and ball screen are registered, a play without a resolve is refused, a double registration is refused", getPlays().length === 2 && throws(function () { registerPlay({ id: "x", requires() {}, options() {}, moves() {}, events: [] }); }) && throws(function () { registerPlay(getPlays()[0]); }));

const N_SLICE = 3000;
const runs = [];
for (let i = 0; i < N_SLICE; i++) {
  runs.push(runSlicePossession(sliceSetup(i, 7)));
}
check("slice: the same setup and seed give the same events and the same frames", runs.slice(0, 100).every(function (run, i) { const again = runSlicePossession(sliceSetup(i, 7)); return hashOutcome(run.log.events) === hashOutcome(again.log.events) && hashFrames(run.log.frames) === hashFrames(again.log.frames); }));
check("slice: another seed changes some outcomes", runs.slice(0, 100).some(function (run, i) { return hashOutcome(run.log.events) !== hashOutcome(runSlicePossession(sliceSetup(i, 8)).log.events); }));
check("events: every event has the envelope, in order, and starts and ends with possessionStart / possessionEnd", runs.every(function (run) {
  const events = run.log.events;
  return events[0].type === "possessionStart" && events[events.length - 1].type === "possessionEnd" && events.every(function (event, index) {
    return event.id === index && typeof event.second === "number" && event.period === "Q1" && event.possession === runs.indexOf(run) && (event.team === "home" || event.team === "away") && "actor" in event && "frameId" in event;
  });
}));
check("events: seconds never go backwards and the possession spends whole units", runs.every(function (run) { return run.log.events.every(function (event, i) { return Number.isInteger(event.second) && (i === 0 || event.second >= run.log.events[i - 1].second); }); }));
check("events: a frame id on an event points at a frame of the log", runs.every(function (run) { return run.log.events.every(function (event) { return event.frameId === null || (run.log.frames[event.frameId] !== undefined && run.log.frames[event.frameId].second === event.second); }); }));
check("hash: drawing fields do not move the outcome hash", (function () { const run = runs[3]; const before = hashOutcome(run.log.events); const edited = run.log.events.map(function (event) { return { ...event, frameId: 999, moves: [1], ball: [2], decision: { x: 1 } }; }); return before === hashOutcome(edited) && DRAWING_KEYS.length === 4; })());
check("frames: ten players, all inside the court, rounded to 0.1 ft", runs.every(function (run) { return run.log.frames.every(function (frame) { return frame.players.length === 10 && frame.players.every(function (p) { return p.x >= -3 && p.x <= COURT_LENGTH_FEET + 3 && Math.abs(p.y) <= COURT_WIDTH_FEET / 2 + 3 && Math.abs(p.x * 10 - Math.round(p.x * 10)) < 1e-6; }); }); }));
check("frames: home attacks the right basket, away the left (the offense stands nearer its basket than the other one)", runs.every(function (run, i) { const frame = run.log.frames[0]; const home = run.log.events[0].team === "home"; const ids = Object.keys(run.log.events[0].matchup).map(Number); const offX = ids.map(function (id) { return frame.players.find(function (p) { return p.id === id; }).x; }); const mean = offX.reduce(function (a, b) { return a + b; }, 0) / offX.length; return home ? mean > COURT_LENGTH_FEET / 2 : mean < COURT_LENGTH_FEET / 2; }));
check("clock: a possession uses whole units and never more than the shot clock", runs.every(function (run) { return run.units >= 1 && run.units <= 24; }), "mean " + (runs.reduce(function (s, r) { return s + r.units; }, 0) / runs.length).toFixed(2));
check("slice: points are 0, 2 or 3 and a made shot ends the possession", runs.every(function (run) { return [0, 2, 3].includes(run.points) && (run.end === "made") === (run.points > 0); }));
// Option C's known cost: the lane check and the end positions must not disagree. An interception is only allowed when a defender could reach the lane.
// Interceptions are rare (kick-outs are a minority of drives), so this check runs its own larger sample and keeps only the possessions with an interception.
const N_INTERCEPTION_SAMPLE = 15000;
const intercepted = [];
for (let i = 0; i < N_INTERCEPTION_SAMPLE; i++) {
  const run = i < runs.length ? runs[i] : runSlicePossession(sliceSetup(i, 7));
  for (const event of run.log.events) {
    if (event.type === "pass" && event.intercepted) {
      intercepted.push({ run, event });
    }
  }
}
check("option C: there are interceptions to check (the check is not empty)", intercepted.length >= 5, intercepted.length + " in " + N_INTERCEPTION_SAMPLE + " possessions");
check("option C: at every interception the interceptor's own position was within reach of the pass lane (geometry and result agree)", intercepted.every(function (entry) {
  const frame = entry.run.log.frames[entry.event.frameId];
  const place = frame.players.find(function (p) { return p.id === entry.event.interceptorId; });
  const leg = entry.event.ball[0];
  const player = sliceTeams.flatMap(function (t) { return t.players; }).find(function (p) { return p.id === entry.event.interceptorId; });
  return distanceToSegment(place, leg.from, leg.to) <= getReachInSeconds(player, 0.5, false) + 1e-6;
}));
check("slice: kick-outs happen and some are completed (the pass path runs)", runs.some(function (run) { return run.log.events.some(function (e) { return e.type === "pass" && e.completed; }); }));
// Contact is expected where a screen is set and where a drive is stopped: handler, his defender and the screener may stand closer (1.0 ft). All other pairs keep 1.6 ft at the
// logged frames and 1.3 ft between them.
const CONTACT_FEET = 1.0;
function getContactPairs(run) {
  const handler = run.log.events[0].actor;
  const defenderId = sliceSetup(run.log.events[0].possession, 7).matchup[handler];
  const screen = run.log.events.find(function (e) { return e.type === "screen"; });
  const pairs = [[handler, defenderId]];
  if (screen) { pairs.push([screen.actor, defenderId], [screen.actor, handler]); }
  return pairs;
}
function tooClose(f, pairs, otherFeet) {
  for (let a = 0; a < f.players.length; a++) {
    for (let b = a + 1; b < f.players.length; b++) {
      const pair = pairs.some(function (c) { return (c[0] === f.players[a].id && c[1] === f.players[b].id) || (c[1] === f.players[a].id && c[0] === f.players[b].id); });
      if (Math.hypot(f.players[a].x - f.players[b].x, f.players[a].y - f.players[b].y) < (pair ? CONTACT_FEET : otherFeet)) { return true; }
    }
  }
  return false;
}
check("bodies: at no frame of the log are two figures closer than 1.6 ft (1.0 ft for handler, his defender and the screener)", runs.every(function (run) { const pairs = getContactPairs(run); return run.log.frames.every(function (frame) { return !tooClose(frame, pairs, 1.6); }); }));
const overlapping = runs.slice(0, 1000).filter(function (run) {
  const rec = createGameRecord(run.log);
  const pairs = getContactPairs(run);
  for (let ms = 0; ms <= rec.duration; ms += 50) {
    if (tooClose(rec.sample(ms), pairs, 1.3)) { return true; }
  }
  return false;
}).length;
check("bodies: between frames, at most 2% of possessions have two figures closer than 1.3 ft (1.0 ft for handler, his defender and the screener) at some 50 ms sample", overlapping <= 20, (overlapping / 10).toFixed(1) + "% of 1,000");
check("ball: during a drive the ball stays in the handler's hands all along his path, also when he goes round a defender", runs.slice(0, 1000).every(function (run) { const drive = run.log.events.find(function (e) { return e.type === "drive"; }); if (drive === undefined) { return true; } const rec = createGameRecord(run.log); const a = rec.keys.find(function (k) { return k.frame.id === drive.fromFrameId; }); const b = rec.keys.find(function (k) { return k.frame.id === drive.frameId; }); for (let share = 0; share <= 1; share += 0.1) { const f = rec.sample(a.ms + (b.ms - a.ms) * share); const handler = f.players.find(function (p) { return p.id === drive.actor; }); if (f.ball === null || Math.hypot(f.ball.x - handler.x, f.ball.y - handler.y) > 0.1) { return false; } } return true; }));
check("floor: in the first frame no off-ball defender stands closer than 4 ft to the rim unless his man does", runs.slice(0, 1000).every(function (run, i) {
  const first = run.log.frames[0];
  const matchup = sliceSetup(i, 7).matchup;
  const rim = toFixed(run.log.attackDir, { x: 0, y: 5.25 });
  const at = function (id) { return first.players.find(function (q) { return q.id === id; }); };
  return Object.keys(matchup).every(function (manId) {
    const defender = at(matchup[manId]);
    const man = at(Number(manId));
    return Math.hypot(defender.x - rim.x, defender.y - rim.y) >= 4 || Math.hypot(man.x - rim.x, man.y - rim.y) < 4.5;
  });
}));
check("court3: the last thing the court shows is the last frame (the ball at the rim after a make, in the rebounder's or thief's hands after a miss or a steal), never the shot or the pass", runs.slice(0, 1000).every(function (run) { const rec = createGameRecord(run.log); const lastFrame = run.log.frames[run.log.frames.length - 1]; const end = rec.sample(rec.duration); return Math.abs(end.ball.x - lastFrame.ball.x) < 1e-9 && Math.abs(end.ball.y - lastFrame.ball.y) < 1e-9 && rec.sample(rec.duration + 5000).ball.x === end.ball.x; }));
check("bounds: no figure, move end or detour point lies outside the lines in 1,000 possessions (a screen in the corner is not set, a detour is pulled back in)", runs.slice(0, 1000).every(function (run) {
  const points = [];
  for (const f of run.log.frames) { for (const p of f.players) { points.push(p); } }
  for (const e of run.log.events) { for (const m of (e.moves || [])) { points.push(m.to); for (const v of (m.via || [])) { points.push(v); } } }
  return points.every(function (p) { return p.x >= 0 && p.x <= 94 && Math.abs(p.y) <= 25; });
}));
check("court3: a segment where only the ball moves (a shot in the air) takes court time", runs.slice(0, 300).every(function (run) { const rec = createGameRecord(run.log); const shot = run.log.events.find(function (e) { return e.type === "shot"; }); if (shot === undefined) { return true; } const a = rec.keys.find(function (k) { return k.frame.id === shot.frameId; }); const b = rec.keys.find(function (k) { return k.frame.id === shot.frameId + 1; }); return b.ms - a.ms >= 450 - 1e-6; }));
check("ball: a shot is followed by a frame with the ball at the rim, and a rebound by a frame with the ball in the rebounder's hands", runs.every(function (run) { const events = run.log.events; const shotAt = events.findIndex(function (e) { return e.type === "shot"; }); if (shotAt < 0) { return true; } const shot = events[shotAt]; const rimFrame = run.log.frames[shot.frameId + 1]; const rimFixed = toFixed(run.log.events[0].team === "home" ? 1 : -1, getRim()); if (rimFrame === undefined || Math.hypot(rimFrame.ball.x - rimFixed.x, rimFrame.ball.y - rimFixed.y) > 0.2) { return false; } const rebound = events.find(function (e) { return e.type === "rebound"; }); if (rebound === undefined) { return true; } const frame = run.log.frames[rebound.frameId]; const who = frame.players.find(function (p) { return p.id === rebound.actor; }); return Math.hypot(frame.ball.x - who.x, frame.ball.y - who.y) < 0.2; }));
check("ball: after an interception the ball is in the interceptor's hands in the last frame", runs.filter(function (run) { return run.end === "turnover"; }).every(function (run) { const events = run.log.events; const pass = events.find(function (e) { return e.type === "pass"; }); const lost = events.find(function (e) { return e.type === "turnover"; }); if (!pass.intercepted) { return lost.frameId !== null; } const frame = run.log.frames[lost.frameId]; const thief = frame.players.find(function (p) { return p.id === pass.interceptorId; }); return frame.ball !== null && Math.hypot(frame.ball.x - thief.x, frame.ball.y - thief.y) < 0.2; }));
const record = createGameRecord(runs[0].log);
check("court3: the record samples to the engine's frames at the key times and moves smoothly between them", record.keys.every(function (key) { const at = record.sample(key.ms); return at.players.every(function (p, index) { return Math.abs(p.x - key.frame.players[index].x) < 1e-9 && Math.abs(p.y - key.frame.players[index].y) < 1e-9; }); }) && record.duration >= 0);
check("court3: no figure jumps more than a speed limit between two samples (top speed 30 ft/s)", runs.slice(0, 200).every(function (run) { const rec = createGameRecord(run.log); for (let ms = 0; ms + 50 <= rec.duration; ms += 50) { const a = rec.sample(ms); const b = rec.sample(ms + 50); for (let i = 0; i < a.players.length; i++) { if (Math.hypot(a.players[i].x - b.players[i].x, a.players[i].y - b.players[i].y) > 30 * 0.05 * (1000 / 700) * 1.0 + 0.001) { return false; } } } return true; }));

// Help is a choice by value (Ola, 26 Dec): the man a helper leaves open is the situation he weighs, so a shooter's defender helps less. Test by swapping: for the same
// possessions, the man guarded by a helper is made a poor shooter and then an elite one (all shooting stats); the helper must help more often when his man cannot shoot.
// And nobody helps out of the strong-side corner.
{
  let helpedWhenPoor = 0, helpedWhenElite = 0, tried = 0, cornerHelps = 0;
  for (let i = 0; i < 4000 && tried < 300; i++) {
    const setup = sliceSetup(i, 7);
    const base = runSlicePossession(setup);
    const drive = base.log.events.find(function (e) { return e.type === "drive"; });
    if (!drive || drive.stopped || drive.helperId === null || drive.helperId === undefined) { continue; }
    const manId = Number(Object.keys(setup.matchup).find(function (m) { return setup.matchup[m] === drive.helperId; }));
    const man = setup.offense.players.find(function (p) { return p.id === manId; });
    const frame = base.log.frames[0];
    const place = frame.players.find(function (p) { return p.id === manId; });
    const handlerPlace = frame.players.find(function (p) { return p.id === base.log.events[0].actor; });
    if (Math.abs(place.y) > 18 && Math.sign(place.y) === Math.sign(handlerPlace.y)) { cornerHelps++; }
    // His shot is of the kind of his own zone (rim, mid-range or three), so every shooting stat is set.
    const SHOOTING = ["threePoint", "midRange", "layup", "dunk", "hook", "fadeaway", "offTheDribble"];
    const original = SHOOTING.map(function (stat) { return man[stat]; });
    const helpedWith = function (rating) {
      SHOOTING.forEach(function (stat) { man[stat] = rating; });
      const run = runSlicePossession(sliceSetup(i, 7));
      SHOOTING.forEach(function (stat, k) { man[stat] = original[k]; });
      const d = run.log.events.find(function (e) { return e.type === "drive" && !e.stopped; });
      return d !== undefined && d.helperId === drive.helperId ? 1 : 0;
    };
    helpedWhenPoor += helpedWith(20);
    helpedWhenElite += helpedWith(95);
    tried++;
  }
  check("help: a helper helps more often when his man cannot shoot than when he is an elite shooter (shooter gravity)", tried >= 100 && helpedWhenPoor - helpedWhenElite >= tried * 0.05, "helped " + helpedWhenPoor + " of " + tried + " with a poor shooter, " + helpedWhenElite + " with an elite one");
  check("help: nobody helps out of the strong-side corner", cornerHelps === 0);
}
// No figure runs faster than his own speed model allows (found 26 Dec: a screener rolled 16 ft in 0.7 s when the run takes 2 s, because the roll was given the time of a short cut-off drive).
{
  const allPlayers = sliceTeams.flatMap(function (t) { return t.players; });
  const tooFast = [];
  for (const run of runs.slice(0, 1500)) {
    for (const event of run.log.events) {
      for (const move of event.moves || []) {
        const via = move.via === undefined || move.via === null ? [] : move.via;
        const points = [move.from].concat(via, [move.to]);
        let feet = 0;
        for (let k = 1; k < points.length; k++) { feet += Math.hypot(points[k].x - points[k - 1].x, points[k].y - points[k - 1].y); }
        const player = allPlayers.find(function (p) { return p.id === move.playerId; });
        const needed = getSecondsToRun(player, feet, false);
        if (move.seconds < needed * 0.9 - 0.05) { tooFast.push(move.kind + " " + feet.toFixed(1) + " ft in " + move.seconds.toFixed(2) + " s, needs " + needed.toFixed(2)); }
      }
    }
  }
  check("moves: no figure covers a move faster than his own speed allows (90% of the time the speed model needs)", tooFast.length === 0, tooFast.length + " too fast of the first 1,500 possessions" + (tooFast.length > 0 ? ", e.g. " + tooFast.slice(0, 3).join("; ") : ""));
}
console.log(failures === 0 ? "\nAll match3 core checks passed." : "\n" + failures + " check(s) FAILED.");
process.exit(failures === 0 ? 0 : 1);
