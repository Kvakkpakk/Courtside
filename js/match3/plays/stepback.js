import { rollChance } from "../core/rolls.js";
import { getContestFeet } from "../movers/contestFeet.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { getRating } from "../core/ratings.js";
import { spend, toSeconds } from "../core/clock.js";
import { playtypes } from "../../../data/player/playtypes.js";
import { getTileAlong } from "../movers/tileAlong.js";
import { getHexDistance, pointToHex } from "../hex/hexGrid.js";
import { HEX_WIDTH_FEET } from "../../../data/match3/hexConfig.js";
import * as config from "../../../data/match3/stepbackConfig.js";
import * as timeConfig from "../../../data/match3/timeConfig.js";
import { zoneOf } from "../movers/geometry.js";
import { planChoreography, applyChoreography, writeChoreography } from "../movers/choreography.js";
import { snapshotFloor } from "../movers/moverModel.js";
import { addFrame, pushEvent } from "../events/eventWriter.js";
import { getPlayers } from "../drive/drivePlan.js";
import { takeShot, finishShot } from "../drive/finish.js";
import { getShotKindAt } from "./shotOdds.js";
import { getShotValue } from "./shotWorth.js";
import { getDefendersNow } from "../movers/defendersNow.js";
import { getCardRating } from "./cardRating.js";

// The step-back. The handler needs the step-back card and a zone the card can run in. He steps straight back from his
// defender for STEP_UNITS (STEP_HEXES tiles) and then shoots: the card against the defender's reaction (his lateral quickness and perimeter defense) decides whether the step gains separation and how much.
// If it does not work the shot is highly contested. It is a separation move only: the shot is the kind of the tile he steps to (a step into a three-point tile is a three), and nothing
// follows the shot but the shot itself (no drive, no kick-out, no ball-loss roll). It needs room behind him (ROOM_CLEARANCE_HEXES).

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

// The tiles of separation a step-back that works gains.
export function getGainHexes(edge) {
  return Math.round(config.GAIN_HEXES_AT_EDGE_ONE * edge);
}

// The tile the handler steps back to: STEP_HEXES tiles straight away from his defender, a tile at a time (it stops short when a tile is taken or off the court).
function getStepEnd(context, handlerMover, defenderMover) {
  const dx = handlerMover.x - defenderMover.x;
  const dy = handlerMover.y - defenderMover.y;
  const length = Math.hypot(dx, dy);
  const away = length < 0.5 ? { x: 0, y: 1 } : { x: dx / length, y: dy / length };
  return { away, end: getTileAlong(context, handlerMover, away, config.STEP_HEXES) };
}

// Room behind him: the whole step is free, and no teammate stands within ROOM_CLEARANCE_HEXES of the tile he steps to.
function isRoomBehind(context) {
  const { defender } = getPlayers(context);
  const handlerMover = context.floor.byId[context.handlerId];
  const { end } = getStepEnd(context, handlerMover, context.floor.byId[defender.id]);
  const endTile = pointToHex(end);
  return getHexDistance(pointToHex(handlerMover), endTile) === config.STEP_HEXES && !context.floor.movers.some(function (mover) {
    return mover.side === "offense" && mover.id !== context.handlerId && getHexDistance(pointToHex(mover), endTile) <= config.ROOM_CLEARANCE_HEXES;
  });
}

// What the step-back is worth to the handler: his shot with the separation when it works, the highly contested shot when it does not. `own` is the same against a defender of average reaction.
function getOption(context) {
  const { handler, defender } = getPlayers(context);
  const rc = context.ratingContext;
  const mover = context.floor.byId[handler.id];
  const open = getContestFeet(context.floor.byId[defender.id], mover);
  // The shot is taken where the step ends.
  const end = getStepEnd(context, mover, context.floor.byId[defender.id]).end;
  const kind = getShotKindAt(end);
  const defenders = getDefendersNow(context);
  const worth = function (feet) {
    return getShotValue(handler, kind, { defenderDistance: feet, defender, defenders, caught: false, place: end }, context);
  };
  const valueAt = function (edge) {
    const chance = getSuccessChance(edge);
    return chance * worth(open + getGainHexes(edge) * HEX_WIDTH_FEET) + (1 - chance) * worth(config.CONTESTED_FEET);
  };
  const edge = getStepbackEdge(handler, defender, rc);
  const value = valueAt(edge);
  const own = Math.max(value, valueAt(getEdgeOf(getCardRating(handler, "stepback", rc), config.OWN_DEFENDER_RATING)));
  return { id: "stepback", value, own, cost: config.STEP_UNITS + timeConfig.SHOT_UNITS, detail: { edge: Math.round(edge * 100) / 100, chance: Math.round(getSuccessChance(edge) * 1000) / 1000, kind } };
}

// Where the two end: the handler at the end of his step, the defender `apartHexes` tiles behind him on the rim side of the line (he stops short when a tile is taken).
function getEndPoints(context, handlerMover, defenderMover, apartHexes) {
  const { away, end } = getStepEnd(context, handlerMover, defenderMover);
  const defenderTo = getTileAlong(context, { id: defenderMover.id, x: end.x, y: end.y }, { x: -away.x, y: -away.y }, apartHexes, { ignore: [handlerMover.id] });
  return { handlerTo: end, defenderTo };
}

function resolve(context, optionId, helpers) {
  const { handler, defender } = getPlayers(context);
  const rc = context.ratingContext;
  const edge = getStepbackEdge(handler, defender, rc);
  const chance = getSuccessChance(edge);
  const handlerMover = context.floor.byId[handler.id];
  const defenderMover = context.floor.byId[defender.id];
  const open = getContestFeet(defenderMover, handlerMover);
  // The event is written after the units are spent, so it and its frame carry the same second (the first frame is the floor before).
  const frameBefore = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
  spend(helpers.clock, config.STEP_UNITS);
  const event = pushEvent(helpers.log, "stepback", handler.id, { defenderId: defender.id, edge: Math.round(edge * 100) / 100, chance: Math.round(chance * 1000) / 1000, units: config.STEP_UNITS });
  event.fromFrameId = frameBefore;
  context.step += 1;
  const worked = rollChance(context.seed, context.possession, ROLL_NAMES.STEPBACK_SUCCESS, handler.id, chance, context.step);
  const apartHexes = worked ? Math.round(open / HEX_WIDTH_FEET) + getGainHexes(edge) : config.CONTESTED_HEXES;
  const points = getEndPoints(context, handlerMover, defenderMover, apartHexes);
  const plan = planChoreography(context, [
    { id: handler.id, kind: "stepBack", to: points.handlerTo, minSeconds: toSeconds(config.STEP_UNITS) },
    { id: defender.id, kind: worked ? "lag" : "stayOn", to: points.defenderTo, minSeconds: toSeconds(config.STEP_UNITS) },
  ]);
  event.result = worked ? "separated" : "contested";
  event.moves = writeChoreography(helpers.log, plan);
  applyChoreography(context.floor, plan);
  event.frameId = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
  const now = getContestFeet(context.floor.byId[defender.id], context.floor.byId[handler.id]);
  const kind = getShotKindAt(context.floor.byId[handler.id]);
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
    return handler.loadout !== undefined && handler.loadout.includes("stepback") && playtypes.stepback.zones.includes(zone) && isRoomBehind(context);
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
