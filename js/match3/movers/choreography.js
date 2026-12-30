import { distanceBetween, keepInBounds } from "./geometry.js";
import { planPaths } from "./pathPlanner.js";
import { getSecondsToRun } from "./moverSpeed.js";
import { getSpeedKey } from "./routeCache.js";
import { getProfile } from "../core/playerProfile.js";
import { writePoint } from "../events/eventWriter.js";
import * as config from "../../../data/match3/moverConfig.js";
import * as raceConfig from "../../../data/match/raceConfig.js";
import { COURT_KEEP_IN_FEET } from "../../../data/match3/courtGeometryConfig.js";

// The mover layer of slice 2 (26 Dec, Ola: archive slice 1, redo with the adjustments in docs/planned/slice2-plan.md, adjustment 1). A play does not place figures or
// plan paths: it states INTENTIONS, "he goes there, of this kind", in order of priority. This module turns them into moves that already are honest:
//  - every end and detour point lies inside the lines (COURT_KEEP_IN_FEET),
//  - every end is clear of the bodies that stand still and of the ends of the intentions before it (MIN_SEPARATION_FEET), unless the end is exact,
//  - the paths take space (pathPlanner.js), pairs named in `contacts` may touch,
//  - the seconds of a move are at least what the player's own speed needs for his real way (round the detour), and at least the intention's own minSeconds.
// A play never calls the path planner, never converts feet to seconds and never clamps to the lines.

// The nearest point to the wanted one that is at least MIN_SEPARATION_FEET from every body: the point itself, or the first clear spot on rings round it (every 30 degrees,
// every 0.5 ft out), inside the lines. Two bodies closer than twice the gap leave no spot between them on their line, but one beside it. A body may carry its own `apart`: the pair
// who may touch (a screener and the man he screens) are only kept CONTACT_PATH_FEET apart.
export function findClearSpot(point, bodies) {
  const inside = keepInBounds(point, COURT_KEEP_IN_FEET);
  const clear = function (candidate) {
    return bodies.every(function (body) {
      return distanceBetween(candidate, body) >= (body.apart === undefined ? config.MIN_SEPARATION_FEET : body.apart) - 1e-9;
    });
  };
  if (clear(inside)) {
    return inside;
  }
  for (let radius = 0.5; radius <= 6; radius += 0.5) {
    let best = null;
    for (let degrees = 0; degrees < 360; degrees += 30) {
      const raw = { x: inside.x + Math.cos((degrees * Math.PI) / 180) * radius, y: inside.y + Math.sin((degrees * Math.PI) / 180) * radius };
      const candidate = keepInBounds(raw, COURT_KEEP_IN_FEET);
      if (clear(candidate) && (best === null || degrees < best.degrees)) {
        best = { candidate, degrees };
      }
    }
    if (best !== null) {
      return best.candidate;
    }
  }
  return inside;
}

// A point moved out of the bodies of everyone who stands still (all but the ids named), and out of the extra points.
export function clearOfOthers(point, floor, skipIds, extraBodies) {
  const bodies = floor.movers.filter(function (mover) {
    return !skipIds.includes(mover.id);
  }).concat(extraBodies || []);
  return findClearSpot(point, bodies);
}

// Where one figure ends when he wants `wanted`: inside the lines and out of the bodies of everyone on the floor but himself and the ids to ignore, and of the extra bodies. This is
// the end planChoreography gives a figure who is not exact, without the way to it, so a value that needs only where he ends (a closeout) reads the same end that is drawn.
export function getClearEnd(context, id, wanted, ignore, extraBodies) {
  return clearOfOthers(keepInBounds(wanted, COURT_KEEP_IN_FEET), context.floor, [id].concat(ignore), extraBodies);
}

function getWayFeet(from, via, to) {
  return via === null ? distanceBetween(from, to) : distanceBetween(from, via) + distanceBetween(via, to);
}

// Plans the moves of one action. intentions: [{ id, kind, to, via?, exact?, minSeconds?, delay? }], the first has the highest priority. `to` is where he wants to end (moved
// to the nearest clear spot unless exact), `via` an optional point he wants to pass (a hint: the planner keeps it unless it hits a body), `delay` the seconds he stands
// before he starts (a reaction: a help rotation, a screener's defender; the reader draws it). contacts: [[idA, idB]] pairs that may touch (their ends too); [idA, idB, "brush"] pairs whose paths may pass close but whose ends stay clear. others: { ignore: ids whose place
// on the floor is out of date (they are not bodies), bodies: [{ id, x, y }] extra bodies, the places those figures are going to }. `base` is an earlier plan of the same
// action to extend: its moves are kept (a figure later in the priority never changes an earlier one's path, so the cost of a variant is the cost of the added figures).
// Returns { moves: [{ id, kind, from, via, to, delay, seconds }], seconds (the action: the latest end of any move) } and what an extension needs. Reads the floor; changes nothing.
// The share of the acceleration a mover already has at the start of this plan: `headStart` on the mover, set by the flow for the plan it is about to make (flow/transition.js, moverModel.getRunStart).
const RUNNING_AT_END_SECONDS = 0.05;
// How many times a plan is made again when the detours made the action longer than the total it was planned for.
const PLAN_PASSES = 3;

function getHeadStart(context, id, point) {
  const mover = context.floor.byId[id];
  return mover === undefined || mover.headStart === undefined ? 0 : mover.headStart;
}

export function planChoreography(context, wanted, contacts, others, base) {
  const floor = context.floor;
  const intentions = context.settle === undefined || !(others && others.settle === true) ? wanted : context.settle(wanted, (others && others.ignore) || []);
  const touching = contacts || [];
  const before = base === undefined ? [] : base.planned;
  const ids = before.map(function (entry) { return entry.id; }).concat(intentions.map(function (intention) { return intention.id; }));
  const ignore = (others && others.ignore) || [];
  const extra = (others && others.bodies) || [];
  const ends = base === undefined ? extra.slice() : base.ends.slice();
  const entries = [];
  for (const intention of intentions) {
    const mover = floor.byId[intention.id];
    const partners = touching.filter(function (pair) { return pair.length === 2 && pair.includes(intention.id); }).map(function (pair) { return pair[0] === intention.id ? pair[1] : pair[0]; });
    const wanted = keepInBounds(intention.to, COURT_KEEP_IN_FEET);
    const to = intention.exact === true ? wanted : clearOfOthers(wanted, floor, ids.concat(ignore), ends.map(function (end) { return partners.includes(end.id) ? { ...end, apart: config.CONTACT_PATH_FEET } : end; }));
    const via = intention.via === undefined || intention.via === null ? null : keepInBounds(intention.via, COURT_KEEP_IN_FEET);
    entries.push({ id: intention.id, kind: intention.kind, from: { x: mover.x, y: mover.y }, to, via, exact: intention.exact === true });
    ends.push({ id: intention.id, x: to.x, y: to.y });
  }
  // The timing the planner samples by: each figure's delay and the seconds he needs, and the action's total.
  const timed = entries.map(function (entry, index) {
    const player = context.offense.byId[entry.id] || context.defense.byId[entry.id];
    const seconds = Math.max(intentions[index].minSeconds || 0, getSecondsToRun(player, getWayFeet(entry.from, entry.via, entry.to), false, context.ratingContext, getHeadStart(context, entry.id, entry.via === null || entry.via === undefined ? entry.to : entry.via)));
    return { delay: intentions[index].delay || 0, seconds };
  });
  const standing = floor.movers.filter(function (mover) { return !ids.includes(mover.id) && !ignore.includes(mover.id); }).map(function (mover) { return { id: mover.id, x: mover.x, y: mover.y }; }).concat(base === undefined ? extra : []);
  let total = Math.max(before.reduce(function (most, e) { return Math.max(most, e.timing.delay + e.timing.seconds); }, 0), ...timed.map(function (t) { return t.delay + t.seconds; }));
  // The planner samples the figures at PATH_SAMPLES places in the action's total seconds. A detour or a moved end makes a way longer, so the action may last longer than the total it
  // was planned for, and the end of it would never be sampled: the plan is made again for the longer total (at most PLAN_PASSES times; the route cache holds the repeats).
  for (let pass = 0; ; pass++) {
    const at = total;
    entries.forEach(function (entry, index) {
      const player = context.offense.byId[entry.id] || context.defense.byId[entry.id];
      const minSeconds = intentions[index].minSeconds || 0;
      const secondsFor = function (via, end) { const to = end === undefined ? entry.to : end; return Math.max(minSeconds, getSecondsToRun(player, getWayFeet(entry.from, via === undefined ? null : via, to), false, context.ratingContext, getHeadStart(context, entry.id, via === undefined || via === null ? to : via))); };
      entry.timing = { ...timed[index], total: at, secondsFor, key: getSpeedKey(minSeconds, getProfile(player, context.ratingContext).speed) };
    });
    const prior = before.map(function (entry) { return { ...entry, timing: { ...entry.timing, total: at } }; });
    const planned = planPaths(entries, standing, touching, prior, context.routeCache);
    const moves = planned.map(function (entry, index) {
      const via = entry.via === undefined || entry.via === null ? null : keepInBounds(entry.via, COURT_KEEP_IN_FEET);
      const intention = index < before.length ? base.moves[index].intention : intentions[index - before.length];
      const player = context.offense.byId[entry.id] || context.defense.byId[entry.id];
      const run = getSecondsToRun(player, getWayFeet(entry.from, via, entry.to), false, context.ratingContext, getHeadStart(context, entry.id, via === null ? entry.to : via));
      return { id: entry.id, kind: intention.kind, from: entry.from, via, to: entry.to, delay: intention.delay || 0, seconds: Math.max(intention.minSeconds || 0, run), intention };
    });
    const seconds = moves.reduce(function (most, move) { return Math.max(most, move.delay + move.seconds); }, 0);
    if (seconds <= at + 1e-9 || pass + 1 >= PLAN_PASSES) {
      // The planner may have moved an end (pathPlanner.js, searchEnd): the list of ends the next plan reads follows.
      for (const entry of planned.slice(before.length)) {
        const end = ends.find(function (known) { return known.id === entry.id; });
        end.x = entry.to.x;
        end.y = entry.to.y;
      }
      return { moves, planned, ends, seconds };
    }
    total = seconds;
  }
}

// Puts the movers where the plan ends (heading toward their last leg).
// `continuing`: the plan follows the one before it with no time between (the grab right after the flight), so the figures it does not move keep the speed they have.
export function applyChoreography(floor, plan, continuing = false) {
  const before = {};
  for (const mover of floor.movers) {
    before[mover.id] = mover.speedShare || 0;
    if (!continuing) {
      mover.speedShare = 0;
    }
  }
  for (const move of plan.moves) {
    const mover = floor.byId[move.id];
    const last = move.via === null ? move.from : move.via;
    mover.heading = (Math.atan2(move.to.y - last.y, move.to.x - last.x) * 180) / Math.PI;
    mover.x = move.to.x;
    mover.y = move.to.y;
    // He is still running when the action ends if his move lasts to the end of the plan: he has covered `seconds` of the acceleration curve (the mean curve; the player's own comes in the race).
    mover.speedShare = move.seconds > 0 && move.delay + move.seconds >= plan.seconds - RUNNING_AT_END_SECONDS ? Math.min(1, (move.seconds + before[move.id] * raceConfig.RACE_ACCEL_SECONDS) / raceConfig.RACE_ACCEL_SECONDS) : 0;
  }
}

// The move lines for the event log (court frame, rounded), in the order of the plan.
export function writeChoreography(log, plan) {
  return plan.moves.map(function (move) {
    const line = { playerId: move.id, kind: move.kind, from: writePoint(log, move.from), to: writePoint(log, move.to), seconds: move.seconds };
    if (move.delay > 0) {
      line.delay = Math.round(move.delay * 100) / 100;
    }
    if (move.via !== null) {
      line.via = [writePoint(log, move.via)];
    }
    return line;
  });
}
