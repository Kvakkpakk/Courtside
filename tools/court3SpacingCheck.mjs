// The overlap push of the court3 drawing (js/court3/spacing.js): figures far apart do not move, a pair on top of each other is pushed apart, nobody is drawn more than the
// maximum shift from his true spot, the input is never changed, and over many random scenes the share of overlapping pairs falls. Run with: node tools/court3SpacingCheck.mjs
// One run per batch of changes: more than one run needs Ola's approval first.
console.log("One run per batch of changes: more than one run needs Ola's approval first.");
import { spreadFigures } from "../js/court3/spacing.js";
import { COURT3_SPACING } from "../data/match3/court3ViewConfig.js";

let failed = 0;
function check(name, ok) { console.log((ok ? "ok   " : "FAIL ") + name); if (!ok) { failed += 1; } }
let seed = 5;
const random = function () { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const far = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 10 }];
const farDrawn = spreadFigures(far);
check("far apart: nobody moves", farDrawn.every(function (p, i) { return p.x === far[i].x && p.y === far[i].y; }));
const close = [{ x: 5, y: 5 }, { x: 5.4, y: 5 }];
const closeDrawn = spreadFigures(close);
check("close: pushed apart, the input is not changed", Math.hypot(closeDrawn[0].x - closeDrawn[1].x, closeDrawn[0].y - closeDrawn[1].y) > 0.4 && close[0].x === 5 && close[1].x === 5.4);
const same = spreadFigures([{ x: 3, y: 3 }, { x: 3, y: 3 }]);
check("on the same spot: still pushed apart, with no NaN", Number.isFinite(same[0].x) && Math.hypot(same[0].x - same[1].x, same[0].y - same[1].y) > 1);
let maxShift = 0;
let before = 0;
let after = 0;
for (let scene = 0; scene < 500; scene++) {
  const points = [];
  for (let i = 0; i < 10; i++) { points.push({ x: 40 + random() * 14, y: -10 + random() * 20 }); }
  const drawn = spreadFigures(points);
  for (let i = 0; i < 10; i++) {
    maxShift = Math.max(maxShift, Math.hypot(drawn[i].x - points[i].x, drawn[i].y - points[i].y));
    for (let j = i + 1; j < 10; j++) {
      if (Math.hypot(points[i].x - points[j].x, points[i].y - points[j].y) < COURT3_SPACING.minDistanceFeet - 0.05) { before += 1; }
      if (Math.hypot(drawn[i].x - drawn[j].x, drawn[i].y - drawn[j].y) < COURT3_SPACING.minDistanceFeet - 0.05) { after += 1; }
    }
  }
}
check("nobody is drawn more than " + COURT3_SPACING.maxShiftFeet + " ft from his true spot (max " + maxShift.toFixed(2) + ")", maxShift <= COURT3_SPACING.maxShiftFeet + 1e-9);
check("crowded random scenes: overlapping pairs fall by more than 80% (" + before + " to " + after + ")", after < before * 0.2);
console.log(failed === 0 ? "All court3 spacing checks passed." : failed + " FAILED");
process.exit(failed === 0 ? 0 : 1);
