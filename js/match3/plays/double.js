import { roll } from "../core/rolls.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { getRating } from "../core/ratings.js";
import { schemes, defaultSchemeId } from "../../../data/match/schemes.js";
import * as config from "../../../data/match3/doubleConfig.js";
import { distanceBetween, stepToward, keepInBounds } from "../movers/geometry.js";
import { getReachInSeconds } from "../movers/moverSpeed.js";
import { COURT_KEEP_IN_FEET } from "../../../data/match3/courtGeometryConfig.js";
import { MIN_PATH_FEET } from "../../../data/match3/moverConfig.js";
import { getShotOdds, getShotKindAt, SHOT_POINTS } from "./shotOdds.js";
import { getDefendersNow } from "../movers/defendersNow.js";
import { pass } from "./pass.js";
import { askOrDefault } from "../core/decideDoor.js";

// The double team on the post (docs/planned/engine-v3-design.md "Double team", POS-23): one defensive decision from positions. The back-down is the moment: the defender who leaves the least for the
// offence leaves his man and stands beside the post man (as far as his speed takes him in the back-down's time); his man stays where he is, open unless someone rotates. The call is the scheme's
// `postDouble` (never, always, or read: a value test with the noise of the defenders' defensiveIQ). The offence's reaction is not written here: the post man picks again on the floor the double
// leaves (pickPlay.js), where the freed man shows as an open pass and the doubler's reach as a lane and a contest on his own shot (`getContestedOpen`).

function getPostDouble(context) {
  const scheme = schemes[context.defense.scheme === undefined ? defaultSchemeId : context.defense.scheme];
  return scheme.postDouble;
}

// Where the doubler stands: DOUBLE_FEET from the post man, on the side he comes from, turned round the post man until it is clear of the post man's own defender.
function getDoublePoint(context, handlerMover, defenderMover, doublerMover) {
  const base = Math.atan2(doublerMover.y - handlerMover.y, doublerMover.x - handlerMover.x);
  for (let turn = 0; turn < 360 / config.DOUBLE_ANGLE_STEP; turn++) {
    const angle = base + ((turn % 2 === 0 ? 1 : -1) * Math.ceil(turn / 2) * config.DOUBLE_ANGLE_STEP * Math.PI) / 180;
    const point = keepInBounds({ x: handlerMover.x + Math.cos(angle) * config.DOUBLE_FEET, y: handlerMover.y + Math.sin(angle) * config.DOUBLE_FEET }, COURT_KEEP_IN_FEET);
    if (distanceBetween(point, defenderMover) >= MIN_PATH_FEET) {
      return point;
    }
  }
  return keepInBounds({ x: handlerMover.x + config.DOUBLE_FEET, y: handlerMover.y }, COURT_KEEP_IN_FEET);
}

// Where a candidate ends if he goes: his place after the back-down's seconds.
function getDoubleEnd(context, doublerId, handlerId, defenderId, seconds) {
  const floor = context.floor;
  const point = getDoublePoint(context, floor.byId[handlerId], floor.byId[defenderId], floor.byId[doublerId]);
  const reach = getReachInSeconds(context.defense.byId[doublerId], seconds, false, context.ratingContext);
  return stepToward(floor.byId[doublerId], point, reach);
}

// What the offence gets if `doublerId` stands at `end`: the best of the post man's shot, less open, and every pass the floor then offers, on the floor with the doubler there (put back after).
function getDoubledValue(context, handler, defender, kind, open, doublerId, end) {
  const mover = context.floor.byId[doublerId];
  const was = { x: mover.x, y: mover.y };
  mover.x = end.x;
  mover.y = end.y;
  try {
    const near = distanceBetween(end, context.floor.byId[handler.id]) <= config.DOUBLE_ACTIVE_FEET;
    const feet = Math.max(config.DOUBLE_MIN_OPEN_FEET, open - (near ? config.DOUBLE_CONTEST_FEET : 0));
    const shot = getShotOdds(handler, kind, { defenderDistance: feet, defender, defenders: getDefendersNow(context), caught: false }, context.ratingContext) * SHOT_POINTS[kind];
    return Math.max(shot, ...pass.options(context).map(function (option) { return option.value; }));
  } finally {
    mover.x = was.x;
    mover.y = was.y;
  }
}

// The call: { doublerId, end, gain } or null. `without`: what the offence gets if nobody doubles (the post option's value, or the best pass if more). seconds: the back-down's time.
export function getDoubleCall(context, handler, defender, without, seconds) {
  const mode = getPostDouble(context);
  if (mode === "never") {
    return null;
  }
  const floor = context.floor;
  const handlerMover = floor.byId[handler.id];
  const kind = getShotKindAt(handlerMover);
  const open = distanceBetween(floor.byId[defender.id], handlerMover);
  const candidates = floor.movers.filter(function (m) { return m.side === "defense" && m.id !== defender.id; })
    .sort(function (a, b) { return distanceBetween(a, handlerMover) - distanceBetween(b, handlerMover); }).slice(0, config.DOUBLE_CANDIDATES);
  let best = null;
  for (const mover of candidates) {
    const end = getDoubleEnd(context, mover.id, handler.id, defender.id, seconds);
    const gain = without - getDoubledValue(context, handler, defender, kind, open, mover.id, end);
    if (best === null || gain > best.gain) {
      best = { doublerId: mover.id, end, gain };
    }
  }
  if (best === null) {
    return null;
  }
  if (mode === "always") {
    return best;
  }
  // "read": the two who decide, the post man's defender and the doubler, see the gain with noise that shrinks with their defensiveIQ.
  const iq = (getRating(defender, "defensiveIQ", context.ratingContext) + getRating(context.defense.byId[best.doublerId], "defensiveIQ", context.ratingContext)) / 2;
  let sum = 0;
  context.step += 1;
  for (let step = 0; step < 3; step++) {
    sum += roll(context.seed, context.possession, ROLL_NAMES.DOUBLE_READ, best.doublerId, context.step * 3 + step);
  }
  const noise = (sum - 1.5) * 2 * config.DOUBLE_NOISE_POINTS * (1.5 - iq / 100);
  const engineCall = best.gain + noise > config.DOUBLE_MARGIN_POINTS;
  // A controlled doubler decides himself: stay with his man or leave him (the engine's read is the default).
  const answer = askOrDefault(context.door, [{ id: "double:stay", detail: { gain: best.gain } }, { id: "double:go", detail: { gain: best.gain } }],
    { rollName: ROLL_NAMES.DOUBLE_CALL, actorId: best.doublerId, possession: context.possession, step: context.step }, engineCall ? "double:go" : "double:stay");
  return answer === "double:go" ? best : null;
}

// How open the doubled man's shot is: the doubler close enough takes DOUBLE_CONTEST_FEET off (context.doubledBy is set by the post-up).
export function getContestedOpen(context, shooterId, open) {
  if (context.doubledBy === undefined) {
    return open;
  }
  const doubler = context.floor.byId[context.doubledBy];
  const shooter = context.floor.byId[shooterId];
  if (doubler === undefined || distanceBetween(doubler, shooter) > config.DOUBLE_ACTIVE_FEET) {
    return open;
  }
  return Math.max(config.DOUBLE_MIN_OPEN_FEET, open - config.DOUBLE_CONTEST_FEET);
}
