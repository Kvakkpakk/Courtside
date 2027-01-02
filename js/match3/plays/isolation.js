import { getSchemeRow } from "../core/schemeRow.js";
import { getContestFeet } from "../movers/contestFeet.js";
import { placeOnHex } from "../hex/hexPlace.js";
import { roll, rollChance } from "../core/rolls.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { getRating } from "../core/ratings.js";
import { spend, toSeconds } from "../core/clock.js";
import { DRIVE_ISOLATION_OFFSET_CHANCE, DRIVE_TARGETS } from "../../../data/match/driveConfig.js";
import * as config from "../../../data/match3/isolationConfig.js";
import * as timeConfig from "../../../data/match3/timeConfig.js";
import { zoneOf } from "../movers/geometry.js";
import { getClearOutIntentions } from "./clearOut.js";
import { getTileAlong } from "../movers/tileAlong.js";
import { HEX_WIDTH_FEET } from "../../../data/match3/hexConfig.js";
import { planChoreography, applyChoreography, writeChoreography } from "../movers/choreography.js";
import { snapshotFloor } from "../movers/moverModel.js";
import { addFrame, pushEvent } from "../events/eventWriter.js";
import { getPlayers } from "../drive/drivePlan.js";
import { getShotKindAt } from "./shotOdds.js";
import { getShotValue } from "./shotWorth.js";
import { getDefendersNow } from "../movers/defendersNow.js";
import { planExpectedDrive } from "../drive/helpChain.js";
import { getBallLossChance, loseBall, followUp } from "./dribbleAction.js";
import { runHandCheckFoul } from "../fouls/playFouls.js";

// Rules (rule-inventory): OUT-19.
// The isolation. The handler needs the isolation card and a
// zone the card can run in. He dribbles for ISOLATION_UNITS and the dribble either works or does not: the chance that it works and the size of what it gives come from his ball
// handling against his defender's perimeter defense (the edge). If it works, a random roll decides what it gave: the defender is knocked off to a side (an offset, which the next
// drive reads from the real floor) or backs off (more separation for the shot). If it does not work, nothing is gained and there is a small risk of losing the ball. After that the
// handler picks again between his shot and his drives (drive-and-kick), with the floor as the isolation left it. His offTheDribble belongs to that shot, not to this.

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

function getEdgeOf(handling, perimeterDefense) {
  return clamp((handling - perimeterDefense + config.EDGE_OFFSET) / config.EDGE_SPAN, 0, config.EDGE_CAP);
}

// The edge of the handler over his defender, 0 to EDGE_CAP.
export function getIsolationEdge(handler, defender, rc) {
  return getEdgeOf(getRating(handler, "ballHandling", rc), getRating(defender, "perimeterDefense", rc));
}

export function getSuccessChance(edge) {
  return config.SUCCESS_MIN + (config.SUCCESS_MAX - config.SUCCESS_MIN) * edge / config.EDGE_CAP;
}

// The tiles the dribble gives at this edge: room, or the push to the side (the scheme's card scale counts).
export function getEffectHexes(edge, scale) {
  return Math.round(config.EFFECT_HEXES_AT_EDGE_ONE * edge * scale);
}

// The risk of losing the ball when the dribble does not work (the rule is in data/match3/dribbleActionConfig.js).
export function getFailTurnoverChance(handler, defender, rc) {
  return getBallLossChance(handler, defender, config.FAIL_TURNOVER_BASE, rc);
}

// The direction from the handler to his defender (toward the basket when they are on the same spot).
function getAwayDirection(handlerMover, defenderMover) {
  const dx = defenderMover.x - handlerMover.x;
  const dy = defenderMover.y - handlerMover.y;
  const length = Math.hypot(dx, dy);
  return { x: length < 0.5 ? 0 : dx / length, y: length < 0.5 ? -1 : dy / length };
}

// Where the defender stands when the dribble knocks him off `hexes` tiles to one side (side -1 or 1) of the line between the two: the one rule of the played offset and of the value.
function getOffsetPoint(context, handlerMover, defenderMover, hexes, side) {
  const away = getAwayDirection(handlerMover, defenderMover);
  return getTileAlong(context, defenderMover, { x: -away.y * side, y: away.x * side }, hexes);
}

// What the best drive is worth with the defender knocked off to either side: the mean over the two sides of the best drive the handler
// has from there, each valued as the drive is at the pick (planExpectedDrive). The defender is moved on the floor for the valuation only and put back; nothing is rolled.
function getOffsetDriveValue(context, handlerMover, defenderMover, hexes) {
  const targets = DRIVE_TARGETS[zoneOf(handlerMover)];
  if (targets === undefined) {
    return 0;
  }
  const sides = Object.keys(targets).filter(function (side) {
    return !context.floor.movers.some(function (mover) { return mover.side === "offense" && mover.id !== handlerMover.id && zoneOf(mover) === targets[side]; });
  });
  const home = { x: defenderMover.x, y: defenderMover.y };
  let total = 0;
  try {
    for (const side of [-1, 1]) {
      const to = getOffsetPoint(context, handlerMover, home, hexes, side);
      placeOnHex(context.floor, defenderMover, to);
      total += Math.max(0, ...sides.map(function (key) { return planExpectedDrive(context, key, undefined).value; }));
    }
  } finally {
    defenderMover.x = home.x;
    defenderMover.y = home.y;
  }
  return total / 2;
}

// What the isolation is worth to the handler: the shot he would have with the room it is expected to give, less the risk of losing the ball; when it works, half the time (the offset
// chance) the defender is knocked off and the handler picks again between his shot and his drives, so that branch is worth the better of the two (the drive from the offset floor). `own` is
// the shot part against a defender of average perimeter defense: the part that is his own, the rest is the defender he has (core/decide.js).
function getOptionOnFloor(context) {
  const { handler, defender } = getPlayers(context);
  const rc = context.ratingContext;
  const mover = context.floor.byId[handler.id];
  const kind = getShotKindAt(mover);
  const defenderMover = context.floor.byId[defender.id];
  const open = getContestFeet(defenderMover, mover);
  const defenders = getDefendersNow(context);
  const worth = function (extraFeet) {
    return getShotValue(handler, kind, { defenderDistance: open + extraFeet, defender, defenders, caught: false, place: mover }, context);
  };
  const risk = getFailTurnoverChance(handler, defender, rc);
  const scale = getSchemeRow(context).cardFeetScale;
  const valueAt = function (edge) {
    const chance = getSuccessChance(edge);
    return (1 - (1 - chance) * risk) * worth(chance * getEffectHexes(edge, scale) * HEX_WIDTH_FEET);
  };
  const edge = getIsolationEdge(handler, defender, rc);
  const chance = getSuccessChance(edge);
  const hexes = getEffectHexes(edge, scale);
  const shotOnly = valueAt(edge);
  const offsetBranch = Math.max(worth(0), getOffsetDriveValue(context, mover, defenderMover, hexes));
  const worked = DRIVE_ISOLATION_OFFSET_CHANCE * offsetBranch + (1 - DRIVE_ISOLATION_OFFSET_CHANCE) * worth(hexes * HEX_WIDTH_FEET);
  const value = Math.max(shotOnly, (1 - (1 - chance) * risk) * (chance * worked + (1 - chance) * worth(0)));
  const own = Math.max(value, valueAt(getEdgeOf(getRating(handler, "ballHandling", rc), config.OWN_DEFENDER_RATING)));
  return { id: "isolation", value, own, cost: config.ISOLATION_UNITS + timeConfig.SHOT_UNITS, detail: { edge: Math.round(edge * 100) / 100, chance: Math.round(chance * 1000) / 1000, hexes, shotOnly: Math.round(shotOnly * 1000) / 1000 } };
}

// The isolation as the handler sees it: the floor as the clear-out leaves it (the teammates inside the clear-out distance and their defenders moved to where they end), because the help the
// clear-out takes away is part of what the dribble is worth. The men are moved on the floor for the valuation only and put back; nothing is rolled.
function getOption(context) {
  const plan = planChoreography(context, getClearOutIntentions(context, context.handlerId, toSeconds(config.ISOLATION_UNITS)));
  const homes = plan.moves.map(function (move) { return { mover: context.floor.byId[move.id], x: context.floor.byId[move.id].x, y: context.floor.byId[move.id].y }; });
  try {
    for (const move of plan.moves) {
      context.floor.byId[move.id].x = move.to.x;
      context.floor.byId[move.id].y = move.to.y;
    }
    return getOptionOnFloor(context);
  } finally {
    for (const home of homes) {
      home.mover.x = home.x;
      home.mover.y = home.y;
    }
  }
}

// Where the defender ends up: sideways of the line between the two (an offset, on the side of a named roll) or straight back from the handler (room).
function getEffectPoint(context, handlerMover, defenderMover, hexes, offset) {
  let side = 0;
  if (offset) {
    context.step += 1;
    side = roll(context.seed, context.possession, ROLL_NAMES.ISO_SIDE, handlerMover.id, context.step) < 0.5 ? -1 : 1;
  }
  const point = offset ? getOffsetPoint(context, handlerMover, defenderMover, hexes, side) : getTileAlong(context, defenderMover, getAwayDirection(handlerMover, defenderMover), hexes);
  return { point, side };
}

// The dribble worked: the defender is knocked off to a side or backs off. Writes the result fields of the isolation event and returns the defender's move.
function getEffectIntention(context, event, handlerMover, defender, hexes) {
  context.step += 1;
  const offset = rollChance(context.seed, context.possession, ROLL_NAMES.ISO_BRANCH, handlerMover.id, DRIVE_ISOLATION_OFFSET_CHANCE, context.step);
  const defenderMover = context.floor.byId[defender.id];
  const { point, side } = getEffectPoint(context, handlerMover, defenderMover, hexes, offset);
  event.result = offset ? "offset" : "open";
  if (offset) {
    event.side = side;
  }
  return { id: defender.id, kind: offset ? "offBalance" : "backOff", to: point, minSeconds: toSeconds(config.ISOLATION_UNITS) };
}

// Plans and plays the moves of the dribble together: the teammates' clear-out with their defenders, and the handler's defender when the dribble worked.
function playMoves(context, event, intentions) {
  const plan = planChoreography(context, intentions);
  event.moves = writeChoreography(context.log, plan);
  applyChoreography(context.floor, plan);
}

function resolve(context, optionId, helpers) {
  const { handler, defender } = getPlayers(context);
  const rc = context.ratingContext;
  const edge = getIsolationEdge(handler, defender, rc);
  const chance = getSuccessChance(edge);
  const handlerMover = context.floor.byId[handler.id];
  // The event is written after the units are spent, so it and its frame carry the same second (the first frame is the floor before).
  const frameBefore = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
  spend(helpers.clock, config.ISOLATION_UNITS);
  const event = pushEvent(helpers.log, "isolation", handler.id, { defenderId: defender.id, edge: Math.round(edge * 100) / 100, chance: Math.round(chance * 1000) / 1000, units: config.ISOLATION_UNITS });
  event.fromFrameId = frameBefore;
  context.step += 1;
  const worked = rollChance(context.seed, context.possession, ROLL_NAMES.ISO_SUCCESS, handler.id, chance, context.step);
  const intentions = getClearOutIntentions(context, handler.id, toSeconds(config.ISOLATION_UNITS));
  if (worked) {
    intentions.push(getEffectIntention(context, event, handlerMover, defender, getEffectHexes(edge, getSchemeRow(context).cardFeetScale)));
  } else {
    event.result = "failed";
  }
  playMoves(context, event, intentions);
  event.frameId = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
  const checked = runHandCheckFoul(context, helpers, defender, handler.id);
  if (checked !== null) {
    return checked;
  }
  const lost = worked ? null : loseBall(context, helpers, handler, defender, getFailTurnoverChance(handler, defender, rc));
  return lost === null ? followUp(context, helpers, event) : lost;
}

export const isolation = {
  id: "isolation",
  // The card, and a zone it can be run from.
  requires: function (context) {
    const handler = context.offense.byId[context.handlerId];
    return handler.loadout !== undefined && handler.loadout.includes("isolation") && config.ISOLATION_ZONES.includes(zoneOf(context.floor.byId[context.handlerId]));
  },
  options: function (context) {
    return [getOption(context)];
  },
  resolve,
  moves: function (result) {
    return result.moves || [];
  },
  events: ["isolation", "drive", "pass", "turnover", "shot", "rebound"],
};
