import { zones, zoneIds } from "../../../data/match/zones.js";
import * as config from "../../../data/match3/courtGeometryConfig.js";

// Rules (rule-inventory): DEF-06.
// The one geometry module of match3 (decided 25 Dec, option D). Rules never read raw coordinates: they ask this module. Everything inside a possession is in the
// attacker's frame (the basket being attacked is at y = RIM_FROM_BASELINE_FEET, x = 0). Frames and events are written in the fixed court frame by
// the event writer, through toFixed(); at a change of possession flipFrame() turns every position once.

const RIM = { x: 0, y: config.RIM_FROM_BASELINE_FEET };

// Whether a point is inside the lines (attacker's frame: x sideways, y from the baseline), with a margin.
export function isInBounds(point, margin) {
  return Math.abs(point.x) <= config.COURT_WIDTH_FEET / 2 - margin && point.y >= margin && point.y <= config.COURT_LENGTH_FEET - margin;
}

// The point pulled back inside the lines, keeping the margin.
export function keepInBounds(point, margin) {
  const side = config.COURT_WIDTH_FEET / 2 - margin;
  return { x: Math.max(-side, Math.min(side, point.x)), y: Math.max(margin, Math.min(config.COURT_LENGTH_FEET - margin, point.y)) };
}

export function getRim() {
  return RIM;
}

export function distanceToRim(point) {
  return Math.hypot(point.x - RIM.x, point.y - RIM.y);
}

export function distanceBetween(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

// The zone whose reference point is nearest to the position (the lookup the old engine used; decided: zones stay as a lookup).
export function zoneOf(point) {
  let best = null;
  let bestDistance = Infinity;
  for (const id of zoneIds) {
    const dx = point.x - zones[id].x;
    const dy = point.y - zones[id].y;
    const distance = dx * dx + dy * dy;
    if (distance < bestDistance) {
      best = id;
      bestDistance = distance;
    }
  }
  return best;
}

// A point from the attacker's frame to the fixed court frame, for a side attacking in direction attackDir (+1 or -1), and back.
export function toFixed(attackDir, point) {
  return attackDir === 1
    ? { x: config.COURT_LENGTH_FEET - point.y, y: point.x }
    : { x: point.y, y: -point.x };
}

export function fromFixed(attackDir, point) {
  return attackDir === 1
    ? { x: point.y, y: config.COURT_LENGTH_FEET - point.x }
    : { x: -point.y, y: point.x };
}

// The same place seen by the other team: the possession changes and the attacker's frame turns 180 degrees about the middle of the court.
export function flipFrame(point) {
  return { x: -point.x, y: config.COURT_LENGTH_FEET - point.y };
}

// A unit vector from a point toward the rim (0, -1 when the point is the rim).
export function directionToRim(point) {
  const length = distanceToRim(point);
  return length === 0 ? { x: 0, y: -1 } : { x: (RIM.x - point.x) / length, y: (RIM.y - point.y) / length };
}

// A point this many feet from "from" toward "to" (all of the way if feet is more than the distance).
export function stepToward(from, to, feet) {
  const distance = distanceBetween(from, to);
  if (distance <= feet || distance === 0) {
    return { x: to.x, y: to.y };
  }
  return { x: from.x + ((to.x - from.x) / distance) * feet, y: from.y + ((to.y - from.y) / distance) * feet };
}

// The distance from a point to the segment a-b, in feet.
export function distanceToSegment(point, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0) {
    return distanceBetween(point, a);
  }
  const t = Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared));
  return Math.hypot(point.x - (a.x + t * dx), point.y - (a.y + t * dy));
}

// The point on the segment a-b nearest to the given point.
export function nearestOnSegment(point, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0) {
    return { x: a.x, y: a.y };
  }
  const t = Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared));
  return { x: a.x + t * dx, y: a.y + t * dy };
}

// A point to run through so a path from a to b goes round a body standing near it: where the path passes the body, moved sideways, away from him, by avoidFeet.
// Returns null when the body is farther than triggerFeet from the path (no detour needed).
export function getDetourPoint(a, b, body, triggerFeet, avoidFeet) {
  const nearest = nearestOnSegment(body, a, b);
  if (distanceBetween(nearest, body) >= triggerFeet) {
    return null;
  }
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.hypot(dx, dy);
  if (length === 0) {
    return null;
  }
  let nx = -dy / length;
  let ny = dx / length;
  // Away from the body; a body exactly on the line is passed on the side the path turns to (the left of the path).
  const side = (body.x - nearest.x) * nx + (body.y - nearest.y) * ny;
  if (side > 0) {
    nx = -nx;
    ny = -ny;
  }
  return keepInBounds({ x: nearest.x + nx * avoidFeet, y: nearest.y + ny * avoidFeet }, config.COURT_KEEP_IN_FEET);
}

// Bodies take space: a point closer than minFeet to the anchor is moved out to minFeet along the line from the anchor through it (from the anchor toward the rim
// when it is on the anchor), so no two movers end on one spot.
export function keepApart(point, anchor, minFeet) {
  const distance = distanceBetween(point, anchor);
  if (distance >= minFeet) {
    return { x: point.x, y: point.y };
  }
  const away = distance === 0 ? directionToRim(anchor) : { x: (point.x - anchor.x) / distance, y: (point.y - anchor.y) / distance };
  return { x: anchor.x + away.x * minFeet, y: anchor.y + away.y * minFeet };
}

// Rounds to FRAME_ROUND_FEET. Divides by a whole scale (not multiplies by 0.1) so 3.3 is stored as 3.3 and not 3.3000000000000003.
const ROUND_SCALE = Math.round(1 / config.FRAME_ROUND_FEET);
export function roundFeet(value) {
  return Math.round(value * ROUND_SCALE) / ROUND_SCALE;
}
