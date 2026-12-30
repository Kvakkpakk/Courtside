import { getSchemeRow } from "../core/schemeRow.js";
import { getRating } from "../core/ratings.js";
import { spend } from "../core/clock.js";
import { playtypes } from "../../../data/player/playtypes.js";
import { COURT_KEEP_IN_FEET } from "../../../data/match3/courtGeometryConfig.js";
import * as config from "../../../data/match3/lowPostConfig.js";
import * as timeConfig from "../../../data/match3/timeConfig.js";
import { distanceBetween, distanceToRim, directionToRim, keepInBounds, zoneOf } from "../movers/geometry.js";
import { planChoreography, applyChoreography, writeChoreography } from "../movers/choreography.js";
import { snapshotFloor } from "../movers/moverModel.js";
import { addFrame, pushEvent } from "../events/eventWriter.js";
import { getPlayers } from "../drive/drivePlan.js";
import { getShotOdds, getShotKindAt, SHOT_POINTS } from "./shotOdds.js";
import { getDefendersNow } from "../movers/defendersNow.js";
import { getCardRating as getRatingOfCard } from "./cardRating.js";
import { getBallLossChance, loseBall, followUp } from "./dribbleAction.js";
import { runHandCheckFoul } from "../fouls/playFouls.js";
import { getDoubleCall } from "./double.js";
import { pass } from "./pass.js";

// Rules (rule-inventory): OUT-19.
// The low post (26 Dec; docs/planned/engine-v3-design.md "Low post", rule POS-23). The handler needs the low post card and a block (or the rim). He backs his defender down:
// the separation he gets comes from the card against the defender's postDefense, there is a small risk of losing the ball on the way, and the two stay in contact. After that he
// picks again between his shot (the hook or fadeaway, the "post" shot) and his drives from the block (the drop step and the spin), with the floor as the back-down left it.
// The double team is a defensive decision from positions (plays/double.js, 27 Dec): it is called while he backs down and the doubler ends beside him. A pass is not his own option here; he picks again afterwards.

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

function getFeetAgainst(cardRating, postDefense) {
  return config.MAX_FEET * clamp((cardRating - postDefense + config.EDGE_OFFSET) / config.EDGE_SPAN, 0, config.EDGE_CAP);
}

// The separation the back-down gives against this defender.
export function getPostSeparationFeet(handler, defender, rc) {
  return getFeetAgainst(getRatingOfCard(handler, "lowPost", rc), getRating(defender, "postDefense", rc));
}

export function getPostLossChance(handler, defender, rc) {
  return getBallLossChance(handler, defender, config.TURNOVER_BASE, rc);
}

// What the post-up is worth: the post shot with the separation it gives, less the risk of losing the ball. `own` is the same against a defender of average post defense.
function getOption(context) {
  const { handler, defender } = getPlayers(context);
  const rc = context.ratingContext;
  const mover = context.floor.byId[handler.id];
  const kind = getShotKindAt(mover);
  const open = distanceBetween(context.floor.byId[defender.id], mover);
  const defenders = getDefendersNow(context);
  const keep = 1 - getPostLossChance(handler, defender, rc);
  const valueAt = function (feet) {
    return keep * getShotOdds(handler, kind, { defenderDistance: open + feet, defender, defenders, caught: false }, rc) * SHOT_POINTS[kind];
  };
  const feet = getPostSeparationFeet(handler, defender, rc) * getSchemeRow(context).cardFeetScale;
  const value = valueAt(feet);
  const own = Math.max(value, valueAt(getFeetAgainst(getRatingOfCard(handler, "lowPost", rc), config.OWN_DEFENDER_RATING)));
  return { id: "lowPost", value, own, cost: config.POST_UNITS + timeConfig.SHOT_UNITS, detail: { feet: Math.round(feet * 10) / 10 } };
}

// Where the two end: the handler a step nearer the rim, the defender on his own side of him, in contact and the separation on top.
export function getBackDownPoints(handlerMover, defenderMover, feet) {
  const rimFeet = distanceToRim(handlerMover);
  const step = clamp(Math.min(config.BACK_DOWN_FEET, rimFeet - config.MIN_RIM_FEET), 0, config.BACK_DOWN_FEET);
  const toRim = directionToRim(handlerMover);
  const handlerTo = { x: handlerMover.x + toRim.x * step, y: handlerMover.y + toRim.y * step };
  const dx = defenderMover.x - handlerMover.x;
  const dy = defenderMover.y - handlerMover.y;
  const length = Math.hypot(dx, dy);
  const side = length < 0.5 ? toRim : { x: dx / length, y: dy / length };
  const apart = config.CONTACT_FEET + feet;
  return { handlerTo, defenderTo: keepInBounds({ x: handlerTo.x + side.x * apart, y: handlerTo.y + side.y * apart }, COURT_KEEP_IN_FEET) };
}

function resolve(context, optionId, helpers) {
  const { handler, defender } = getPlayers(context);
  const rc = context.ratingContext;
  const feet = getPostSeparationFeet(handler, defender, rc) * getSchemeRow(context).cardFeetScale;
  // The event is written after the units are spent, so it and its frame carry the same second (the first frame is the floor before).
  const frameBefore = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
  spend(helpers.clock, config.POST_UNITS);
  const event = pushEvent(helpers.log, "lowPost", handler.id, { defenderId: defender.id, feet: Math.round(feet * 10) / 10, units: config.POST_UNITS });
  event.fromFrameId = frameBefore;
  const checked = runHandCheckFoul(context, helpers, defender, handler.id);
  if (checked !== null) {
    event.result = "fouled";
    event.frameId = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
    return checked;
  }
  const lost = loseBall(context, helpers, handler, defender, getPostLossChance(handler, defender, rc));
  if (lost !== null) {
    event.result = "lost";
    event.frameId = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
    return lost;
  }
  const points = getBackDownPoints(context.floor.byId[handler.id], context.floor.byId[defender.id], feet);
  const intentions = [
    { id: handler.id, kind: "backDown", to: points.handlerTo, minSeconds: config.POST_UNITS },
    { id: defender.id, kind: "yield", to: points.defenderTo, minSeconds: config.POST_UNITS },
  ];
  // The defence's call (the floor is still the one before the back-down): the doubler goes to the post man's side.
  const without = Math.max(getOption(context).value, ...pass.options(context).map(function (option) { return option.value; }));
  const call = getDoubleCall(context, handler, defender, without, config.POST_UNITS);
  if (call !== null) {
    intentions.push({ id: call.doublerId, kind: "double", to: call.end, minSeconds: config.POST_UNITS });
    context.doubledBy = call.doublerId;
    event.doubledBy = call.doublerId;
    event.doubleGain = Math.round(call.gain * 1000) / 1000;
  }
  const plan = planChoreography(context, intentions, [[handler.id, defender.id]]);
  event.result = "backDown";
  event.moves = writeChoreography(helpers.log, plan);
  applyChoreography(context.floor, plan);
  event.frameId = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
  return followUp(context, helpers, event);
}

export const lowPost = {
  id: "lowPost",
  // The card, and a zone it can be run from (the blocks and the rim, data/player/playtypes.js).
  requires: function (context) {
    const handler = context.offense.byId[context.handlerId];
    return handler.loadout !== undefined && handler.loadout.includes("lowPost") && playtypes.lowPost.zones.includes(zoneOf(context.floor.byId[context.handlerId]));
  },
  options: function (context) {
    return [getOption(context)];
  },
  resolve,
  moves: function (result) {
    return result.moves || [];
  },
  events: ["lowPost", "drive", "pass", "turnover", "shot", "rebound"],
};
