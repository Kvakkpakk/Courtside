import { distanceBetween, isInBounds } from "./geometry.js";
import { COURT_KEEP_IN_FEET as KEEP_IN_FEET } from "../../../data/match3/courtGeometryConfig.js";
import { MIN_PATH_FEET, CONTACT_PATH_FEET, PATH_DETOUR_STEPS_FEET, PATH_SAMPLES, END_SHIFT_STEPS_FEET, END_APART_FEET, SIDE_RULE_ROUNDS, SIDE_RULE_MARGIN_FEET, SIDE_RULE_TIE_FEET, SIDE_RULE_GROWTH, PLANNED_MOVE_KINDS } from "../../../data/match3/moverConfig.js";

// Paths take space (26 Dec, Ola: figures never walk through each other). The moves of one action start and end together, so at any share of the time each figure is
// a share of the way along his polyline (by length, the way the court reads it). The planner checks the figures against each other at PATH_SAMPLES places in time and,
// where two would come closer than MIN_PATH_FEET, gives the one of lower priority a detour point to the side. Pairs that are in contact on purpose may come
// as close as CONTACT_PATH_FEET. It only reads and writes plain points in the attacker's frame.

// A figure's way (from, via, to) with its lengths worked out once, so the point at each of many shares costs no distances.
function makeWay(from, via, to) {
  const points = via === null || via === undefined ? [from, to] : [from, via, to];
  const lengths = [];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const length = distanceBetween(points[i - 1], points[i]);
    lengths.push(length);
    total += length;
  }
  return { points, lengths, total, from, to };
}

// The point a share (0 to 1) of the way along a way, by length. Written into `out` (the hot loop of the planner reuses two scratch points, so it makes no garbage).
function pointOnWayInto(way, share, out) {
  const { points, lengths, total } = way;
  if (total === 0 || share <= 0) {
    out.x = way.from.x;
    out.y = way.from.y;
    return out;
  }
  let left = Math.min(1, share) * total;
  for (let i = 1; i < points.length; i++) {
    const length = lengths[i - 1];
    if (left <= length || i === points.length - 1) {
      const t = length === 0 ? 1 : Math.min(1, left / length);
      out.x = points[i - 1].x + (points[i].x - points[i - 1].x) * t;
      out.y = points[i - 1].y + (points[i].y - points[i - 1].y) * t;
      return out;
    }
    left -= length;
  }
  out.x = way.to.x;
  out.y = way.to.y;
  return out;
}

function pointOnWay(way, share) {
  return pointOnWayInto(way, share, { x: 0, y: 0 });
}

// The point a share (0 to 1) of the way along the polyline from, via, to, by length.
export function pointAlong(from, via, to, share) {
  return pointOnWay(makeWay(from, via, to), share);
}

// The seconds an entry takes for the way via `via` (they depend on the way he really goes: a detour is longer); undefined without timing. Worked out once per way.
function getWaySeconds(entry, via) {
  if (entry.timing === undefined) {
    return undefined;
  }
  return entry.timing.secondsFor === undefined ? entry.timing.seconds : entry.timing.secondsFor(via === undefined ? entry.via : via, entry.to);
}

// How far along its way an entry is at sample i of PATH_SAMPLES, given the seconds of the way. Without timing every figure starts and ends together; with timing ({ delay, seconds,
// total }) he stands until his delay is over and then covers his way in his own seconds, the sample being a share of the action's total seconds (slice 2, adjustment 3).
function shareAtSeconds(entry, i, seconds) {
  if (entry.timing === undefined) {
    return i / PATH_SAMPLES;
  }
  const t = (i / PATH_SAMPLES) * entry.timing.total;
  return seconds <= 0 ? 1 : Math.min(1, Math.max(0, (t - entry.timing.delay) / seconds));
}

// What decides how long a figure's way takes, as text: the minimum, the speed numbers and the delay and the total of the action.
function getTimingKey(entry) {
  return entry.timing === undefined ? "-" : [entry.timing.key, entry.timing.delay, entry.timing.total].join("/");
}

function isContact(contacts, a, b) {
  return contacts.some(function (pair) {
    return (pair[0] === a && pair[1] === b) || (pair[0] === b && pair[1] === a);
  });
}

// The limit (feet) that holds between an entry and another figure that starts at `start`: the contact distance for a pair allowed to touch, else the least distance, and never
// more than the distance they start at.
function getLimit(entry, otherId, start, contacts) {
  return Math.min(isContact(contacts, entry.id, otherId) ? CONTACT_PATH_FEET : MIN_PATH_FEET, distanceBetween(entry.from, start) - 0.05);
}

// What the planning of one entry depends on, as exact text (the route cache's key; see the note above planPaths): his own start, end, hint and timing, and for every other
// figure that bears on it what getObstacles reads from him. Made without the samples, so a repeated situation costs a lookup and not the building of the obstacles.
function getEntryKey(entry, planned, bodies, contacts, reach, pending) {
  const parts = [entry.from.x, entry.from.y, entry.to.x, entry.to.y, entry.via ? entry.via.x : "-", entry.via ? entry.via.y : "-", getTimingKey(entry)];
  for (const other of planned) {
    parts.push("m", other.from.x, other.from.y, other.to.x, other.to.y, other.via ? other.via.x : "-", other.via ? other.via.y : "-", getTimingKey(other), getLimit(entry, other.id, other.from, contacts));
  }
  for (const other of pending) {
    if (other.timing !== undefined && other.timing.delay > 0) {
      parts.push("p", other.from.x, other.from.y, other.timing.delay, other.timing.total, getLimit(entry, other.id, other.from, contacts));
    }
  }
  for (const body of bodies) {
    if (distanceBetween(body, entry.from) < reach && distanceBetween(body, entry.to) < reach) {
      parts.push("s", body.x, body.y, getLimit(entry, body.id, body, contacts));
    }
  }
  return parts.join(",");
}

// The box round the places a figure is at (null places left out): everything between two samples lies inside it too.
function getBox(places) {
  const box = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
  for (const place of places) {
    if (place !== null) {
      box.minX = Math.min(box.minX, place.x);
      box.maxX = Math.max(box.maxX, place.x);
      box.minY = Math.min(box.minY, place.y);
      box.maxY = Math.max(box.maxY, place.y);
    }
  }
  return box;
}

// The least distance between two boxes (0 when they overlap): no two points of them are closer, so a figure whose box is this far from another's, less the limit, cannot be the closest approach.
function getBoxGap(a, b) {
  const dx = Math.max(0, a.minX - b.maxX, b.minX - a.maxX);
  const dy = Math.max(0, a.minY - b.maxY, b.minY - a.maxY);
  return Math.sqrt(dx * dx + dy * dy);
}

// The places a planned figure is at, by sample, and the box round them. A planned entry never changes (a later plan makes new entries), so this is worked out once per entry.
const placesOfPlanned = new WeakMap();
function getPlannedPlaces(other) {
  let made = placesOfPlanned.get(other);
  if (made === undefined) {
    const places = [];
    const way = makeWay(other.from, other.via, other.to);
    const seconds = getWaySeconds(other, undefined);
    for (let i = 0; i <= PATH_SAMPLES; i++) {
      places.push(pointOnWay(way, shareAtSeconds(other, i, seconds)));
    }
    made = { places, box: getBox(places) };
    placesOfPlanned.set(other, made);
  }
  return made;
}

// The places the others are at, by sample: the figures that move (by the share of the way) and the bodies that stand still (only the ones near this path).
function getObstacles(entry, planned, bodies, contacts, reach, pending) {
  const moving = planned.map(function (other) {
    const made = getPlannedPlaces(other);
    const limit = getLimit(entry, other.id, made.places[0], contacts);
    return { limit, places: made.places, box: made.box };
  });
  // Those who come later in the priority are not planned yet, but while they stand through their delay they are bodies where they start.
  for (const other of pending || []) {
    if (other.timing === undefined || !(other.timing.delay > 0)) {
      continue;
    }
    const places = [];
    for (let i = 0; i <= PATH_SAMPLES; i++) {
      places.push((i / PATH_SAMPLES) * other.timing.total < other.timing.delay ? other.from : null);
    }
    const limit = getLimit(entry, other.id, other.from, contacts);
    moving.push({ limit, places, box: getBox(places) });
  }
  const standing = bodies.filter(function (body) {
    return distanceBetween(body, entry.from) < reach && distanceBetween(body, entry.to) < reach;
  }).map(function (body) {
    const limit = getLimit(entry, body.id, body, contacts);
    return { limit, point: body, box: { minX: body.x, maxX: body.x, minY: body.y, maxY: body.y } };
  });
  return { moving, standing };
}

// The closest two figures come to each other while each walks a straight line between two samples (a point on each at the start and the end of the interval).
function closestInInterval(a0, a1, b0, b1) {
  const rx = a0.x - b0.x;
  const ry = a0.y - b0.y;
  const dx = a1.x - b1.x - rx;
  const dy = a1.y - b1.y - ry;
  const square = dx * dx + dy * dy;
  const t = square === 0 ? 0 : Math.min(1, Math.max(0, -(rx * dx + ry * dy) / square));
  const x = rx + dx * t;
  const y = ry + dy * t;
  return Math.sqrt(x * x + y * y);
}

// stopAt (optional): the walk stops as soon as the result is negative and at or below stopAt, because the caller then has no use for the exact value (Infinity: any
// violation ends it). How far above the limit the closest approach of a path to the others is (negative: a violation), over the samples and over the straight stretches between them (two
// figures that cross fast can pass closer than any sample shows).
function getClearance(entry, via, obstacles, stopAt) {
  let worst = Infinity;
  let hasBefore = false;
  let here = { x: 0, y: 0 };
  let before = { x: 0, y: 0 };
  const way = makeWay(entry.from, via, entry.to);
  const seconds = getWaySeconds(entry, via);
  const moving = obstacles.moving;
  const standing = obstacles.standing;
  // A figure that stays further from the whole way than the closest approach found so far (by the boxes) cannot lower it: it is left out, and the answer is the same.
  const own = { minX: Math.min(entry.from.x, entry.to.x, via === null || via === undefined ? Infinity : via.x), maxX: Math.max(entry.from.x, entry.to.x, via === null || via === undefined ? -Infinity : via.x), minY: Math.min(entry.from.y, entry.to.y, via === null || via === undefined ? Infinity : via.y), maxY: Math.max(entry.from.y, entry.to.y, via === null || via === undefined ? -Infinity : via.y) };
  const lowMoving = moving.map(function (other) { return getBoxGap(own, other.box) - other.limit; });
  const lowStanding = standing.map(function (body) { return getBoxGap(own, body.box) - body.limit; });
  for (let i = 0; i <= PATH_SAMPLES; i++) {
    pointOnWayInto(way, shareAtSeconds(entry, i, seconds), here);
    for (let m = 0; m < moving.length; m++) {
      const other = moving[m];
      const place = other.places[i];
      if (place === null || lowMoving[m] >= worst) {
        continue;
      }
      const previous = other.places[i - 1];
      const gap = !hasBefore || previous === null ? distanceBetween(here, place) : closestInInterval(before, here, previous, place);
      const value = gap - other.limit;
      if (value < worst) {
        worst = value;
      }
    }
    for (let k = 0; k < standing.length; k++) {
      const body = standing[k];
      if (lowStanding[k] >= worst) {
        continue;
      }
      const value = distanceBetween(here, body.point) - body.limit;
      if (value < worst) {
        worst = value;
      }
    }
    if (worst < 0 && worst <= stopAt) {
      return worst;
    }
    const swap = before;
    before = here;
    here = swap;
    hasBefore = true;
  }
  return worst;
}

// The route cache (Ola, 26 Dec). A cache object (createRouteCache in routeCache.js) given to planPaths; without one every entry is planned in full. The key (getEntryKey) holds
// every number the planning reads, exactly, so a hit is the answer the planning would give, byte for byte, whatever the cache has seen before (blocked or not: an entry whose
// own way is clear is kept too). That is what lets one cache serve every game of a league, live or simulated, and lets a game be replayed from its seed (undo, an unkept game
// opened later, a sandbox restart) with the same events and frames. A key that rounds or bands would hit more often but would let the answer depend on the order the games
// ran in; it was tried and left (see slice2-plan.md).
const LARGEST_DETOUR_FEET = PATH_DETOUR_STEPS_FEET[PATH_DETOUR_STEPS_FEET.length - 1];

// The worst conflict of a way, by its samples: { missing (feet short of the limit, 0 when clear), here (his place), other (the other's place) }. The side rule uses it.
function findWorstConflict(entry, via, obstacles) {
  const way = makeWay(entry.from, via, entry.to);
  const seconds = getWaySeconds(entry, via);
  let worst = { missing: 0, here: null, other: null };
  for (let i = 0; i <= PATH_SAMPLES; i++) {
    const here = pointOnWay(way, shareAtSeconds(entry, i, seconds));
    for (const other of obstacles.moving) {
      const place = other.places[i];
      if (place !== null && other.limit - distanceBetween(here, place) > worst.missing) {
        worst = { missing: other.limit - distanceBetween(here, place), here, other: place };
      }
    }
    for (const body of obstacles.standing) {
      if (body.limit - distanceBetween(here, body.point) > worst.missing) {
        worst = { missing: body.limit - distanceBetween(here, body.point), here, other: body.point };
      }
    }
  }
  return worst;
}

// His end is where the conflict is: at the last sample he stands at his end, whatever way he took, so no detour clears it (only a different end does, searchEnd). The others' places at the last sample are where they stand at the action's end.
function isBlockedAtEnd(made, obstacles) {
  for (const other of obstacles.moving) {
    const place = other.places[PATH_SAMPLES];
    if (place !== null && distanceBetween(made.to, place) < other.limit) {
      return true;
    }
  }
  for (const body of obstacles.standing) {
    if (distanceBetween(made.to, body.point) < body.limit) {
      return true;
    }
  }
  return false;
}

// The side rule: bend round the worst conflict, away from the other man, and look again (a few rounds). Returns the via that clears everyone, or undefined (the ring search then
// starts from his own hint as before). He bends to the right of his own way when the other is straight ahead of him or straight behind (within SIDE_RULE_TIE_FEET).
function sideDetour(made, obstacles) {
  const dx = made.to.x - made.from.x;
  const dy = made.to.y - made.from.y;
  const length = Math.sqrt(dx * dx + dy * dy);
  if (length === 0) {
    return undefined;
  }
  const normal = { x: dy / length, y: -dx / length };
  const first = findWorstConflict(made, made.via === undefined ? null : made.via, obstacles);
  if (first.here === null) {
    return undefined;
  }
  const lateral = (first.other.x - first.here.x) * normal.x + (first.other.y - first.here.y) * normal.y;
  const away = Math.abs(lateral) <= SIDE_RULE_TIE_FEET ? 1 : (lateral > 0 ? -1 : 1);
  // One side, growing bends (what is missing plus the margin, then a half more each round, up to the last ring of the ring search); the other side only when that side finds nothing.
  for (const side of [away, -away]) {
    let push = first.missing + SIDE_RULE_MARGIN_FEET;
    for (let round = 0; round < SIDE_RULE_ROUNDS && push <= LARGEST_DETOUR_FEET; round++, push *= SIDE_RULE_GROWTH) {
      const via = { x: first.here.x + normal.x * side * push, y: first.here.y + normal.y * side * push };
      if (isInBounds(via, KEEP_IN_FEET) && getClearance(made, via, obstacles) >= 0) {
        return via;
      }
    }
  }
  return undefined;
}


function searchDetour(made, obstacles) {
    // Candidate detour points on rings round the middle of the path (and round his own detour point): the shortest way that clears everyone, else the one that clears most.
    const mid = { x: (made.from.x + made.to.x) / 2, y: (made.from.y + made.to.y) / 2 };
    const lengthOf = function (via) {
      return distanceBetween(made.from, via) + distanceBetween(via, made.to);
    };
    let best = { via: made.via === undefined ? null : made.via, clearance: getClearance(made, made.via, obstacles), length: Infinity };
    let found = false;
    // Two stages: the cheap search first (rings round his own detour point and the middle, every 30 degrees, up to 7 ft); only when that finds no clear way, the wide one
    // (also round his start and end, every 15 degrees, up to PATH_DETOUR_STEPS_FEET's last step).
    const stages = [
      { centres: made.via === null || made.via === undefined ? [mid] : [made.via, mid], steps: PATH_DETOUR_STEPS_FEET.slice(0, 4), turn: 30 },
      { centres: made.via === null || made.via === undefined ? [mid, made.from, made.to] : [made.via, mid, made.from, made.to], steps: PATH_DETOUR_STEPS_FEET, turn: 15 }
    ];
    for (const stage of stages) {
      if (found) {
        break;
      }
      // Ring by ring outward (the smallest detour that clears everyone wins): all centres at one distance, then stop if any of them cleared.
      for (const step of stage.steps) {
        for (const centre of stage.centres) {
          for (let degrees = 0; degrees < 360; degrees += stage.turn) {
            const candidate = { x: centre.x + Math.cos((degrees * Math.PI) / 180) * step, y: centre.y + Math.sin((degrees * Math.PI) / 180) * step };
            if (!isInBounds(candidate, KEEP_IN_FEET)) {
              continue;
            }
            const clearance = getClearance(made, candidate, obstacles, found ? Infinity : best.clearance);
            const length = lengthOf(candidate);
            if (clearance >= 0 ? (!found || length < best.length) : (!found && clearance > best.clearance)) {
              found = found || clearance >= 0;
              best = { via: candidate, clearance, length };
            }
          }
        }
        if (found) {
          break;
        }
      }
    }
  return best.via;
}

// Where a figure may end instead, when no detour clears his way because his END lies on the path of a figure planned before him (that one comes past after he has arrived and
// stands there): the nearest end, by rings of END_SHIFT_STEPS_FEET every 30 degrees, in bounds and END_APART_FEET from every other end and body, from which his straight way or his
// own hint is clear. Returns { to, via } or null. An exact end (a drive's, an interception's) never moves.
function searchEnd(made, obstacles, planned, pending, bodies) {
  const others = planned.map(function (other) { return other.to; }).concat(pending.map(function (other) { return other.to; }), bodies);
  for (const step of END_SHIFT_STEPS_FEET) {
    for (let degrees = 0; degrees < 360; degrees += 30) {
      const to = { x: made.to.x + Math.cos((degrees * Math.PI) / 180) * step, y: made.to.y + Math.sin((degrees * Math.PI) / 180) * step };
      if (!isInBounds(to, KEEP_IN_FEET) || others.some(function (other) { return distanceBetween(other, to) < END_APART_FEET; })) {
        continue;
      }
      for (const via of [made.via === undefined ? null : made.via, null]) {
        if (getClearance({ ...made, to, via }, via, obstacles, Infinity) >= 0) {
          return { to, via };
        }
      }
    }
  }
  return null;
}

// entries: [{ id, from, to, via }] in order of priority (the first keeps his path unless it runs through a body that stands still); bodies: [{ id, x, y }] who
// do not move; contacts: [[idA, idB]] pairs allowed to touch. Returns the entries with a via where the planner gave one.
// An optional `cache` is a route cache (see the note below). An optional `before` is a list of entries planned already (an earlier plan this one extends); they are kept as they are and have priority.
export function planPaths(entries, bodies, contacts, before, cache) {
  const planned = before === undefined ? [] : before.slice();
  for (let k = 0; k < entries.length; k++) {
    const entry = entries[k];
    const made = { ...entry };
    // A move of a kind that is not planned keeps his straight way (or his hint) and costs no search; the others plan round him.
    if (made.kind !== undefined && !PLANNED_MOVE_KINDS.includes(made.kind)) {
      planned.push(made);
      continue;
    }
    const pending = entries.slice(k + 1);
    const reach = distanceBetween(made.from, made.to) + 12;
    let key = null;
    if (cache !== undefined) {
      key = getEntryKey(made, planned, bodies, contacts, reach, pending);
      if (cache.map.has(key)) {
        cache.hits++;
        made.via = cache.map.get(key).via;
        made.to = cache.map.get(key).to;
        planned.push(made);
        continue;
      }
      cache.misses++;
    }
    const obstacles = getObstacles(made, planned, bodies, contacts, reach, pending);
    if (getClearance(made, made.via, obstacles) < 0) {
      const sided = SIDE_RULE_ROUNDS > 0 ? sideDetour(made, obstacles) : undefined;
      if (sided !== undefined && getClearance(made, sided, obstacles) >= 0) {
        made.via = sided;
      } else if (!isBlockedAtEnd(made, obstacles)) {
        made.via = searchDetour(made, obstacles);
      }
      if (getClearance(made, made.via, obstacles) < 0 && made.exact !== true) {
        const moved = searchEnd(made, obstacles, planned, pending, bodies);
        if (moved !== null) {
          made.to = moved.to;
          made.via = moved.via;
        }
      }
    }
    if (cache !== undefined) {
      if (cache.map.size >= cache.limit) {
        cache.map.clear();
      }
      cache.map.set(key, { via: made.via, to: made.to });
    }
    planned.push(made);
  }
  return planned;
}
