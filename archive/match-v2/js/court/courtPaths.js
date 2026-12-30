import { COURT_RUN_FEET_PER_SECOND, COURT_MOTION } from "../../data/match/courtViewConfig.js";

// The small pure pieces of motion the court model is made of (no DOM, no clock): a path walked in time, the arc of a flight, curves and easing. All places are { x, y } in the
// picture's feet (y down). Times are milliseconds on the timeline's one clock.

export function hashNumber(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 4294967296;
}

export function distance(a, b) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function unit(from, to) {
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  return { x: (to.x - from.x) / length, y: (to.y - from.y) / length };
}

// Where a motion with this easing is after a share of its time (0 to 1): "linear", or CSS ease-in-out (cubic-bezier .42 0 .58 1).
export function easedShare(share, easing) {
  if (easing === "linear" || share <= 0 || share >= 1) {
    return Math.min(1, Math.max(0, share));
  }
  const bezier = (u, a, b) => 3 * (1 - u) * (1 - u) * u * a + 3 * (1 - u) * u * u * b + u * u * u;
  let low = 0;
  let high = 1;
  for (let step = 0; step < 24; step++) {
    const mid = (low + high) / 2;
    if (bezier(mid, 0.42, 0.58) < share) {
      low = mid;
    } else {
      high = mid;
    }
  }
  return bezier((low + high) / 2, 0, 1);
}

// A walk along a path of points: { t0, t1, points, lengths, total, easing, wait }. wait (0 to 1) is the share of the time spent standing at the first point before the path starts
// (a defender who waits a moment before he follows).
export function makeWalk(points, t0, ms, easing = "inOut", wait = 0) {
  const lengths = [0];
  for (let index = 1; index < points.length; index++) {
    lengths.push(lengths[index - 1] + distance(points[index - 1], points[index]));
  }
  const total = lengths[lengths.length - 1];
  // Nobody runs faster than a runner can: a long way takes longer than the time asked for (the fastest moment of an ease-in-out run is 1.5 times its average).
  const peak = easing === "linear" ? 1 : 1.5;
  const time = Math.max(ms, ((total * peak) / COURT_RUN_FEET_PER_SECOND / Math.max(0.2, 1 - wait)) * 1000);
  return { t0, t1: t0 + time, points, lengths, total, easing, wait };
}

export function walkPlace(walk, time) {
  const last = walk.points[walk.points.length - 1];
  if (time <= walk.t0) {
    return walk.points[0];
  }
  if (time >= walk.t1) {
    return last;
  }
  const share = (time - walk.t0) / (walk.t1 - walk.t0);
  const eased = easedShare(share, walk.easing);
  const progress = walk.wait > 0 ? Math.min(1, Math.max(0, (eased - walk.wait) / (1 - walk.wait))) : eased;
  const at = progress * walk.total;
  let part = 1;
  while (part < walk.points.length - 1 && walk.lengths[part] < at) {
    part++;
  }
  const span = walk.lengths[part] - walk.lengths[part - 1];
  const along = span <= 0 ? 1 : (at - walk.lengths[part - 1]) / span;
  const a = walk.points[part - 1];
  const b = walk.points[part];
  return { x: a.x + (b.x - a.x) * along, y: a.y + (b.y - a.y) * along };
}

// A bend from one place to another: through a point beside the middle (share of the distance, to the side given), as nine points.
export function curve(from, to, bulge, side) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  const control = { x: (from.x + to.x) / 2 + (-dy / length) * bulge * length * side, y: (from.y + to.y) / 2 + (dx / length) * bulge * length * side };
  const points = [];
  for (let step = 0; step <= 8; step++) {
    const t = step / 8;
    points.push({ x: (1 - t) * (1 - t) * from.x + 2 * (1 - t) * t * control.x + t * t * to.x, y: (1 - t) * (1 - t) * from.y + 2 * (1 - t) * t * control.y + t * t * to.y });
  }
  return points;
}

// The arc of a pass follows its length: a share of the distance, between a floor and a ceiling, and never more than a fifth of the distance, so the rise cannot come down faster
// than the ball travels (a short pass up the picture would otherwise go backwards at the end). The ball grows with the arc.
export function getPassArc(from, to) {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const arc = Math.min(Math.max(length * COURT_MOTION.passArcShare, COURT_MOTION.passArcMinFeet), COURT_MOTION.passArcMaxFeet, length * COURT_MOTION.passArcMaxShare);
  return { arcFeet: arc, scale: 1 + (COURT_MOTION.passScale - 1) * Math.min(1, arc / COURT_MOTION.passArcFeet) };
}

// A flight from one point to another: a straight line on the floor, a rise (up the picture) and a growing ball in the middle. A function of the share u (0 to 1).
export function flightAt(from, to, arcFeet, scale, u) {
  const height = 4 * u * (1 - u);
  return { x: from.x + (to.x - from.x) * u, y: from.y + (to.y - from.y) * u - arcFeet * height, scale: 1 + (scale - 1) * height };
}
