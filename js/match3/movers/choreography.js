import { distanceBetween, keepInBounds } from "./geometry.js";
import { HEX_HOOK } from "../../../data/match3/hexConfig.js";
import { planHexMoves } from "../hex/hexMoves.js";
import { writePoint } from "../events/eventWriter.js";
import * as config from "../../../data/match3/moverConfig.js";
import * as raceConfig from "../../../data/match/raceConfig.js";
import { COURT_KEEP_IN_FEET } from "../../../data/match3/courtGeometryConfig.js";

// The mover layer. A play does not place figures or plan paths: it states INTENTIONS, "he goes there, of this kind", in order of priority. This module turns
// them into moves that already are honest, on the hex grid (hex/hexMoves.js): every figure stands on the middle of a hex, one to a hex, and moves from hex to hex at the pace of his own race
// numbers. A play never calls the path finder, never converts feet to seconds and never clamps to the lines.

// The nearest point to the wanted one that is at least MIN_SEPARATION_FEET from every body: the point itself, or the first clear spot on rings round it (every 30 degrees,
// every 0.5 ft out), inside the lines. Two bodies closer than twice the gap leave no spot between them on their line, but one beside it.
export function findClearSpot(point, bodies) {
  const inside = keepInBounds(point, COURT_KEEP_IN_FEET);
  const clear = function (candidate) {
    return bodies.every(function (body) {
      return distanceBetween(candidate, body) >= config.MIN_SEPARATION_FEET - 1e-9;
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

// Plans the moves of one action. intentions: [{ id, kind, to, exact?, minSeconds?, delay? }], the first of the defence after the attack has the highest priority (hex/hexMoves.js: the attackers go
// first). `to` is where he wants to end (he ends on the hex that holds it, or the nearest free one), `delay` the seconds he stands before he starts (a reaction: a help rotation, a screener's
// defender; the reader draws it). Two figures on hexes next to each other touch, and nobody stands on another's hex. others: { ignore: ids whose bodies on the floor are out of
// date (they are not bodies), bodies: [{ x, y }] extra bodies, settle: true to let the floor's own settle read the wishes first }. `base` is an earlier plan of the same action the new moves join: its
// moves are planned again together with the new ones (the earlier first).
// Returns { moves: [{ id, kind, from, via, to, delay, seconds, intention }], seconds, ways }.
export function planChoreography(context, wanted, others, base) {
  const intentions = context.settle === undefined || !(others && others.settle === true) ? wanted : context.settle(wanted, (others && others.ignore) || []);
  const earlier = base === undefined ? [] : base.moves.map(function (move) { return move.intention; });
  const plan = planHexMoves(context, earlier.concat(intentions), others);
  if (HEX_HOOK.watch !== null) { HEX_HOOK.watch(context, wanted, plan); }
  return plan;
}

// The seconds a move may end short of the action's end and still count as running at its end.
const RUNNING_AT_END_SECONDS = 0.05;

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
    const last = move.via.length === 0 ? move.from : move.via[move.via.length - 1];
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
    if (move.via.length > 0) {
      line.via = move.via.map(function (point) { return writePoint(log, point); });
    }
    return line;
  });
}
