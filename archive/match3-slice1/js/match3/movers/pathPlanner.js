import { distanceBetween, isInBounds } from "./geometry.js";
import { COURT_KEEP_IN_FEET as KEEP_IN_FEET } from "../../../data/match3/courtGeometryConfig.js";
import { MIN_PATH_FEET, CONTACT_PATH_FEET, PATH_DETOUR_STEPS_FEET, PATH_SAMPLES } from "../../../data/match3/moverConfig.js";

// Paths take space (26 Dec, Ola: figures never walk through each other). The moves of one action start and end together, so at any share of the time each figure is
// a share of the way along his polyline (by length, the way the court reads it). The planner checks the figures against each other at PATH_SAMPLES places in time and,
// where two would come closer than MIN_PATH_FEET, gives the one of lower priority a detour point to the side. Pairs that are in contact on purpose may come
// as close as CONTACT_PATH_FEET. It only reads and writes plain points in the attacker's frame.

// The point a share (0 to 1) of the way along the polyline from, via, to, by length.
export function pointAlong(from, via, to, share) {
  const points = via === null || via === undefined ? [from, to] : [from, via, to];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += distanceBetween(points[i - 1], points[i]);
  }
  if (total === 0 || share <= 0) {
    return { x: from.x, y: from.y };
  }
  let left = Math.min(1, share) * total;
  for (let i = 1; i < points.length; i++) {
    const length = distanceBetween(points[i - 1], points[i]);
    if (left <= length || i === points.length - 1) {
      const t = length === 0 ? 1 : Math.min(1, left / length);
      return { x: points[i - 1].x + (points[i].x - points[i - 1].x) * t, y: points[i - 1].y + (points[i].y - points[i - 1].y) * t };
    }
    left -= length;
  }
  return { x: to.x, y: to.y };
}

function isContact(contacts, a, b) {
  return contacts.some(function (pair) {
    return (pair[0] === a && pair[1] === b) || (pair[0] === b && pair[1] === a);
  });
}

// The places the others are at, by sample: the figures that move (by the share of the way) and the bodies that stand still (only the ones near this path).
function getObstacles(entry, planned, bodies, contacts, reach) {
  const moving = planned.map(function (other) {
    const places = [];
    for (let i = 0; i <= PATH_SAMPLES; i++) {
      places.push(pointAlong(other.from, other.via, other.to, i / PATH_SAMPLES));
    }
    return { limit: isContact(contacts, entry.id, other.id) ? CONTACT_PATH_FEET : MIN_PATH_FEET, places };
  });
  const standing = bodies.filter(function (body) {
    return distanceBetween(body, entry.from) < reach && distanceBetween(body, entry.to) < reach;
  }).map(function (body) {
    return { limit: isContact(contacts, entry.id, body.id) ? CONTACT_PATH_FEET : MIN_PATH_FEET, point: body };
  });
  return { moving, standing };
}

// How far above the limit the closest approach of a path to the others is (negative: a violation), over all the places checked.
function getClearance(entry, via, obstacles) {
  let worst = Infinity;
  for (let i = 0; i <= PATH_SAMPLES; i++) {
    const here = pointAlong(entry.from, via, entry.to, i / PATH_SAMPLES);
    for (const other of obstacles.moving) {
      worst = Math.min(worst, distanceBetween(here, other.places[i]) - other.limit);
    }
    for (const body of obstacles.standing) {
      worst = Math.min(worst, distanceBetween(here, body.point) - body.limit);
    }
  }
  return worst;
}

// entries: [{ id, from, to, via }] in order of priority (the first keeps his path unless it runs through a body that stands still); bodies: [{ id, x, y }] who
// do not move; contacts: [[idA, idB]] pairs allowed to touch. Returns the entries with a via where the planner gave one.
export function planPaths(entries, bodies, contacts) {
  const planned = [];
  for (const entry of entries) {
    const made = { ...entry };
    const obstacles = getObstacles(made, planned, bodies, contacts, distanceBetween(made.from, made.to) + 12);
    if (getClearance(made, made.via, obstacles) < 0) {
      // Candidate detour points on rings round the middle of the path (and round his own detour point): the shortest way that clears everyone, else the one that clears most.
      const mid = { x: (made.from.x + made.to.x) / 2, y: (made.from.y + made.to.y) / 2 };
      const centres = made.via === null || made.via === undefined ? [mid] : [made.via, mid];
      const lengthOf = function (via) {
        return distanceBetween(made.from, via) + distanceBetween(via, made.to);
      };
      let best = { via: made.via === undefined ? null : made.via, clearance: getClearance(made, made.via, obstacles), length: Infinity };
      let found = false;
      for (const centre of centres) {
        for (const step of PATH_DETOUR_STEPS_FEET) {
          for (let degrees = 0; degrees < 360; degrees += 30) {
            const candidate = { x: centre.x + Math.cos((degrees * Math.PI) / 180) * step, y: centre.y + Math.sin((degrees * Math.PI) / 180) * step };
            if (!isInBounds(candidate, KEEP_IN_FEET)) {
              continue;
            }
            const clearance = getClearance(made, candidate, obstacles);
            const length = lengthOf(candidate);
            if (clearance >= 0 ? (!found || length < best.length) : (!found && clearance > best.clearance)) {
              found = found || clearance >= 0;
              best = { via: candidate, clearance, length };
            }
          }
        }
      }
      made.via = best.via;
    }
    planned.push(made);
  }
  return planned;
}
