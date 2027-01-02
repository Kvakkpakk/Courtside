// The arc of a shot in the half court's picture. The config is COURT3_SHOT_ARCS and COURT3_ARC_SHAPE in data/match3/court3ViewConfig.js.
import { COURT3_SHOT_ARCS, COURT3_ARC_SHAPE as SHAPE } from "../../data/match3/court3ViewConfig.js";

// A number from 0 to 1 that depends only on the shot's id (the picture must be the same every time it is drawn, and the engine's named rolls are not for the picture).
export function getArcRoll(id) {
  let t = (Math.imul(id + 1, 0x9e3779b1) + 0x6d2b79f5) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function getEntryAngle(kind, id) {
  const range = COURT3_SHOT_ARCS[kind] === undefined ? COURT3_SHOT_ARCS.mid : COURT3_SHOT_ARCS[kind];
  return range[0] + (range[1] - range[0]) * getArcRoll(id);
}

// How far above the rim the apex is (feet) for a parabola that comes down into the ring at `angle` degrees after `feet` of flight from a hand at the release height. A parabola that comes
// down at slope tan(angle) with apex H over the rim is x = 2H / tan(angle) from the apex to the ring and sqrt(1 + drop / H) times that on the way up (the hand is `drop` below the rim), so the
// distance is feet = x * (1 + sqrt(1 + drop / H)); solved for H by halving.
export function getApexOverRim(feet, angle) {
  const drop = SHAPE.rimFeet - SHAPE.releaseFeet;
  const slope = Math.tan((angle * Math.PI) / 180);
  let low = 0.01;
  let high = 80;
  for (let i = 0; i < 60; i++) {
    const middle = (low + high) / 2;
    if ((feet * slope) / (2 * middle) > 1 + Math.sqrt(1 + drop / middle)) { low = middle; } else { high = middle; }
  }
  return (low + high) / 2;
}

// The peak of the ball in the picture, as a share of the rim's height.
export function getPeakShare(kind, id, feet) {
  const over = getApexOverRim(Math.max(feet, 0.5), getEntryAngle(kind, id));
  return Math.min(SHAPE.maxPeak, Math.max(SHAPE.minPeak, 1 + (over * SHAPE.lift) / SHAPE.rimFeet));
}
