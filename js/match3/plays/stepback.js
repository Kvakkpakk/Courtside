import { rollChance } from "../core/rolls.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { getRating } from "../core/ratings.js";
import { spend } from "../core/clock.js";
import { playtypes } from "../../../data/player/playtypes.js";
import { COURT_KEEP_IN_FEET } from "../../../data/match3/courtGeometryConfig.js";
import * as config from "../../../data/match3/stepbackConfig.js";
import * as timeConfig from "../../../data/match3/timeConfig.js";
import { distanceBetween, keepInBounds, zoneOf } from "../movers/geometry.js";
import { planChoreography, applyChoreography, writeChoreography } from "../movers/choreography.js";
import { snapshotFloor } from "../movers/moverModel.js";
import { addFrame, pushEvent } from "../events/eventWriter.js";
import { getPlayers } from "../drive/drivePlan.js";
import { takeShot, finishShot } from "../drive/finish.js";
import { getShotOdds, getShotKindAt, SHOT_POINTS } from "./shotOdds.js";
import { getDefendersNow } from "../movers/defendersNow.js";
import { getCardRating } from "./cardRating.js";

// The step-back (26 Dec; docs/planned/engine-v3-design.md "Step-back"). The handler needs the step-back card and a zone the card can run in. He steps straight back from his
// defender for STEP_UNITS and then shoots: the card against the defender's reaction (his lateral quickness and perimeter defense) decides whether the step gains separation and how much.
// If it does not work the shot is highly contested (Ola). It is a separation move only: the zone does not change, so the shot is the kind of the zone he started in, and nothing
// follows the shot but the shot itself (no drive, no kick-out, no ball-loss roll). From an elbow or the high post it needs room behind him (BEHIND_ZONE).

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

function getEdgeOf(cardRating, reaction) {
  return clamp((cardRating - reaction + config.EDGE_OFFSET) / config.EDGE_SPAN, 0, config.EDGE_CAP);
}

// How well the defender answers a step back: a mix of his lateral quickness and his perimeter defense.
export function getReaction(defender, rc) {
  return config.LATERAL_SHARE * getRating(defender, "lateralQuickness", rc) + (1 - config.LATERAL_SHARE) * getRating(defender, "perimeterDefense", rc);
}

// The edge of the card over this defender, 0 to EDGE_CAP.
export function getStepbackEdge(handler, defender, rc) {
  return getEdgeOf(getCardRating(handler, "stepback", rc), getReaction(defender, rc));
}

export function getSuccessChance(edge) {
  return config.SUCCESS_MIN + (config.SUCCESS_MAX - config.SUCCESS_MIN) * edge / config.EDGE_CAP;
}

// The feet of separation a step-back that works gains.
export function getGainFeet(edge) {
  return config.GAIN_FEET_AT_EDGE_ONE * edge;
}

// What the step-back is worth to the handler: his shot with the separation when it works, the highly contested shot when it does not. `own` is the same against a defender of average reaction.
// Room behind him: the zone behind his own zone (BEHIND_ZONE) holds none of his teammates. A zone without an entry always has room.
function isRoomBehind(context, zone) {
  const behind = config.BEHIND_ZONE[zone];
  return behind === undefined || !context.floor.movers.some(function (mover) { return mover.side === "offense" && mover.id !== context.handlerId && zoneOf(mover) === behind; });
}

function getOption(context) {
  const { handler, defender } = getPlayers(context);
  const rc = context.ratingContext;
  const mover = context.floor.byId[handler.id];
  const kind = getShotKindAt(mover);
  const open = distanceBetween(context.floor.byId[defender.id], mover);
  const defenders = getDefendersNow(context);
  const worth = function (feet) {
    return getShotOdds(handler, kind, { defenderDistance: feet, defender, defenders, caught: false }, rc) * SHOT_POINTS[kind];
  };
  const valueAt = function (edge) {
    const chance = getSuccessChance(edge);
    return chance * worth(open + getGainFeet(edge)) + (1 - chance) * worth(config.CONTESTED_FEET);
  };
  const edge = getStepbackEdge(handler, defender, rc);
  const value = valueAt(edge);
  const own = Math.max(value, valueAt(getEdgeOf(getCardRating(handler, "stepback", rc), config.OWN_DEFENDER_RATING)));
  return { id: "stepback", value, own, cost: config.STEP_UNITS + timeConfig.SHOT_UNITS, detail: { edge: Math.round(edge * 100) / 100, chance: Math.round(getSuccessChance(edge) * 1000) / 1000, kind } };
}

// Where the two end: the handler STEP_FEET straight back from his defender (shorter if the step would leave his zone or the court), the defender at the distance the step gave.
export function getEndPoints(handlerMover, defenderMover, startZone, apartFeet) {
  const dx = handlerMover.x - defenderMover.x;
  const dy = handlerMover.y - defenderMover.y;
  const length = Math.hypot(dx, dy);
  const away = length < 0.5 ? { x: 0, y: 1 } : { x: dx / length, y: dy / length };
  let feet = config.STEP_FEET;
  let handlerTo = keepInBounds({ x: handlerMover.x + away.x * feet, y: handlerMover.y + away.y * feet }, COURT_KEEP_IN_FEET);
  while (zoneOf(handlerTo) !== startZone && feet > 0.25) {
    feet /= 2;
    handlerTo = keepInBounds({ x: handlerMover.x + away.x * feet, y: handlerMover.y + away.y * feet }, COURT_KEEP_IN_FEET);
  }
  // A handler within a few inches of the zone's edge with the edge straight behind him: even the smallest step leaves the zone (30 Dec, 1 case in 1,500), so he stays where he is.
  if (zoneOf(handlerTo) !== startZone) {
    handlerTo = { x: handlerMover.x, y: handlerMover.y };
  }
  const defenderTo = keepInBounds({ x: handlerTo.x - away.x * apartFeet, y: handlerTo.y - away.y * apartFeet }, COURT_KEEP_IN_FEET);
  return { handlerTo, defenderTo };
}

function resolve(context, optionId, helpers) {
  const { handler, defender } = getPlayers(context);
  const rc = context.ratingContext;
  const edge = getStepbackEdge(handler, defender, rc);
  const chance = getSuccessChance(edge);
  const handlerMover = context.floor.byId[handler.id];
  const defenderMover = context.floor.byId[defender.id];
  const startZone = zoneOf(handlerMover);
  const kind = getShotKindAt(handlerMover);
  const open = distanceBetween(defenderMover, handlerMover);
  // The event is written after the units are spent, so it and its frame carry the same second (the first frame is the floor before).
  const frameBefore = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
  spend(helpers.clock, config.STEP_UNITS);
  const event = pushEvent(helpers.log, "stepback", handler.id, { defenderId: defender.id, edge: Math.round(edge * 100) / 100, chance: Math.round(chance * 1000) / 1000, units: config.STEP_UNITS });
  event.fromFrameId = frameBefore;
  context.step += 1;
  const worked = rollChance(context.seed, context.possession, ROLL_NAMES.STEPBACK_SUCCESS, handler.id, chance, context.step);
  const apart = worked ? open + getGainFeet(edge) : config.CONTESTED_FEET;
  const points = getEndPoints(handlerMover, defenderMover, startZone, apart);
  const plan = planChoreography(context, [
    { id: handler.id, kind: "stepBack", to: points.handlerTo, minSeconds: config.STEP_UNITS },
    { id: defender.id, kind: worked ? "lag" : "stayOn", to: points.defenderTo, minSeconds: config.STEP_UNITS },
  ], [[handler.id, defender.id]]);
  event.result = worked ? "separated" : "contested";
  event.moves = writeChoreography(helpers.log, plan);
  applyChoreography(context.floor, plan);
  event.frameId = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
  const now = distanceBetween(context.floor.byId[defender.id], context.floor.byId[handler.id]);
  event.openFeet = Math.round(now * 10) / 10;
  const shot = takeShot(context, handler.id, kind, now, defender, getDefendersNow(context), false, null, helpers);
  return finishShot(context, helpers, shot);
}

export const stepback = {
  id: "stepback",
  // The card, and a zone it can be run from (data/player/playtypes.js).
  requires: function (context) {
    const handler = context.offense.byId[context.handlerId];
    const zone = zoneOf(context.floor.byId[context.handlerId]);
    return handler.loadout !== undefined && handler.loadout.includes("stepback") && playtypes.stepback.zones.includes(zone) && isRoomBehind(context, zone);
  },
  options: function (context) {
    return [getOption(context)];
  },
  resolve,
  moves: function (result) {
    return result.moves || [];
  },
  events: ["stepback", "shot", "rebound"],
};
