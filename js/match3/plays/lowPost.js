import { getSchemeRow } from "../core/schemeRow.js";
import { getContestFeet } from "../movers/contestFeet.js";
import { getRating } from "../core/ratings.js";
import { spend, toSeconds } from "../core/clock.js";
import { playtypes } from "../../../data/player/playtypes.js";
import * as config from "../../../data/match3/lowPostConfig.js";
import * as timeConfig from "../../../data/match3/timeConfig.js";
import { distanceToRim, zoneOf } from "../movers/geometry.js";
import { getTileAlong } from "../movers/tileAlong.js";
import { getHexDistance, getHexKey, pointToHex } from "../hex/hexGrid.js";
import { planChoreography, applyChoreography, writeChoreography } from "../movers/choreography.js";
import { snapshotFloor } from "../movers/moverModel.js";
import { addFrame, pushEvent } from "../events/eventWriter.js";
import { getPlayers } from "../drive/drivePlan.js";
import { getShotKindAt } from "./shotOdds.js";
import { getShotValue } from "./shotWorth.js";
import { getDefendersNow } from "../movers/defendersNow.js";
import { getBallLossChance, loseBall, followUp } from "./dribbleAction.js";
import { runHandCheckFoul } from "../fouls/playFouls.js";
import { getDoubleCall } from "./double.js";
import { pass } from "./pass.js";
import { getPostSession as getSession } from "./postSession.js";

// Rules (rule-inventory): OUT-19.
// The low post, in two parts. ENTERING (the card move): the handler backs into his defender until nobody is between them; the two fight over the tiles in between, by his strength and
// post control against the defender's strength and post defense, and the contact lands where they meet. The defence's double is called after the entry, from where the men stand
// (plays/double.js). Then he picks again. The BACK-DOWN (a choice once he is in, once in a session): he pushes his defender toward the rim by tiles from the same fight (the defender can only
// hold), with a small risk of losing the ball and a hand-check foul, then he follows his defender or stays put. A session lasts while he stands on the tile he is in; it ends when he moves.
// He shoots (the hook or fadeaway, the "post" shot) or drives (the drop step and the spin) from where he stands.

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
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

// The edge of the handler over the defender, 0 to EDGE_CAP; `defenderRating` replaces the defender's mix for the handler's own value.
export function getPostEdge(handler, defender, rc, defenderRating) {
  const against = defenderRating === undefined ? getMix(defender, config.DEFENDER_STATS, rc) : defenderRating;
  return clamp((getMix(handler, config.ATTACKER_STATS, rc) - against + config.EDGE_OFFSET) / config.EDGE_SPAN, 0, config.EDGE_CAP);
}

export function getPostLossChance(handler, defender, rc) {
  return getBallLossChance(handler, defender, config.TURNOVER_BASE, rc);
}

// The tiles the back-down pushes his defender.
function getPushHexes(context, edge) {
  return Math.round(config.PUSH_HEXES_AT_EDGE_ONE * edge * getSchemeRow(context).cardFeetScale);
}

// The direction from the handler to his defender (toward the rim when they are on the same spot).
function getDirection(handlerMover, defenderMover) {
  const dx = defenderMover.x - handlerMover.x;
  const dy = defenderMover.y - handlerMover.y;
  const length = Math.hypot(dx, dy);
  return length < 0.5 ? { x: 0, y: -1 } : { x: dx / length, y: dy / length };
}

// The tile the handler reaches walking `hexes` tiles along `direction`, never nearer the rim than MIN_RIM_FEET (fewer tiles when the last ones would be).
function getWalkTile(context, handlerMover, direction, hexes, others) {
  for (let count = hexes; count > 0; count--) {
    const end = getTileAlong(context, handlerMover, direction, count, others);
    if (distanceToRim(end) >= config.MIN_RIM_FEET) {
      return end;
    }
  }
  return { x: handlerMover.x, y: handlerMover.y };
}

// Where the two end after the entry: the handler walks his share of the tiles between them toward the defender, the defender the rest toward him.
function getEntryEnds(context, handlerMover, defenderMover, edge) {
  const direction = getDirection(handlerMover, defenderMover);
  const between = Math.max(0, getHexDistance(pointToHex(handlerMover), pointToHex(defenderMover)) - 1);
  const handlerTo = getWalkTile(context, handlerMover, direction, Math.round(between * clamp(edge, 0, 1)), {});
  const walked = getHexDistance(pointToHex(handlerMover), pointToHex(handlerTo));
  const defenderTo = getTileAlong(context, defenderMover, { x: -direction.x, y: -direction.y }, between - walked, { ignore: [handlerMover.id], bodies: [handlerTo] });
  return { handlerTo, defenderTo };
}

// Where the two end after the back-down: the defender pushed `hexes` tiles along the line; the handler stays or follows as far as the defender went.
function getBackDownEnds(context, handlerMover, defenderMover, hexes, follow) {
  const direction = getDirection(handlerMover, defenderMover);
  const defenderTo = getTileAlong(context, defenderMover, direction, hexes, { ignore: [handlerMover.id], bodies: [handlerMover] });
  if (!follow) {
    return { handlerTo: { x: handlerMover.x, y: handlerMover.y }, defenderTo };
  }
  const moved = getHexDistance(pointToHex(defenderMover), pointToHex(defenderTo));
  return { handlerTo: getWalkTile(context, handlerMover, direction, moved, { ignore: [defenderMover.id], bodies: [defenderTo] }), defenderTo };
}

// The shot the handler has standing at `handlerTo` with his defender at `defenderTo`, with the chance of keeping the ball.
function getShotValueAt(context, handler, defender, ends, keep) {
  const kind = getShotKindAt(ends.handlerTo);
  const open = getContestFeet(ends.defenderTo, ends.handlerTo);
  return keep * getShotValue(handler, kind, { defenderDistance: open, defender, defenders: getDefendersNow(context), caught: false, place: ends.handlerTo }, context);
}

// The back-down options from where he stands: staying, and following when his defender would give ground. `defenderRating` is for the handler's own value.
function getBackDownOptions(context, defenderRating) {
  const { handler, defender } = getPlayers(context);
  const rc = context.ratingContext;
  const mover = context.floor.byId[handler.id];
  const defenderMover = context.floor.byId[defender.id];
  const hexes = getPushHexes(context, getPostEdge(handler, defender, rc, defenderRating));
  const keep = 1 - getPostLossChance(handler, defender, rc);
  const options = [];
  for (const follow of hexes > 0 ? [false, true] : [false]) {
    const ends = getBackDownEnds(context, mover, defenderMover, hexes, follow);
    options.push({ id: follow ? "lowPost:follow" : "lowPost:stay", value: getShotValueAt(context, handler, defender, ends, keep), cost: config.BACKDOWN_UNITS + timeConfig.SHOT_UNITS, detail: { hexes } });
  }
  return options;
}

// The entry's worth: the better of his shot where the fight leaves him and his back-down from there (valued on that floor, the men moved for the valuation only and put back).
function getEnterOption(context) {
  const { handler, defender } = getPlayers(context);
  const rc = context.ratingContext;
  const mover = context.floor.byId[handler.id];
  const defenderMover = context.floor.byId[defender.id];
  const worthAt = function (defenderRating) {
    const ends = getEntryEnds(context, mover, defenderMover, getPostEdge(handler, defender, rc, defenderRating));
    const homes = [{ mover, x: mover.x, y: mover.y }, { mover: defenderMover, x: defenderMover.x, y: defenderMover.y }];
    try {
      mover.x = ends.handlerTo.x;
      mover.y = ends.handlerTo.y;
      defenderMover.x = ends.defenderTo.x;
      defenderMover.y = ends.defenderTo.y;
      return Math.max(getShotValueAt(context, handler, defender, ends, 1), ...getBackDownOptions(context, defenderRating).map(function (option) { return option.value; }));
    } finally {
      for (const home of homes) {
        home.mover.x = home.x;
        home.mover.y = home.y;
      }
    }
  };
  const value = worthAt(undefined);
  return { id: "lowPost:enter", value, own: Math.max(value, worthAt(config.OWN_DEFENDER_RATING)), cost: config.ENTER_UNITS + timeConfig.SHOT_UNITS, detail: {} };
}

// What the handler picks from: entering when he is not in, the back-down when he is in and has not used it.
function getOptions(context) {
  const session = getSession(context);
  if (session === null) {
    return [getEnterOption(context)];
  }
  return session.backedDown ? [] : getBackDownOptions(context, undefined).map(function (option) { return { ...option, own: option.value }; });
}

function resolveEnter(context, helpers) {
  const { handler, defender } = getPlayers(context);
  const rc = context.ratingContext;
  const edge = getPostEdge(handler, defender, rc);
  const handlerMover = context.floor.byId[handler.id];
  const defenderMover = context.floor.byId[defender.id];
  const frameBefore = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
  spend(helpers.clock, config.ENTER_UNITS);
  const event = pushEvent(helpers.log, "lowPost", handler.id, { kind: "enter", defenderId: defender.id, edge: Math.round(edge * 100) / 100, units: config.ENTER_UNITS });
  event.fromFrameId = frameBefore;
  const ends = getEntryEnds(context, handlerMover, defenderMover, edge);
  const intentions = [
    { id: handler.id, kind: "backDown", to: ends.handlerTo, minSeconds: toSeconds(config.ENTER_UNITS) },
    { id: defender.id, kind: "yield", to: ends.defenderTo, minSeconds: toSeconds(config.ENTER_UNITS) },
  ];
  // The defence's call, from where the men stand after the entry (the floor is still the one before): the doubler goes to the post man's side.
  const without = Math.max(getEnterOption(context).value, ...pass.options(context).map(function (option) { return option.value; }));
  const call = getDoubleCall(context, handler, defender, without, toSeconds(config.ENTER_UNITS));
  if (call !== null) {
    intentions.push({ id: call.doublerId, kind: "double", to: call.end, minSeconds: toSeconds(config.ENTER_UNITS) });
    event.doubledBy = call.doublerId;
    event.doubleGain = Math.round(call.gain * 1000) / 1000;
  }
  const plan = planChoreography(context, intentions);
  event.result = "enter";
  event.moves = writeChoreography(helpers.log, plan);
  applyChoreography(context.floor, plan);
  context.lowPost = { id: handler.id, key: getHexKey(pointToHex(handlerMover)), backedDown: false };
  event.frameId = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
  return followUp(context, helpers, event);
}

function resolveBackDown(context, follow, helpers) {
  const { handler, defender } = getPlayers(context);
  const rc = context.ratingContext;
  const hexes = getPushHexes(context, getPostEdge(handler, defender, rc));
  const handlerMover = context.floor.byId[handler.id];
  const defenderMover = context.floor.byId[defender.id];
  // The event is written after the units are spent, so it and its frame carry the same second (the first frame is the floor before).
  const frameBefore = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
  spend(helpers.clock, config.BACKDOWN_UNITS);
  const event = pushEvent(helpers.log, "lowPost", handler.id, { kind: "backDown", defenderId: defender.id, hexes, follow, units: config.BACKDOWN_UNITS });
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
  const ends = getBackDownEnds(context, handlerMover, defenderMover, hexes, follow);
  const plan = planChoreography(context, [
    { id: handler.id, kind: "backDown", to: ends.handlerTo, minSeconds: toSeconds(config.BACKDOWN_UNITS) },
    { id: defender.id, kind: "yield", to: ends.defenderTo, minSeconds: toSeconds(config.BACKDOWN_UNITS) },
  ]);
  event.result = "backDown";
  event.moves = writeChoreography(helpers.log, plan);
  applyChoreography(context.floor, plan);
  context.lowPost = { id: handler.id, key: getHexKey(pointToHex(handlerMover)), backedDown: true };
  event.frameId = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
  return followUp(context, helpers, event);
}

export const lowPost = {
  id: "lowPost",
  // The card, and a zone it can be run from (the blocks and the rim, data/player/playtypes.js), and the back-down not used yet in this session.
  requires: function (context) {
    const handler = context.offense.byId[context.handlerId];
    const session = getSession(context);
    return handler.loadout !== undefined && handler.loadout.includes("lowPost") && playtypes.lowPost.zones.includes(zoneOf(context.floor.byId[context.handlerId])) && (session === null || !session.backedDown);
  },
  options: getOptions,
  resolve: function (context, optionId, helpers) {
    return optionId === "lowPost:enter" ? resolveEnter(context, helpers) : resolveBackDown(context, optionId === "lowPost:follow", helpers);
  },
  moves: function (result) {
    return result.moves || [];
  },
  events: ["lowPost", "drive", "pass", "turnover", "shot", "rebound"],
};
