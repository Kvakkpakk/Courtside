import { getContestFeet } from "../movers/contestFeet.js";
import { playtypes } from "../../../data/player/playtypes.js";
import { getSchemeRow } from "../core/schemeRow.js";
import { rollChance } from "../core/rolls.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { getTileAlong } from "../movers/tileAlong.js";
import { getHexKey, pointToHex } from "../hex/hexGrid.js";
import { getFaceUpSession } from "./postSession.js";
import { HEX_WIDTH_FEET } from "../../../data/match3/hexConfig.js";
import * as config from "../../../data/match3/highPostConfig.js";
import * as timeConfig from "../../../data/match3/timeConfig.js";
import { getRating } from "../core/ratings.js";
import { spend, toSeconds } from "../core/clock.js";
import { zoneOf } from "../movers/geometry.js";
import { planChoreography, applyChoreography, writeChoreography } from "../movers/choreography.js";
import { snapshotFloor } from "../movers/moverModel.js";
import { addFrame, pushEvent } from "../events/eventWriter.js";
import { getPlayers } from "../drive/drivePlan.js";
import { getShotKindAt } from "./shotOdds.js";
import { getShotValue } from "./shotWorth.js";
import { getDefendersNow } from "../movers/defendersNow.js";
import { getBallLossChance, loseBall, followUp } from "./dribbleAction.js";
import { runHandCheckFoul } from "../fouls/playFouls.js";

// Rules (rule-inventory): OUT-19.
// The high post (rule POS-24, docs/planned/engine-v3-design.md). The hub (the high post card, from the high post or an elbow) faces his defender and gets separation from the card
// against the defender's postDefense, with a small risk of losing the ball; then he picks again between his shot (mid-range from here) and his drives, as after the low post. The
// cutter's part of POS-24 is the cutter card in the off-ball beat (plays/offBeat.js), not an option here. Once for each stay on a tile (a session, as the low post's back-down).

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

function getEdgeOf(faceUpRating, postDefense) {
  return clamp((faceUpRating - postDefense + config.EDGE_OFFSET) / config.EDGE_SPAN, 0, config.EDGE_CAP);
}

// The chance that the face-up gets him free, from SUCCESS_MIN at no edge to SUCCESS_MAX at the capped edge.
export function getFaceUpChance(edge) {
  return config.SUCCESS_MIN + (config.SUCCESS_MAX - config.SUCCESS_MIN) * edge / config.EDGE_CAP;
}

// The tiles of separation a face-up that works gives.
function getFaceUpHexes(context, edge) {
  return Math.round(config.FACE_HEXES_AT_EDGE_ONE * edge * getSchemeRow(context).cardFeetScale);
}

// The weighted mix of stats of one man, 0 to 100 like a stat.
function getMix(player, stats, rc) {
  let total = 0;
  let weights = 0;
  for (const [stat, weight] of Object.entries(stats)) {
    total += getRating(player, stat, rc) * weight;
    weights += weight;
  }
  return total / weights;
}

// What gets a man free facing up: the weighted mix of FACE_UP_STATS.
function getFaceUpRating(handler, rc) {
  return getMix(handler, config.FACE_UP_STATS, rc);
}

// What stops it: the defender's mix of DEFENDER_STATS.
function getHoldRating(defender, rc) {
  return getMix(defender, config.DEFENDER_STATS, rc);
}

export function getFaceUpEdge(handler, defender, rc) {
  return getEdgeOf(getFaceUpRating(handler, rc), getHoldRating(defender, rc));
}

export function getFaceUpLossChance(handler, defender, rc) {
  return getBallLossChance(handler, defender, config.TURNOVER_BASE, rc);
}

function getFaceOption(context) {
  const { handler, defender } = getPlayers(context);
  const rc = context.ratingContext;
  const mover = context.floor.byId[handler.id];
  const kind = getShotKindAt(mover);
  const open = getContestFeet(context.floor.byId[defender.id], mover);
  const defenders = getDefendersNow(context);
  const keep = 1 - getFaceUpLossChance(handler, defender, rc);
  const oddsAt = function (feet) {
    return getShotValue(handler, kind, { defenderDistance: open + feet, defender, defenders, caught: false, place: mover }, context);
  };
  const valueAt = function (edge) {
    const chance = getFaceUpChance(edge);
    return keep * (chance * oddsAt(getFaceUpHexes(context, edge) * HEX_WIDTH_FEET) + (1 - chance) * oddsAt(0));
  };
  const edge = getFaceUpEdge(handler, defender, rc);
  const value = valueAt(edge);
  const own = Math.max(value, valueAt(getEdgeOf(getFaceUpRating(handler, rc), config.OWN_DEFENDER_RATING)));
  return { id: "highPost:face", value, own, cost: config.FACE_UNITS + timeConfig.SHOT_UNITS, detail: { edge: Math.round(edge * 100) / 100, chance: Math.round(getFaceUpChance(edge) * 1000) / 1000 } };
}

function resolveFace(context, helpers) {
  const { handler, defender } = getPlayers(context);
  const rc = context.ratingContext;
  const edge = getFaceUpEdge(handler, defender, rc);
  const chance = getFaceUpChance(edge);
  const frameBefore = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
  spend(helpers.clock, config.FACE_UNITS);
  context.faceUp = { id: handler.id, key: getHexKey(pointToHex(context.floor.byId[handler.id])) };
  const event = pushEvent(helpers.log, "highPost", handler.id, { kind: "faceUp", defenderId: defender.id, edge: Math.round(edge * 100) / 100, chance: Math.round(chance * 1000) / 1000, units: config.FACE_UNITS });
  event.fromFrameId = frameBefore;
  const checked = runHandCheckFoul(context, helpers, defender, handler.id);
  if (checked !== null) {
    event.result = "fouled";
    event.frameId = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
    return checked;
  }
  const lost = loseBall(context, helpers, handler, defender, getFaceUpLossChance(handler, defender, rc));
  if (lost !== null) {
    event.result = "lost";
    event.frameId = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
    return lost;
  }
  context.step += 1;
  const worked = rollChance(context.seed, context.possession, ROLL_NAMES.HIGH_POST_SUCCESS, handler.id, chance, context.step);
  event.result = worked ? "separated" : "held";
  if (worked) {
    const handlerMover = context.floor.byId[handler.id];
    const defenderMover = context.floor.byId[defender.id];
    const away = { x: defenderMover.x - handlerMover.x, y: defenderMover.y - handlerMover.y };
    const length = Math.hypot(away.x, away.y);
    const to = getTileAlong(context, defenderMover, length < 0.5 ? { x: 0, y: -1 } : { x: away.x / length, y: away.y / length }, getFaceUpHexes(context, edge));
    const plan = planChoreography(context, [{ id: defender.id, kind: "backOff", to, minSeconds: toSeconds(config.FACE_UNITS) }]);
    event.moves = writeChoreography(helpers.log, plan);
    applyChoreography(context.floor, plan);
  }
  event.frameId = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
  return followUp(context, helpers, event);
}

export const highPost = {
  id: "highPost",
  // The card, and a zone it can be run from (the high post and the elbows, data/player/playtypes.js).
  requires: function (context) {
    const handler = context.offense.byId[context.handlerId];
    return handler.loadout !== undefined && handler.loadout.includes("highPost") && playtypes.highPost.zones.includes(zoneOf(context.floor.byId[context.handlerId])) && getFaceUpSession(context) === null;
  },
  options: function (context) {
    return [getFaceOption(context)];
  },
  resolve: function (context, optionId, helpers) {
    return resolveFace(context, helpers);
  },
  moves: function (result) {
    return result.moves || [];
  },
  events: ["highPost", "drive", "turnover", "shot", "rebound"],
};
