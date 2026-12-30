import { roll, rollChance } from "../core/rolls.js";
import { getDefenseEffect } from "../core/defenseCards.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { getRating } from "../core/ratings.js";
import { spend } from "../core/clock.js";
import { chooseOption } from "../core/decide.js";
import { distanceBetween, distanceToSegment, nearestOnSegment } from "../movers/geometry.js";
import { planChoreography, applyChoreography, writeChoreography } from "../movers/choreography.js";
import { snapshotFloor } from "../movers/moverModel.js";
import { addFrame, pushEvent } from "../events/eventWriter.js";
import { getStatValue } from "../../generation/size.js";
import { LOB_STEAL_FACTOR } from "../../../data/match3/passConfig.js";
import { rollSpotFoul, settleDefensiveFoul } from "../fouls/playFouls.js";
import * as config from "../../../data/match3/defensePressureConfig.js";
import * as timeConfig from "../../../data/match3/timeConfig.js";

// Rules (rule-inventory): GMB-02, POS-37.
// The steal gambles (docs/planned/flow-plan.md "Gambles and the fouls they cause"; GMB-01 to GMB-03; decided 26 Dec, "gamble only"): a defender can go for the ball instead of
// holding his man, on the handler (before a drive step) or in a passing lane (as a pass is thrown). He decides with the one decision rule on his defensiveIQ. A steal is a
// turnover with him as the stealer; a miss really moves him out of place (the floor is read by everything after) and may be a foul (reach-in on the ball, hold in a lane).

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

// His rating for the gamble: the skill (hands on the ball, passingLanes in a lane) with its share of wingspan.
function getGambleRating(player, cause, rc) {
  const lane = cause === "lane";
  const share = lane ? config.WINGSPAN_SHARE_LANE : config.WINGSPAN_SHARE_BALL;
  const skill = getRating(player, lane ? "passingLanes" : "hands", rc);
  const span = getStatValue(player, "wingspan");
  const rating = span === undefined ? skill : skill * (1 - share) + span * share;
  return rating * (1 + getDefenseEffect(player, "ballHawk", "stealMultiplier"));
}

// The chance the gamble takes the ball: the top chance for an average defender at no distance, fading to nothing at CLOSE_FEET, scaled by his rating.
export function getStealChance(player, cause, gapFeet, rc) {
  const close = clamp(1 - gapFeet / config.CLOSE_FEET, 0, 1);
  return Math.min(config.STEAL_CHANCE_CAP, config.MAX_STEAL_CHANCE * close * getGambleRating(player, cause, rc) / config.RATING_REFERENCE);
}

// How far a miss leaves him out of place: the base feet times a factor that is high for a slow recoverer (lateralQuickness 0) and low for a quick one (100).
export function getOutFeet(player, rc) {
  const quick = getRating(player, "lateralQuickness", rc) / 100;
  return config.BASE_OUT_FEET * (config.OUT_FACTOR_MAX + (config.OUT_FACTOR_MIN - config.OUT_FACTOR_MAX) * clamp(quick, 0, 1));
}

// His choice, by the value he sees: a steal is worth STEAL_VALUE_POINTS, a miss costs (the cost of that spot) times how far out it leaves him over the usual.
function wantsToGamble(context, defender, cause, chance, outFeet, targetId) {
  const spot = cause === "lane" ? config.LANE_MISS_COST_POINTS : config.ON_BALL_MISS_COST_POINTS;
  const cost = spot * outFeet / config.BASE_OUT_FEET;
  const gamble = { id: "gamble", value: chance * config.STEAL_VALUE_POINTS - (1 - chance) * cost };
  context.step += 1;
  const picked = chooseOption([{ id: "stay", value: 0 }, gamble], { seed: context.seed, door: context.door, possession: context.possession, actorId: defender.id, step: context.step, iq: getRating(defender, "defensiveIQ", context.ratingContext), rollName: ROLL_NAMES.GAMBLE_CHOICE });
  return picked.id === "gamble";
}

// A miss: he goes `feet` beyond the point he lunged at, away from where he was (the side by a named roll for a lunge straight at the ball).
function getMissPoint(context, defenderMover, at, feet) {
  const dx = at.x - defenderMover.x;
  const dy = at.y - defenderMover.y;
  const length = Math.hypot(dx, dy);
  if (length < 0.5) {
    context.step += 1;
    const side = roll(context.seed, context.possession, ROLL_NAMES.GAMBLE_SIDE, defenderMover.id, context.step) < 0.5 ? -1 : 1;
    return { x: at.x + side * feet, y: at.y };
  }
  return { x: at.x + dx / length * feet, y: at.y + dy / length * feet };
}

function writeGamble(context, helpers, defender, cause, fields) {
  const event = pushEvent(helpers.log, "gamble", defender.id, { cause, ...fields });
  return event;
}

// The foul on a miss: returns the end of the possession (a foul stop, or throws) or null.
function missFoul(context, helpers, defender, victimId, cause) {
  const name = cause === "lane" ? "lane" : "reach";
  const foul = rollSpotFoul(context, defender, name, name, false);
  return foul === null ? null : settleDefensiveFoul(context, helpers, { fouler: defender.id, victim: victimId, cause: name }, foul);
}

// The steal itself: the ball is in the gambler's hands at `stop`, the turnover names him.
export function writeSteal(context, helpers, defender, loserId, stop, cause) {
  const floor = context.floor;
  const lost = pushEvent(helpers.log, "turnover", loserId, { cause: cause === "lane" ? "intercepted" : "stolen", stealerId: defender.id });
  const run = planChoreography(context, [{ id: defender.id, kind: cause === "lane" ? "intercept" : "steal", to: stop, minSeconds: timeConfig.MIN_ACTION_UNITS }], []);
  lost.moves = writeChoreography(helpers.log, run);
  applyChoreography(floor, run);
  floor.ball.holder = defender.id;
  lost.frameId = addFrame(helpers.log, snapshotFloor(floor, helpers.log.attackDir));
}

// The gamble on the ball: the handler's defender goes for it before the drive step. Returns null (nothing happened or a miss with no call: the play goes on, with him out of place)
// or { end, points } (a steal or a foul).
export function runOnBallGamble(context, helpers) {
  const handlerId = context.handlerId;
  const defender = context.defense.byId[context.matchup[handlerId]];
  const defenderMover = context.floor.byId[defender.id];
  const handlerMover = context.floor.byId[handlerId];
  const rc = context.ratingContext;
  const gap = distanceBetween(defenderMover, handlerMover);
  const chance = getStealChance(defender, "ball", gap, rc);
  const outFeet = getOutFeet(defender, rc);
  // No defensive action spends clock (Ola, 29 Dec): a miss that the play goes on from costs nothing (the drive's own units run on), and when a steal or a foul ends the play the units are the drive he had begun.
  if (chance <= 0 || !wantsToGamble(context, defender, "ball", chance, outFeet, handlerId)) {
    return null;
  }
  context.step += 1;
  const stole = rollChance(context.seed, context.possession, ROLL_NAMES.GAMBLE_STEAL, defender.id, chance, context.step);
  const gamble = writeGamble(context, helpers, defender, "ball", { targetId: handlerId, chance: Math.round(chance * 1000) / 1000, stole });
  if (stole) {
    gamble.frameId = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
    writeSteal(context, helpers, defender, handlerId, { x: handlerMover.x, y: handlerMover.y }, "ball");
    spend(helpers.clock, timeConfig.STOLEN_DRIVE_UNITS);
    return { end: "turnover", points: 0 };
  }
  const run = planChoreography(context, [{ id: defender.id, kind: "lunge", to: getMissPoint(context, defenderMover, handlerMover, outFeet), minSeconds: timeConfig.MIN_ACTION_UNITS }], []);
  gamble.moves = writeChoreography(helpers.log, run);
  applyChoreography(context.floor, run);
  gamble.frameId = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
  const fouled = missFoul(context, helpers, defender, handlerId, "ball");
  // The time that passes when the gamble ends the play (a steal, a foul) is the drive he had begun, not the defender's action (Ola, 29 Dec: no defensive action spends clock).
  if (fouled !== null) {
    spend(helpers.clock, timeConfig.STOLEN_DRIVE_UNITS);
  }
  return fouled;
}

// The gamble in a lane: the defender nearest the line of the pass (within LANE_GAMBLE_MAX_FEET) may go for it as it is thrown. Returns
// { stole, by } (a steal), { end, points } (a foul: the pass is not thrown) or null (nothing, or a miss with no call: he is out of place and the pass goes on).
// The defender who may gamble on a pass: the one nearest the line of the pass within LANE_GAMBLE_MAX_FEET, { mover, gap }, or null (a pure function of the positions, so a check can
// feed it saved positions; tools/fixtures/interceptions.json).
export function getLaneGambler(movers, from, to) {
  let best = null;
  for (const mover of movers) {
    if (mover.side !== "defense") {
      continue;
    }
    const gap = distanceToSegment(mover, from, to);
    if (gap <= config.LANE_GAMBLE_MAX_FEET && (best === null || gap < best.gap)) {
      best = { mover, gap };
    }
  }
  return best;
}

export function runLaneGamble(context, helpers, pass) {
  const rc = context.ratingContext;
  const best = getLaneGambler(context.floor.movers, pass.from, pass.to);
  if (best === null) {
    return null;
  }
  const defender = context.defense.byId[best.mover.id];
  const chance = getStealChance(defender, "lane", best.gap, rc) * (pass.chances !== undefined && pass.chances.lob === true ? LOB_STEAL_FACTOR : 1);
  const outFeet = getOutFeet(defender, rc);
  if (chance <= 0 || !wantsToGamble(context, defender, "lane", chance, outFeet, pass.receiverId)) {
    return null;
  }
  context.step += 1;
  const stole = rollChance(context.seed, context.possession, ROLL_NAMES.GAMBLE_STEAL, defender.id, chance, context.step);
  const gamble = writeGamble(context, helpers, defender, "lane", { targetId: pass.receiverId, chance: Math.round(chance * 1000) / 1000, stole });
  const stop = nearestOnSegment(best.mover, pass.from, pass.to);
  if (stole) {
    gamble.frameId = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
    return { stole: true, by: defender.id, stop };
  }
  const run = planChoreography(context, [{ id: defender.id, kind: "lunge", to: getMissPoint(context, best.mover, stop, outFeet), minSeconds: pass.units }], []);
  gamble.moves = writeChoreography(helpers.log, run);
  applyChoreography(context.floor, run);
  gamble.frameId = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
  return missFoul(context, helpers, defender, pass.receiverId, "lane");
}
