import { getRunStart } from "../movers/moverModel.js";
import { keepInBounds } from "../movers/geometry.js";
import { COURT_KEEP_IN_FEET } from "../../../data/match3/courtGeometryConfig.js";
import { getSecondsToRun } from "../movers/moverSpeed.js";
import { pointToHex, hexToPoint, getHexDistance } from "./hexGrid.js";
import { planHexPaths } from "./hexPaths.js";
import { getStepTicks, getTurnTicks, HEX_TICK_SECONDS } from "./hexSpeed.js";
import { HEX_WIDTH_FEET, DEFENDER_READ_SECONDS } from "../../../data/match3/hexConfig.js";

// Moves on the hex layer. The same job as `planChoreography` for a plain call (no earlier plan to extend): the wanted
// moves of some figures in, the moves out, but each figure's way is a way of hexes (hexPaths.js) and his end is the middle of his last hex.
//   planHexMoves(context, intentions, others) -> { moves, seconds, ways }
//   intentions: [{ id, kind, to, first, exact, minSeconds, delay, follow }] (`first`: a court point he goes to first, a waypoint: which side of a body he runs round) as for planChoreography (`follow: { manId, manTo, aim(point) }`: he aims again at the court point aim(where the man `manId`
//   stands) every DEFENDER_READ_SECONDS; `to` is his first aim and `manTo` where the man is going, to size his schedule); others: { ignore: ids not counted as standing, bodies: [{ x, y }] extra standing bodies }.
//   moves: [{ id, kind, from, via, to, delay, seconds, intention }] (via: the bends of the way, in order; an empty list for a straight run); ways: { id: [hex per tick] }.
// Attackers are planned first (they have the right of way to a free hex), then the others, each in the order given.

// Hexes a man may take more than the hexes between his start and his end, as room in the schedule for a way round.
const SCHEDULE_SPARE_STEPS = 6;
// The ticks an action lasts more than the longest run in it, so a man held up a little still gets to his end.
const ACTION_SPARE_TICKS = 12;

// How far a hex lies outside the court's keep-in area (0: on it).
function getOutFeet(hex) {
  const point = hexToPoint(hex);
  const kept = keepInBounds(point, COURT_KEEP_IN_FEET);
  return Math.hypot(kept.x - point.x, kept.y - point.y);
}

// The hexes open to a man: those on the court, and, for a man who stands outside it (the inbounder behind the baseline, a man in the way out), those no further out than he is, so he can come in.
function makeIsOpen(context, intentions) {
  const out = {};
  for (const intention of intentions) {
    const mover = context.floor.byId[intention.id];
    out[intention.id] = getOutFeet(pointToHex({ x: mover.x, y: mover.y }));
  }
  return function (hex, id) { return getOutFeet(hex) <= Math.max(1e-9, out[id] || 0); };
}

function getPlayer(context, id) {
  return context.offense.byId[id] || context.defense.byId[id];
}

// The bends of a way: the points where it leaves the straight line between its ends by more than a hex (each part of the way is treated the same), in order; none for a straight run.
function getBends(way, from = 0, to = way.length - 1) {
  const a = hexToPoint(way[from]);
  const b = hexToPoint(way[to]);
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  let bend = -1;
  let most = HEX_WIDTH_FEET;
  for (let i = from + 1; i < to; i++) {
    const p = hexToPoint(way[i]);
    const off = length < 1e-9 ? Math.hypot(p.x - a.x, p.y - a.y) : Math.abs((b.x - a.x) * (a.y - p.y) - (a.x - p.x) * (b.y - a.y)) / length;
    if (off > most) { most = off; bend = i; }
  }
  return bend < 0 ? [] : getBends(way, from, bend).concat([hexToPoint(way[bend])], getBends(way, bend, to));
}

// The re-aiming of a follower for the path finder: every DEFENDER_READ_SECONDS his goal is the hex of `aim` (a function of the court point where his man stands then).
function makeFollow(follow) {
  if (follow === undefined) { return undefined; }
  return { manId: follow.manId, every: Math.max(1, Math.round(DEFENDER_READ_SECONDS / HEX_TICK_SECONDS)), retarget: function (hex) { return pointToHex(keepInBounds(follow.aim(hexToPoint(hex)), COURT_KEEP_IN_FEET)); } };
}

// One wanted move as a request for the path finder: his start and end hex, his schedule from his race numbers, his reaction (the delay), and the ticks the action lasts.
function makeRequest(context, intention, ticks) {
  const mover = context.floor.byId[intention.id];
  const player = getPlayer(context, intention.id);
  const from = pointToHex({ x: mover.x, y: mover.y });
  const to = pointToHex(keepInBounds(intention.to, COURT_KEEP_IN_FEET));
  const headStart = getRunStart(mover, intention.to);
  // A defender who follows his man runs as far as the man does besides (his way is longer than the straight run to where the man was).
  const manRun = intention.follow === undefined ? 0 : getHexDistance(pointToHex(context.floor.byId[intention.follow.manId]), pointToHex(keepInBounds(intention.follow.manTo, COURT_KEEP_IN_FEET)));
  const first = intention.first === undefined ? undefined : pointToHex(keepInBounds(intention.first, COURT_KEEP_IN_FEET));
  const count = (first === undefined ? getHexDistance(from, to) : getHexDistance(from, first) + getHexDistance(first, to)) + SCHEDULE_SPARE_STEPS + manRun;
  return { id: intention.id, from, to, first, stepTicks: getStepTicks(player, context.ratingContext, count, false, headStart, context.floor.ball.holder === intention.id), ticks, delay: Math.ceil((intention.delay || 0) / HEX_TICK_SECONDS - 1e-9), facing: mover.heading, turnTicks: getTurnTicks(player, context.ratingContext), follow: makeFollow(intention.follow) };
}

// How many ticks the action lasts: the longest of the runs (the delay, and the seconds of the run or the wanted minimum) and some spare.
function getActionTicks(context, intentions) {
  let seconds = 0;
  for (const intention of intentions) {
    const mover = context.floor.byId[intention.id];
    const feet = Math.hypot(intention.to.x - mover.x, intention.to.y - mover.y) + (intention.first === undefined ? 0 : Math.hypot(intention.first.x - mover.x, intention.first.y - mover.y) + Math.hypot(intention.to.x - intention.first.x, intention.to.y - intention.first.y) - Math.hypot(intention.to.x - mover.x, intention.to.y - mover.y));
    const headStart = getRunStart(mover, intention.to);
    const run = getSecondsToRun(getPlayer(context, intention.id), feet + SCHEDULE_SPARE_STEPS * HEX_WIDTH_FEET, false, context.ratingContext, headStart, context.floor.ball.holder === intention.id);
    seconds = Math.max(seconds, (intention.delay || 0) + Math.max(intention.minSeconds || 0, run));
  }
  return Math.ceil(seconds / HEX_TICK_SECONDS) + ACTION_SPARE_TICKS;
}

// The bodies that stand still all action: every figure on the floor not in the action (or ignored), and the extra bodies.
function getBlockers(context, ids, others) {
  const ignore = (others && others.ignore) || [];
  const standing = context.floor.movers.filter(function (mover) { return !ids.includes(mover.id) && !ignore.includes(mover.id); });
  return standing.concat((others && others.bodies) || []).map(function (body) { return { hex: pointToHex({ x: body.x, y: body.y }) }; });
}

export function planHexMoves(context, intentions, others) {
  const ids = intentions.map(function (intention) { return intention.id; });
  const attackers = intentions.filter(function (intention) { return context.offense.byId[intention.id] !== undefined; });
  const ordered = attackers.concat(intentions.filter(function (intention) { return !attackers.includes(intention); }));
  const ticks = getActionTicks(context, intentions);
  const ways = planHexPaths(ordered.map(function (intention) { return makeRequest(context, intention, ticks); }), getBlockers(context, ids, others), makeIsOpen(context, intentions));
  const moves = intentions.map(function (intention) {
    const mover = context.floor.byId[intention.id];
    const way = ways[intention.id];
    // The way counts the reaction (the delay) as ticks he stood, so his run is the way less the delay (the move carries the delay itself).
    const run = Math.max(0, (way.length - 1) * HEX_TICK_SECONDS - (intention.delay || 0));
    return { id: intention.id, kind: intention.kind, from: { x: mover.x, y: mover.y }, via: getBends(way), to: way.length > 1 ? hexToPoint(way[way.length - 1]) : { x: mover.x, y: mover.y }, delay: intention.delay || 0, seconds: Math.max(intention.minSeconds || 0, run), intention };
  });
  return { moves, seconds: moves.reduce(function (most, move) { return Math.max(most, move.delay + move.seconds); }, 0), ways };
}
