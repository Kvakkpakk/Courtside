import { rollChance } from "../core/rolls.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { getRating } from "../core/ratings.js";
import { spend } from "../core/clock.js";
import { distanceBetween, distanceToSegment, nearestOnSegment, zoneOf } from "../movers/geometry.js";
import { planChoreography, applyChoreography, writeChoreography } from "../movers/choreography.js";
import { snapshotFloor } from "../movers/moverModel.js";
import { addFrame, pushEvent, writePoint } from "../events/eventWriter.js";
import * as config from "../../../data/match3/driveAndKickConfig.js";
import * as defense from "../../../data/match3/defensePressureConfig.js";
import * as timeConfig from "../../../data/match3/timeConfig.js";
import { OFF_BALL_NEIGHBOURS } from "../../../data/match/offBallConfig.js";
import { BAD_PASS_HIT_AT_LINE, LOB_LANE_FACTOR, LOB_STEAL_FACTOR, LOB_EXTRA_FAIL, PICKED_UP_PASS_FAIL, PICKED_UP_HANDLING_SPREAD } from "../../../data/match3/passConfig.js";
import { MIN_RATING, MAX_RATING } from "../../../data/player/playerConfig.js";
import { getPassiveCardOn } from "../plays/cardRating.js";
import { COURT_WIDTH_FEET, COURT_LENGTH_FEET } from "../../../data/match3/courtGeometryConfig.js";
import { runLaneGamble } from "./gamble.js";

// Rules (rule-inventory): OUT-16, OUT-17, POS-18.
// One pass for the whole engine (26 Dec; the old code had it in three places, rule-inventory.md finding 3): the chance the lane is taken, the chance the pass is bad, the
// rolled pass with its events, and where the ball ends when it is lost. The kick-out of a drive and the entry pass of a bring-up both use it.

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

// What a pass from `from` to `to` by `passer` is worth as a chance (PASS-01, LANE-01): the chance it goes bad is the passer's own (his passing rating) plus what the defence does to it, each
// defender in the lane by how near the line he stands, a long pass by its length, the man on the passer by how close he is. A pass is only stolen by a gamble (drive/gamble.js) or
// from a share of the bad ones (POS-36). defendersNow: [{ id, x, y, player }].
export function getPassChances(context, passer, from, to, defendersNow, receiverId, asLob) {
  const lob = asLob === true && canLob(context, receiverId, to);
  let failChance = config.PASS_BASE_FAIL - (getRating(passer, "passing", context.ratingContext) - 55) * config.PASS_FAIL_PER_RATING + (lob ? LOB_EXTRA_FAIL : 0);
  let nearest = Infinity;
  for (const entry of defendersNow) {
    failChance += defense.LANE_FAIL_PER_DEFENDER * (lob ? LOB_LANE_FACTOR : 1) * clamp(1 - distanceToSegment(entry, from, to) / defense.LANE_FAIL_WIDTH_FEET, 0, 1);
    nearest = Math.min(nearest, distanceBetween(entry, from));
  }
  failChance += defense.BALL_PRESSURE_FAIL * clamp(1 - nearest / defense.BALL_PRESSURE_FEET, 0, 1);
  failChance += Math.max(0, distanceBetween(from, to) - defense.DISTANCE_FREE_FEET) * defense.DISTANCE_FAIL_PER_FOOT;
  if (context.pickedUp === true) {
    const handling = clamp((getRating(passer, "ballHandling", context.ratingContext) - MIN_RATING) / (MAX_RATING - MIN_RATING), 0, 1);
    failChance += PICKED_UP_PASS_FAIL * (PICKED_UP_HANDLING_SPREAD - handling);
  }
  failChance = clamp(failChance, 0, defense.PASS_FAIL_CAP);
  return { failChance, complete: 1 - failChance, lob };
}

// A lob is a pass the passer can choose to a man at the rim who has the lob finisher card (27 Dec, Ola: the passer has the option of a lob or a regular pass). `receiverId` is optional:
// the passes that do not say who catches are never lobs. getPassChances takes `asLob` to say which of the two it prices.
export function canLob(context, receiverId, to) {
  return receiverId !== undefined && zoneOf(to) === "rim" && getPassiveCardOn(context.offense.byId[receiverId], "lobFinisher") > 0;
}

// The defender in the way of a pass: the one nearest the pass line within the lane width. Returns { id, gap (feet from the line), at (the point of the line nearest him) } or null.
function getDefenderInTheWay(context, pass) {
  let best = null;
  for (const mover of context.floor.movers) {
    if (mover.side !== "defense") {
      continue;
    }
    const gap = distanceToSegment(mover, pass.from, pass.to);
    if (gap <= defense.LANE_WIDTH_FEET && (best === null || gap < best.gap)) {
      best = { id: mover.id, gap, at: nearestOnSegment(mover, pass.from, pass.to) };
    }
  }
  return best;
}

// Where a pass that nobody is in the way of leaves the court: the pass line run on past the receiver to the first boundary (the sidelines, the baseline).
export function getBoundaryPoint(from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  if (length === 0) {
    return { x: to.x, y: to.y };
  }
  const half = COURT_WIDTH_FEET / 2;
  let t = Infinity;
  if (dx > 0) { t = Math.min(t, (half - from.x) / dx); }
  if (dx < 0) { t = Math.min(t, (-half - from.x) / dx); }
  if (dy > 0) { t = Math.min(t, (COURT_LENGTH_FEET - from.y) / dy); }
  if (dy < 0) { t = Math.min(t, (0 - from.y) / dy); }
  t = Math.max(t, 1);
  return { x: from.x + dx * t, y: from.y + dy * t };
}

// The ball ends in a man's hands (the gambler at the point of the lane he reached, or the defender who took a bad pass) or goes loose near the receiver. Writes the turnover event and its frame.
function resolveLostPass(context, helpers, pass, thiefId, stop) {
  // `stop`: where the ball ends (the gambler's point on the lane, the defender's point on the line, or the boundary it left the court at).
  const { log } = helpers;
  const floor = context.floor;
  const lost = pushEvent(log, "turnover", pass.passerId, { cause: thiefId === null ? "badPass" : "intercepted", stealerId: thiefId });
  if (thiefId === null) {
    lost.outOfBounds = true;
  }
  if (thiefId !== null) {
    const run = planChoreography(context, [{ id: thiefId, kind: "intercept", to: stop, minSeconds: getPassUnits(pass.from, pass.to) }], []);
    lost.moves = writeChoreography(log, run);
    applyChoreography(floor, run);
    floor.ball.holder = thiefId;
  } else {
    floor.ball.holder = null;
    floor.ball.point = { x: stop.x, y: stop.y };
  }
  lost.frameId = addFrame(log, snapshotFloor(floor, log.attackDir));
}

// What a pass costs on the clock and in the air: SHORT_PASS_UNITS inside a zone or to a neighbouring zone, PASS_UNITS otherwise (from and to are points).
export function getPassUnits(from, to) {
  const fromZone = zoneOf(from);
  const toZone = zoneOf(to);
  return fromZone === toZone || OFF_BALL_NEIGHBOURS[fromZone].includes(toZone) ? timeConfig.SHORT_PASS_UNITS : timeConfig.PASS_UNITS;
}

// The pass, rolled: one unit in the air; a defender may gamble on the lane as it is thrown, the pass may be bad. pass: { passerId, receiverId, from, to (points in the attacker's frame),
// chances }. Writes the pass event (and the turnover when it is lost). Returns { completed, intercepted, end } (`end` set when a foul on a gamble stopped the play before the pass: the
// caller returns it as the end of the possession); the caller moves the receiver and sets the holder when it was completed. After a gamble that missed the chances are read again from
// the floor, because he is out of place.
export function resolvePass(context, helpers, pass) {
  const { log, clock } = helpers;
  const units = getPassUnits(pass.from, pass.to);
  spend(clock, units);
  const gamble = runLaneGamble(context, helpers, { ...pass, units });
  if (gamble !== null && gamble.end !== undefined) {
    return { completed: false, intercepted: false, end: gamble };
  }
  const passer = context.offense.byId[pass.passerId];
  const chances = gamble === null ? pass.chances : getPassChances(context, passer, pass.from, pass.to, getDefendersNow(context), pass.receiverId, pass.chances.lob === true);
  pass = { ...pass, lob: chances.lob === true };
  const stolen = gamble !== null && gamble.stole === true;
  context.step += 1;
  const completed = !stolen && rollChance(context.seed, context.possession, ROLL_NAMES.PASS_COMPLETE, pass.passerId, chances.complete, context.step);
  const hit = stolen || completed ? null : rollBadPassHit(context, pass);
  const thiefId = stolen ? gamble.by : hit === null ? null : hit.id;
  // Where the ball goes: the receiver (completed), the gambler's point on the lane, the defender it hit, or on out of the court (a bad pass nobody is in the way of).
  const lostAt = stolen ? gamble.stop : hit !== null ? hit.at : getBoundaryPoint(pass.from, pass.to);
  const legTo = completed ? pass.to : stolen ? pass.to : lostAt;
  const event = pushEvent(log, "pass", pass.passerId, { receiverId: pass.receiverId, completed, intercepted: stolen, interceptorId: stolen ? gamble.by : null });
  if (pass.lob) {
    event.lob = true;
  }
  // The shot after a catch reads the lob finisher card only after a lob (finish.js).
  context.lobReceiverId = completed && pass.lob ? pass.receiverId : null;
  // The frame of the pass is the picture after its seconds: a completed pass has the ball with the receiver, so the court draws the flight in the pass's own segment, not in the next one (27 Dec, Ola: in the clips the inbound pass flew during the bring-up and the inbounder ran past it).
  if (completed) {
    context.floor.ball.holder = pass.receiverId;
    delete context.floor.ball.point;
  }
  event.frameId = addFrame(log, snapshotFloor(context.floor, log.attackDir));
  event.ball = [{ kind: "pass", from: writePoint(log, pass.from), to: writePoint(log, legTo), seconds: units }];
  if (stolen || !completed) {
    resolveLostPass(context, helpers, pass, thiefId, lostAt);
  }
  return { completed, intercepted: stolen };
}

// The defenders where they stand now ([{ id, x, y, player }]).
function getDefendersNow(context) {
  return context.floor.movers.filter(function (mover) { return mover.side === "defense"; }).map(function (mover) { return { id: mover.id, x: mover.x, y: mover.y, player: context.defense.byId[mover.id] }; });
}

// A pass that goes bad hits the defender in its way and is stolen (Ola, 26 Dec; POS-36 changed): the chance falls with his distance from the line (data/match3/passConfig.js).
// Returns the defender ({ id, gap, at }) or null: nobody in the way, or the roll missed him, and the ball leaves the court.
function rollBadPassHit(context, pass) {
  const way = getDefenderInTheWay(context, pass);
  if (way === null) {
    return null;
  }
  context.step += 1;
  const chance = BAD_PASS_HIT_AT_LINE * (pass.lob ? LOB_STEAL_FACTOR : 1) * (1 - way.gap / defense.LANE_WIDTH_FEET);
  return rollChance(context.seed, context.possession, ROLL_NAMES.PASS_STEAL, way.id, chance, context.step) ? way : null;
}
