import { rollChance } from "../core/rolls.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { getRating } from "../core/ratings.js";
import { spend, toSeconds, toUnits } from "../core/clock.js";
import { distanceBetween, distanceToSegment, zoneOf } from "../movers/geometry.js";
import { getLaneTiles, getLaneGap, isLaneDefender } from "../movers/laneGap.js";
import { planChoreography, applyChoreography, writeChoreography } from "../movers/choreography.js";
import { snapshotFloor } from "../movers/moverModel.js";
import { addFrame, pushEvent, writePoint } from "../events/eventWriter.js";
import { getPassSkillFactor, getLaneReadFactor } from "./passSkill.js";
import * as defense from "../../../data/match3/defensePressureConfig.js";
import * as timeConfig from "../../../data/match3/timeConfig.js";
import { BAD_PASS_HIT_AT_LINE, LOB_LANE_FACTOR, LOB_STEAL_FACTOR, LOB_EXTRA_FAIL, PICKED_UP_PASS_FAIL, PICKED_UP_HANDLING_SPREAD, PASS_ENTRY_ZONES, PASS_BOUNCE_LANE_FEET, PASS_BOUNCE_MIN_FEET, BALL_FEET_PER_SECOND } from "../../../data/match3/passConfig.js";
import { MIN_RATING, MAX_RATING } from "../../../data/player/playerConfig.js";
import { getPassiveCardOn } from "../plays/cardRating.js";
import { COURT_WIDTH_FEET, COURT_LENGTH_FEET } from "../../../data/match3/courtGeometryConfig.js";

// Rules (rule-inventory): OUT-16, OUT-17, POS-18.
// One pass for the whole engine: the chance the lane is taken, the chance the pass is bad, the
// rolled pass with its events, and where the ball ends when it is lost. The kick-out of a drive and the entry pass of a bring-up both use it.

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

// What a pass from `from` to `to` by `passer` is worth as a chance (PASS-01, LANE-01): the chance it goes bad is what the defence does to it, each
// defender in the lane (not the two who guard the passer and the receiver, unless the receiver's man denies) by how near the line he stands, scaled by the passer's passing rating, plus the lob's extra. A pass is only stolen from a bad one, by the defender in its way (POS-36;
// a defender who reads lanes well, his passingLanes, does more to it). defendersNow: [{ id, x, y, player }].
export function getPassChances(context, passer, from, to, defendersNow, receiverId, asLob) {
  const lob = asLob === true && canLob(context, receiverId, to);
  let failChance = lob ? LOB_EXTRA_FAIL : 0;
  const lane = getLaneTiles(from, to);
  for (const entry of defendersNow) {
    if (!isLaneDefender(context, entry.id, passer.id, receiverId)) {
      continue;
    }
    failChance += defense.LANE_FAIL_PER_DEFENDER * (lob ? LOB_LANE_FACTOR : 1) * clamp(1 - getLaneGap(entry, lane).hexes / defense.LANE_FAIL_WIDTH_HEXES, 0, 1) * getLaneReadFactor(entry.player, context.ratingContext);
  }
  // The passer's rating scales what the pass would fail by before the pick-up penalty (that one is the handler's ball handling, not his passing).
  failChance *= getPassSkillFactor(passer, context.ratingContext);
  if (context.pickedUp === true) {
    const handling = clamp((getRating(passer, "ballHandling", context.ratingContext) - MIN_RATING) / (MAX_RATING - MIN_RATING), 0, 1);
    failChance += PICKED_UP_PASS_FAIL * (PICKED_UP_HANDLING_SPREAD - handling);
  }
  failChance = clamp(failChance, 0, defense.PASS_FAIL_CAP);
  return { failChance, complete: 1 - failChance, lob };
}

// A lob is a pass the passer can choose to a man at the rim who has the lob finisher card. `receiverId` is optional:
// the passes that do not say who catches are never lobs. getPassChances takes `asLob` to say which of the two it prices.
export function canLob(context, receiverId, to) {
  return receiverId !== undefined && zoneOf(to) === "rim" && getPassiveCardOn(context.offense.byId[receiverId], "lobFinisher") > 0;
}

// The defender in the way of a pass: the one nearest the pass line within the lane width. Returns { id, gap (tiles from the line), at (the point of the line nearest him) } or null.
function getDefenderInTheWay(context, pass) {
  let best = null;
  const lane = getLaneTiles(pass.from, pass.to);
  for (const mover of context.floor.movers) {
    if (mover.side !== "defense" || !isLaneDefender(context, mover.id, pass.passerId, pass.receiverId)) {
      continue;
    }
    const { hexes, at } = getLaneGap(mover, lane);
    if (hexes <= defense.LANE_WIDTH_HEXES && (best === null || hexes < best.gap)) {
      best = { id: mover.id, gap: hexes, at };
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

// The ball ends in a man's hands (the defender who took a bad pass) or goes loose near the receiver. Writes the turnover event and its frame.
function resolveLostPass(context, helpers, pass, thiefId, stop) {
  // `stop`: where the ball ends (the defender's point on the line, or the boundary it left the court at).
  const { log } = helpers;
  const floor = context.floor;
  const lost = pushEvent(log, "turnover", pass.passerId, { cause: thiefId === null ? "badPass" : "intercepted", stealerId: thiefId });
  if (thiefId === null) {
    lost.outOfBounds = true;
  }
  if (thiefId !== null) {
    const run = planChoreography(context, [{ id: thiefId, kind: "intercept", to: stop, minSeconds: toSeconds(getPassUnits(pass.from, pass.to)) }]);
    lost.moves = writeChoreography(log, run);
    applyChoreography(floor, run);
    floor.ball.holder = thiefId;
  } else {
    floor.ball.holder = null;
    floor.ball.point = { x: stop.x, y: stop.y };
  }
  lost.frameId = addFrame(log, snapshotFloor(floor, log.attackDir));
}

// What a pass costs on the clock and in the air: the release and the ball's flight over the distance (from and to are points).
export function getPassUnits(from, to) {
  return timeConfig.PASS_RELEASE_UNITS + toUnits(distanceBetween(from, to) / BALL_FEET_PER_SECOND);
}

// The kind of a pass (lob, entry, bounce or chest; see PASS_ENTRY_ZONES in passConfig.js): what the court draws, it changes no roll.
export function getPassKind(context, pass) {
  if (pass.lob === true) { return "lob"; }
  if (PASS_ENTRY_ZONES.includes(zoneOf(pass.to)) && !PASS_ENTRY_ZONES.includes(zoneOf(pass.from))) { return "entry"; }
  const long = distanceBetween(pass.from, pass.to) >= PASS_BOUNCE_MIN_FEET;
  const contested = getDefendersNow(context).some(function (entry) { return entry.id !== pass.receiverId && distanceToSegment(entry, pass.from, pass.to) <= PASS_BOUNCE_LANE_FEET; });
  return long && contested ? "bounce" : "chest";
}

// The pass, rolled: one unit in the air, the pass may be bad. pass: { passerId, receiverId, from, to (points in the attacker's frame), chances }. Writes the pass event (and the
// turnover when it is lost). Returns { completed, intercepted }; the caller moves the receiver and sets the holder when it was completed.
export function resolvePass(context, helpers, pass) {
  const { log, clock } = helpers;
  const units = getPassUnits(pass.from, pass.to);
  spend(clock, units);
  const { chances } = pass;
  pass = { ...pass, lob: chances.lob === true };
  context.step += 1;
  const completed = rollChance(context.seed, context.possession, ROLL_NAMES.PASS_COMPLETE, pass.passerId, chances.complete, context.step);
  const hit = completed ? null : rollBadPassHit(context, pass);
  const thiefId = hit === null ? null : hit.id;
  // Where the ball goes: the receiver (completed), the defender it hit, or on out of the court (a bad pass nobody is in the way of).
  const lostAt = hit !== null ? hit.at : getBoundaryPoint(pass.from, pass.to);
  const legTo = completed ? pass.to : lostAt;
  const event = pushEvent(log, "pass", pass.passerId, { receiverId: pass.receiverId, completed, intercepted: hit !== null, interceptorId: thiefId, passKind: getPassKind(context, pass) });
  if (pass.lob) {
    event.lob = true;
  }
  // The shot after a catch reads the lob finisher card only after a lob (finish.js).
  context.lobReceiverId = completed && pass.lob ? pass.receiverId : null;
  // The frame of the pass is the picture after its seconds: a completed pass has the ball with the receiver, so the court draws the flight in the pass's own segment, not in the next one.
  if (completed) {
    context.floor.ball.holder = pass.receiverId;
    delete context.floor.ball.point;
  }
  event.frameId = addFrame(log, snapshotFloor(context.floor, log.attackDir));
  event.ball = [{ kind: "pass", from: writePoint(log, pass.from), to: writePoint(log, legTo), seconds: toSeconds(units) }];
  if (!completed) {
    resolveLostPass(context, helpers, pass, thiefId, lostAt);
  }
  return { completed, intercepted: hit !== null };
}

// The defenders where they stand now ([{ id, x, y, player }]).
function getDefendersNow(context) {
  return context.floor.movers.filter(function (mover) { return mover.side === "defense"; }).map(function (mover) { return { id: mover.id, x: mover.x, y: mover.y, player: context.defense.byId[mover.id] }; });
}

// A pass that goes bad hits the defender in its way and is stolen: the chance falls with his distance from the line (data/match3/passConfig.js).
// Returns the defender ({ id, gap, at }) or null: nobody in the way, or the roll missed him, and the ball leaves the court.
function rollBadPassHit(context, pass) {
  const way = getDefenderInTheWay(context, pass);
  if (way === null) {
    return null;
  }
  context.step += 1;
  const reads = getLaneReadFactor(context.defense.byId[way.id], context.ratingContext);
  const chance = Math.min(1, BAD_PASS_HIT_AT_LINE * (pass.lob ? LOB_STEAL_FACTOR : 1) * (1 - way.gap / defense.LANE_WIDTH_HEXES) * reads);
  return rollChance(context.seed, context.possession, ROLL_NAMES.PASS_STEAL, way.id, chance, context.step) ? way : null;
}
