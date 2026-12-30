import { zones } from "../../../data/match/zones.js";
import { playtypes } from "../../../data/player/playtypes.js";
import { COURT_KEEP_IN_FEET } from "../../../data/match3/courtGeometryConfig.js";
import * as config from "../../../data/match3/highPostConfig.js";
import * as timeConfig from "../../../data/match3/timeConfig.js";
import { getRating } from "../core/ratings.js";
import { spend } from "../core/clock.js";
import { distanceBetween, keepInBounds, zoneOf } from "../movers/geometry.js";
import { planChoreography, applyChoreography, writeChoreography } from "../movers/choreography.js";
import { snapshotFloor } from "../movers/moverModel.js";
import { addFrame, pushEvent } from "../events/eventWriter.js";
import { getPlayers } from "../drive/drivePlan.js";
import { getShotOdds, getShotKindAt, SHOT_POINTS } from "./shotOdds.js";
import { driveAndKick } from "./driveAndKick.js";
import { getDefendersNow } from "../movers/defendersNow.js";
import { getProfile } from "../core/playerProfile.js";
import { getBallLossChance, loseBall, followUp } from "./dribbleAction.js";
import { runHandCheckFoul } from "../fouls/playFouls.js";

// Rules (rule-inventory): OUT-19.
// The high post (27 Dec; rule POS-24, docs/planned/engine-v3-design.md). The hub (the high post card, from the high post or an elbow) faces his defender and gets separation from the card
// against the defender's postDefense, with a small risk of losing the ball; then he picks again between his shot (mid-range from here) and his drives, as after the low post. The
// cutter's part of POS-24 is the cutter card in the off-ball beat (plays/offBeat.js), not an option here (Ola, 27 Dec). Any number of times a possession.

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

function getFeetAgainst(cardRating, postDefense) {
  return config.MAX_FEET * clamp((cardRating - postDefense + config.EDGE_OFFSET) / config.EDGE_SPAN, 0, config.EDGE_CAP);
}

// What gets a man free facing up (Ola, 27 Dec: not the passing of the card): the weighted mix of FACE_UP_STATS, 0 to 100 like a stat.
function getFaceUpRating(handler, rc) {
  const profile = getProfile(handler, rc);
  let total = 0;
  let weights = 0;
  for (const [stat, weight] of Object.entries(config.FACE_UP_STATS)) {
    total += profile.get(stat) * weight;
    weights += weight;
  }
  return total / weights;
}

// The separation the face-up gives against this defender.
export function getFaceUpFeet(handler, defender, rc) {
  return getFeetAgainst(getFaceUpRating(handler, rc), getRating(defender, "postDefense", rc));
}

export function getFaceUpLossChance(handler, defender, rc) {
  return getBallLossChance(handler, defender, config.TURNOVER_BASE, rc);
}

function getFaceOption(context) {
  const { handler, defender } = getPlayers(context);
  const rc = context.ratingContext;
  const mover = context.floor.byId[handler.id];
  const kind = getShotKindAt(mover);
  const open = distanceBetween(context.floor.byId[defender.id], mover);
  const defenders = getDefendersNow(context);
  const keep = 1 - getFaceUpLossChance(handler, defender, rc);
  const valueAt = function (feet) {
    return keep * getShotOdds(handler, kind, { defenderDistance: open + feet, defender, defenders, caught: false }, rc) * SHOT_POINTS[kind];
  };
  const feet = getFaceUpFeet(handler, defender, rc);
  const value = valueAt(feet);
  const own = Math.max(value, valueAt(getFeetAgainst(getFaceUpRating(handler, rc), config.OWN_DEFENDER_RATING)));
  return { id: "highPost:face", value, own, cost: config.FACE_UNITS + timeConfig.SHOT_UNITS, detail: { feet: Math.round(feet * 10) / 10 } };
}

function getFacePoint(handlerMover, defenderMover, feet) {
  const dx = defenderMover.x - handlerMover.x;
  const dy = defenderMover.y - handlerMover.y;
  const length = Math.hypot(dx, dy);
  const ux = length < 0.5 ? 0 : dx / length;
  const uy = length < 0.5 ? -1 : dy / length;
  return keepInBounds({ x: defenderMover.x + ux * feet, y: defenderMover.y + uy * feet }, COURT_KEEP_IN_FEET);
}

function resolveFace(context, helpers) {
  const { handler, defender } = getPlayers(context);
  const rc = context.ratingContext;
  const feet = getFaceUpFeet(handler, defender, rc);
  const frameBefore = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
  spend(helpers.clock, config.FACE_UNITS);
  const event = pushEvent(helpers.log, "highPost", handler.id, { kind: "faceUp", defenderId: defender.id, feet: Math.round(feet * 10) / 10, units: config.FACE_UNITS });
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
  const plan = planChoreography(context, [{ id: defender.id, kind: "backOff", to: getFacePoint(context.floor.byId[handler.id], context.floor.byId[defender.id], feet), minSeconds: config.FACE_UNITS }], [[handler.id, defender.id]]);
  event.result = "separated";
  event.moves = writeChoreography(helpers.log, plan);
  applyChoreography(context.floor, plan);
  event.frameId = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
  return followUp(context, helpers, event);
}

export const highPost = {
  id: "highPost",
  // The card, and a zone it can be run from (the high post and the elbows, data/player/playtypes.js).
  requires: function (context) {
    const handler = context.offense.byId[context.handlerId];
    return handler.loadout !== undefined && handler.loadout.includes("highPost") && playtypes.highPost.zones.includes(zoneOf(context.floor.byId[context.handlerId]));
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
