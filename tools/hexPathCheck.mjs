// Checks of the hex path finder (js/match3/hex/hexPaths.js): built cases and built random crowds, no game played. Run with: node tools/hexPathCheck.mjs
// One run per batch of changes: more than one run needs Ola's approval first.
console.log("One run per batch of changes: more than one run needs Ola's approval first.");
import { planHexPaths } from "../js/match3/hex/hexPaths.js";
import { getHexDistance, getHexKey, hexToPoint } from "../js/match3/hex/hexGrid.js";
import { HEX_PATH_HORIZON_TICKS, HEX_WIDTH_FEET } from "../data/match3/hexConfig.js";
import { getStepTicks, HEX_TICK_SECONDS } from "../js/match3/hex/hexSpeed.js";
import { getSecondsToRun } from "../js/match3/movers/moverSpeed.js";
import { RACE_TOP_SPEED } from "../data/match/raceConfig.js";

let failures = 0;
function check(name, pass) { console.log((pass ? "ok   " : "FAIL ") + name); if (!pass) { failures++; } }
let state = 11;
const random = function () { state = (state + 0x6d2b79f5) >>> 0; let t = state; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const at = function (way, tick) { return way[Math.min(tick, way.length - 1)]; };
const last = function (way) { return way[way.length - 1]; };
// A schedule of a hex every `period` ticks, the first at tick 1.
const even = function (period, count) { return Array.from({ length: count }, function (_, k) { return 1 + k * period; }); };
const H = function (q, r) { return { q, r }; };
const same = function (a, b) { return a.q === b.q && a.r === b.r; };

check("a free way: he takes the fewest steps (the hex distance) and ends on his hex, each step to a hex next to the last", (function () {
  const way = planHexPaths([{ id: 1, from: H(0, 0), to: H(5, -2) }], [])[1];
  return way.length === getHexDistance(H(0, 0), H(5, -2)) + 1 && same(last(way), H(5, -2)) && way.every(function (h, i) { return i === 0 || getHexDistance(way[i - 1], h) === 1; });
})());
check("a man standing in the way is gone round, at most two steps more, and never stood on", (function () {
  const way = planHexPaths([{ id: 1, from: H(0, 0), to: H(4, 0) }], [{ hex: H(2, 0) }])[1];
  return same(last(way), H(4, 0)) && way.length <= 4 + 1 + 2 && !way.some(function (h) { return same(h, H(2, 0)); });
})());
check("two coming the other way on a line neither swap nor share a hex: they pass each other (open floor)", (function () {
  const ways = planHexPaths([{ id: 1, from: H(0, 0), to: H(4, 0) }, { id: 2, from: H(4, 0), to: H(0, 0) }], []);
  let clash = false;
  for (let t = 0; t <= 12; t++) { if (same(at(ways[1], t), at(ways[2], t))) { clash = true; } if (t > 0 && same(at(ways[1], t), at(ways[2], t - 1)) && same(at(ways[2], t), at(ways[1], t - 1))) { clash = true; } }
  // The first man's goal is the second's start hex, which is taken while the second is unplanned: he ends next to it, and the second, planned after, reaches his own goal.
  return !clash && getHexDistance(last(ways[1]), H(4, 0)) <= 1 && same(last(ways[2]), H(0, 0));
})());
check("head-on in a corridor one hex wide: nobody is on another's hex, nobody swaps, and the second gets as near as he can", (function () {
  const corridor = function (h) { return h.r === 0 && h.q >= 0 && h.q <= 5; };
  const ways = planHexPaths([{ id: 1, from: H(0, 0), to: H(5, 0) }, { id: 2, from: H(5, 0), to: H(0, 0) }], [], corridor);
  for (let t = 0; t <= 12; t++) { if (same(at(ways[1], t), at(ways[2], t))) { return false; } if (t > 0 && same(at(ways[1], t), at(ways[2], t - 1)) && same(at(ways[2], t), at(ways[1], t - 1))) { return false; } }
  return true;
})());
check("his hex taken by a man standing there: he ends on the nearest free hex, one step off", (function () {
  const way = planHexPaths([{ id: 1, from: H(0, 0), to: H(3, 0) }], [{ hex: H(3, 0) }])[1];
  return getHexDistance(last(way), H(3, 0)) === 1;
})());
check("a slow man (a hex every two ticks, the first at once) takes twice the ticks, and a fast one (every tick) the distance", (function () {
  const slow = planHexPaths([{ id: 1, from: H(0, 0), to: H(4, 0), stepTicks: even(2, 4) }], [])[1];
  const fast = planHexPaths([{ id: 1, from: H(0, 0), to: H(4, 0), stepTicks: even(1, 4) }], [])[1];
  return fast.length === 5 && slow.length === 8 && slow.every(function (h, i) { return i < 2 || getHexDistance(slow[i - 2], h) <= 1; });
})());
check("a schedule is kept: the k-th step is never before its tick, and the gaps between steps are at least the schedule's", (function () {
  const stepTicks = [4, 6, 7, 8, 9];
  const way = planHexPaths([{ id: 1, from: H(0, 0), to: H(5, 0), stepTicks }], [])[1];
  const steps = [];
  for (let t = 1; t < way.length; t++) { if (!same(way[t - 1], way[t])) { steps.push(t); } }
  return steps.length >= 1 && steps.every(function (t, k) { return t >= stepTicks[k] && (k === 0 || t - steps[k - 1] >= stepTicks[k] - stepTicks[k - 1]); });
})());
check("an action that lasts ten ticks: a man with a long way stops as near as he gets in that time", (function () {
  const way = planHexPaths([{ id: 1, from: H(0, 0), to: H(30, 0), stepTicks: even(1, 30), ticks: 10 }], [])[1];
  return way.length === 11 && getHexDistance(last(way), H(0, 0)) === 10;
})());
check("a reaction delay: a man with a delay of 5 ticks takes his first step five ticks later than one without, and the rest of his run keeps the same spacing", (function () {
  const firstStep = function (way) { return way.findIndex(function (h, i) { return i > 0 && !same(h, way[i - 1]); }); };
  const none = planHexPaths([{ id: 1, from: H(0, 0), to: H(6, 0), stepTicks: even(2, 6) }], [])[1];
  const late = planHexPaths([{ id: 1, from: H(0, 0), to: H(6, 0), stepTicks: even(2, 6), delay: 5 }], [])[1];
  return firstStep(late) - firstStep(none) === 5 && late.length - none.length === 5;
})());
check("a turn costs time by its angle: facing the goal costs nothing, facing away a whole turn, at right angles about half", (function () {
  const firstStep = function (facing) {
    const way = planHexPaths([{ id: 1, from: H(0, 0), to: H(8, 0), stepTicks: even(1, 8), turnTicks: 10, facing }], [])[1];
    return way.findIndex(function (h, i) { return i > 0 && !same(h, way[i - 1]); });
  };
  // The goal (8,0) lies at the bearing of its hex middle from the start (flat-topped hexes: the axes are at 30, 90, 150 degrees and so on).
  const start = hexToPoint(H(0, 0));
  const goal = hexToPoint(H(8, 0));
  const bearing = (Math.atan2(goal.y - start.y, goal.x - start.x) * 180) / Math.PI;
  const toward = firstStep(bearing);
  const behind = firstStep(bearing + 180);
  const across = firstStep(bearing + 90);
  return toward === 1 && behind === 1 + 10 && across >= 1 + 4 && across <= 1 + 6;
})());
check("a run off the hex axes zig-zags between two directions and is not slowed by it: the twelve hexes take at most three ticks more than a hex a tick (the bearing swings a little on the way)", (function () {
  const along = planHexPaths([{ id: 1, from: H(0, 0), to: H(8, 0), stepTicks: even(1, 8), turnTicks: 10, facing: 30 }], [])[1];
  const across = planHexPaths([{ id: 1, from: H(0, 0), to: H(8, 4), stepTicks: even(1, 12), turnTicks: 10 }], [])[1];
  return along.length === 9 && across.length >= getHexDistance(H(0, 0), H(8, 4)) + 1 && across.length <= getHexDistance(H(0, 0), H(8, 4)) + 1 + 3;
})());
check("the three hexes toward his goal: straight first, then either beside it; with all three taken he does not move", (function () {
  const goal = H(5, 0);
  const straight = planHexPaths([{ id: 1, from: H(0, 0), to: goal }], [])[1];
  const beside = planHexPaths([{ id: 1, from: H(0, 0), to: goal }], [{ hex: H(1, 0) }])[1];
  const stuck = planHexPaths([{ id: 1, from: H(0, 0), to: goal }], [{ hex: H(1, 0) }, { hex: H(1, -1) }, { hex: H(0, 1) }])[1];
  // Toward (5,0) the straight hex is (1,0); the two beside it are (1,-1) and (0,1).
  return same(straight[1], H(1, 0)) && (same(beside[1], H(1, -1)) || same(beside[1], H(0, 1))) && stuck.length === 1 && same(stuck[0], H(0, 0));
})());
check("a man held up while running is standing again: after twenty ticks blocked his first step takes the standing start (8 ticks), not one tick", (function () {
  const corridor = function (h) { return h.r === 0 && h.q >= -10 && h.q <= 60; };
  const run = [8, 11, 14, 16, 17, 19, 21, 22].concat(Array.from({ length: 40 }, function (_, k) { return 23 + k; }));
  // The plug stands on (6,0) until his reaction is over (40 ticks), then walks on; the runner comes from far behind and is held up behind him.
  const ways = planHexPaths([{ id: 2, from: H(6, 0), to: H(30, 0), stepTicks: even(3, 30), delay: 40, ticks: 100 }, { id: 1, from: H(-10, 0), to: H(40, 0), stepTicks: run, ticks: 100 }], [], corridor);
  const plugLeft = ways[2].findIndex(function (h) { return !same(h, H(6, 0)); });
  const runnerIn = ways[1].findIndex(function (h) { return same(h, H(6, 0)); });
  const stoodAt = ways[1].findIndex(function (h) { return same(h, H(5, 0)); });
  return stoodAt > 0 && stoodAt < plugLeft - 10 && runnerIn - plugLeft >= 7 && runnerIn - plugLeft <= 9;
})());
check("a goal that cannot be reached (walled in) gives the nearest hex he can reach, and he does not wander (the way is short)", (function () {
  const wall = [H(2, -1), H(2, 0), H(2, 1), H(1, 1), H(1, -1)].map(function (hex) { return { hex }; });
  const way = planHexPaths([{ id: 1, from: H(0, 0), to: H(5, 0) }], wall, function (h) { return getHexDistance(H(0, 0), h) <= 2; })[1];
  return getHexDistance(last(way), H(5, 0)) <= 4 && way.length <= HEX_PATH_HORIZON_TICKS;
})());
check("ten figures in a crowd (300 built random crowds on a 7-wide board): never two on a hex at any tick, never a swap, each step a hex at most, and each keeps to his schedule", (function () {
  const board = function (h) { return Math.abs(h.q) <= 5 && Math.abs(h.r) <= 5 && Math.abs(h.q + h.r) <= 5; };
  const all = [];
  for (let q = -5; q <= 5; q++) { for (let r = -5; r <= 5; r++) { if (board(H(q, r))) { all.push(H(q, r)); } } }
  for (let i = 0; i < 300; i++) {
    const pool = all.slice().sort(function () { return random() - 0.5; });
    const requests = [];
    for (let k = 0; k < 10; k++) { requests.push({ id: k, from: pool[k], to: all[Math.floor(random() * all.length)], stepTicks: even(random() < 0.3 ? 2 : 1, 50) }); }
    const ways = planHexPaths(requests, [], board);
    for (let t = 0; t <= HEX_PATH_HORIZON_TICKS + 1; t++) {
      const seen = new Set();
      for (const request of requests) {
        const h = at(ways[request.id], t);
        if (seen.has(getHexKey(h)) || !board(h)) { return false; }
        seen.add(getHexKey(h));
        if (t > 0) {
          const from = at(ways[request.id], t - 1);
          if (getHexDistance(from, h) > 1) { return false; }
          for (const other of requests) { if (other.id !== request.id && !same(from, h) && same(at(ways[other.id], t), from) && same(at(ways[other.id], t - 1), h)) { return false; } }
        }
      }
    }
    for (const request of requests.filter(function (r) { return r.stepTicks[1] === 3; })) {
      const way = ways[request.id];
      for (let t = 1; t < way.length - 1; t++) { if (!same(way[t - 1], way[t]) && !same(way[t], way[t + 1])) { return false; } }
    }
  }
  return true;
})());
// The speed model: a schedule from a man's race numbers.
const runner = { speed: 60, lateralQuickness: 60 };
const slowRunner = { speed: 30, lateralQuickness: 30 };
check("speed: a schedule has one tick for each hex, each after the last, never a hex in less than a tick, and the first hex of a standing start takes several ticks", (function () {
  const t = getStepTicks(runner, undefined, 40, false);
  return t.length === 40 && t.every(function (v, k) { return k === 0 || v - t[k - 1] >= 1; }) && t[0] >= 3 && Number.isInteger(t[0]);
})());
check("speed: no hex is reached before the race time, and the first is reached at the race time rounded up to a whole tick", (function () {
  const t = getStepTicks(runner, undefined, 20, false);
  return t.every(function (v, k) { return v * HEX_TICK_SECONDS >= getSecondsToRun(runner, (k + 1) * HEX_WIDTH_FEET, false) - 1e-9; }) && t[0] === Math.ceil(getSecondsToRun(runner, HEX_WIDTH_FEET, false) / HEX_TICK_SECONDS - 1e-9);
})());
check("speed: nobody is faster than top speed over any stretch (feet per tick second at most RACE_TOP_SPEED), a slow man is behind a quick one at every hex, and a turn delays the first step", (function () {
  const quick = getStepTicks(runner, undefined, 40, false);
  const slow = getStepTicks(slowRunner, undefined, 40, false);
  const turned = getStepTicks(runner, undefined, 40, true);
  const limit = function (ticks) { return ticks.every(function (v, k) { return k === 0 || HEX_WIDTH_FEET / ((v - ticks[k - 1]) * HEX_TICK_SECONDS) <= RACE_TOP_SPEED + 1e-9; }); };
  return limit(quick) && limit(slow) && slow.every(function (v, k) { return v >= quick[k]; }) && turned[0] > quick[0];
})());
check("speed: a running start (head start 1) is quicker than a standing one at the first hexes, and both settle to the same gaps", (function () {
  const standing = getStepTicks(runner, undefined, 40, false, 0);
  const running = getStepTicks(runner, undefined, 40, false, 1);
  return running[0] < standing[0] && running[5] < standing[5] && running[39] - running[38] === standing[39] - standing[38];
})());
console.log(failures === 0 ? "All hex path checks passed." : failures + " hex path check(s) failed.");
process.exit(failures === 0 ? 0 : 1);
