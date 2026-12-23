import { zones } from "../../data/match/zones.js";
import { getStepFeet } from "./defense.js";
import { clamp } from "../shared/utils.js";
import * as config from "../../data/match/driveConfig.js";
import * as weightConfig from "../../data/match/weightConfig.js";
import { getStatValue } from "../generation/size.js";
import { getRaceSeconds, getTopSpeed } from "./race.js";

const RIM = zones.rim;

function rating(value) {
  return value === undefined ? config.DRIVE_DEFAULT_RATING : value;
}

// The unit vector from a point toward the rim, and the unit vector across it (positive toward larger x).
function getAxes(point) {
  const length = Math.hypot(RIM.x - point.x, RIM.y - point.y);
  const along = length === 0 ? { x: 0, y: -1 } : { x: (RIM.x - point.x) / length, y: (RIM.y - point.y) / length };
  return { along, across: { x: -along.y, y: along.x } };
}

// Where a defender stands against the line from the handler to the rim: { along, across } in feet.
export function readDefender(handlerPoint, defenderPoint) {
  const axes = getAxes(handlerPoint);
  const dx = defenderPoint.x - handlerPoint.x;
  const dy = defenderPoint.y - handlerPoint.y;
  return {
    along: dx * axes.along.x + dy * axes.along.y,
    across: dx * axes.across.x + dy * axes.across.y,
  };
}

// The feet the handler gains over his defender on a step of this length: a race (see race.js), where the defender has to change direction.
// Quickness decides a short step and speed a longer one (Ola). Measured against two average players, so an equal pair gains nothing
// and the other drive numbers (DRIVE_OFFSET_FEET and so on) keep their meaning.
const REFERENCE_PLAYER = { speed: config.DRIVE_DEFAULT_RATING, lateralQuickness: config.DRIVE_DEFAULT_RATING };
function getBurstFeet(handler, defenderPlayer, stepFeet) {
  const ahead = getRaceSeconds(defenderPlayer, stepFeet, true) - getRaceSeconds(handler, stepFeet, false);
  const aheadEqual = getRaceSeconds(REFERENCE_PLAYER, stepFeet, true) - getRaceSeconds(REFERENCE_PLAYER, stepFeet, false);
  return (ahead - aheadEqual) * getTopSpeed(handler) * config.DRIVE_RACE_SEPARATION_SHARE;
}

// True if a handler in this zone can drive.
export function canDriveFrom(zoneId) {
  return config.DRIVE_TARGETS[zoneId] !== undefined;
}

// The ways the handler can take one drive step from where he is, one for each side his zone allows (left, center, right),
// each { fromZone, targetZone, side, beaten, separation, defenderPoint }: where he ends up, how open he is and where his
// defender is afterwards. A zone with a teammate in it is not a way (Ola: you cannot drive into a zone where a teammate is), unless he is the screener of a pick and roll.
// Nothing changes. context needs zoneOf, defenders, matchup and offense.playersById. The list is empty if he cannot drive.
export function getDriveSteps(context, handlerId) {
  const fromZone = context.zoneOf[handlerId];
  const targets = config.DRIVE_TARGETS[fromZone];
  if (targets === undefined) {
    return [];
  }
  const handler = context.offense.playersById[handlerId];
  const defenderPlayer = context.matchup[handlerId];
  const defender = context.defenders.find(function (entry) {
    return entry.manId === handlerId;
  });
  const from = zones[fromZone];
  const read = readDefender(from, defender);
  // A defender standing on his man is in a guarding stance: a step in front of the handler, not on top of him.
  if (Math.hypot(defender.x - from.x, defender.y - from.y) < config.DRIVE_GUARD_RANGE_FEET) {
    read.along += config.DRIVE_GUARD_FEET;
  }
  const beaten = read.along <= config.DRIVE_BEATEN_ALONG_FEET;

  let ratingFeet;
  if (config.DRIVE_POST_ZONES.includes(fromZone)) {
    // Weight is one more part of each post rating (weightConfig.js), left out for a player without a weight.
    const handlerWeight = handler.weight === undefined ? 0 : weightConfig.POST_WEIGHT_PART;
    const defenderWeight = defenderPlayer.weight === undefined ? 0 : weightConfig.POST_WEIGHT_PART;
    const handlerPost = (rating(handler.speed) + rating(handler.lateralQuickness) + rating(handler.strength) + rating(handler.postControl) + handlerWeight * rating(getStatValue(handler, "weight"))) / (4 + handlerWeight);
    const defenderPost = (rating(defenderPlayer.postDefense) + rating(defenderPlayer.strength) + defenderWeight * rating(getStatValue(defenderPlayer, "weight"))) / (2 + defenderWeight);
    ratingFeet = (handlerPost - defenderPost) * config.DRIVE_POST_FEET_PER_RATING;
  } else {
    const handlerSkill = rating(handler.ballHandling);
    ratingFeet = (handlerSkill - rating(defenderPlayer.perimeterDefense)) * config.DRIVE_SKILL_FEET_PER_RATING;
  }

  const steps = [];
  for (const side of Object.keys(targets)) {
    const targetZone = targets[side];
    // The screener of a pick and roll is the exception: the handler can drive into his zone.
    const screenerId = context.pickAndRoll === null || context.pickAndRoll === undefined ? null : context.pickAndRoll.screenerId;
    const occupied = Object.keys(context.zoneOf).some(function (id) {
      return id !== handlerId && id !== screenerId && context.zoneOf[id] === targetZone;
    });
    if (occupied) {
      continue;
    }
    // How clear the lane to that side is: a defender off to one side leaves the other side open (left is smaller x,
    // so a defender at positive across leaves the left open). The center is only clear as far as he is off the line.
    let clearness = clamp(Math.abs(read.across) / config.DRIVE_CLEAR_ACROSS_FEET, 0, 1);
    if (side === "left") {
      clearness = clamp(read.across / config.DRIVE_CLEAR_ACROSS_FEET, 0, 1);
    } else if (side === "right") {
      clearness = clamp(-read.across / config.DRIVE_CLEAR_ACROSS_FEET, 0, 1);
    }

    let feet;
    if (config.DRIVE_POST_ZONES.includes(fromZone)) {
      feet = config.DRIVE_POST_BASE_FEET + config.DRIVE_POST_OFFSET_FEET * clearness;
    } else if (beaten) {
      feet = config.DRIVE_BEATEN_BASE_FEET + Math.min(-read.along, config.DRIVE_BEATEN_EXTRA_MAX_FEET);
    } else {
      feet = config.DRIVE_OFFSET_FEET * clearness - config.DRIVE_BLOCK_FEET * (1 - clearness);
    }
    feet += ratingFeet;
    if (!config.DRIVE_POST_ZONES.includes(fromZone)) {
      feet += getBurstFeet(handler, defenderPlayer, Math.hypot(zones[fromZone].x - zones[targetZone].x, zones[fromZone].y - zones[targetZone].y));
    }
    if (beaten && !config.DRIVE_POST_ZONES.includes(fromZone)) {
      feet -= getStepFeet(defenderPlayer, true) * config.DRIVE_STEP_COST * config.DRIVE_RECOVER_SHARE;
    }
    const separation = clamp(feet, 0, config.DRIVE_MAX_FEET);
    const stopChance = feet < 0 ? clamp(-feet / config.DRIVE_STOP_FEET, 0, config.DRIVE_STOP_MAX_CHANCE) : 0;

    // The defender ends up behind the handler (on the way back to where the handler came from), the separation away.
    const to = zones[targetZone];
    const back = Math.hypot(from.x - to.x, from.y - to.y);
    const backX = back === 0 ? 0 : (from.x - to.x) / back;
    const backY = back === 0 ? 1 : (from.y - to.y) / back;
    steps.push({
      fromZone,
      targetZone,
      side,
      beaten,
      separation,
      stopChance,
      defenderPoint: { x: to.x + backX * separation, y: to.y + backY * separation },
    });
  }
  return steps;
}

// The defenders with the handler's defender pushed sideways by this many feet (side -1 is toward smaller x, 1 toward larger x).
// An isolation that works leaves the defender off balance, so the next drive reads an offset.
export function offsetDefender(defenders, handlerId, feet, side) {
  return defenders.map(function (defender) {
    return defender.manId === handlerId ? { ...defender, x: defender.x + side * feet } : defender;
  });
}

// The chance that the handler sees a lane (each lane in turn, best first), from his onBallIQ (his decision making).
export function getReadChance(handler) {
  const iq = handler.onBallIQ === undefined ? config.DRIVE_READ_REFERENCE_RATING : handler.onBallIQ;
  const chance = config.DRIVE_READ_BASE_CHANCE + (iq - config.DRIVE_READ_REFERENCE_RATING) * config.DRIVE_READ_PER_RATING;
  return clamp(chance, config.DRIVE_READ_MIN_CHANCE, config.DRIVE_READ_MAX_CHANCE);
}

// A copy of the context with the handler on the other end of the drive step and his defender where the step left him.
// The handler's earlier separation is gone, and the step costs DRIVE_STEP_COST actions.
export function applyDriveStep(context, handlerId, step) {
  const zoneOf = { ...context.zoneOf, [handlerId]: step.targetZone };
  const bonusFeet = { ...context.bonusFeet, [handlerId]: 0 };
  return {
    ...context,
    zoneOf,
    bonusFeet,
    caught: false,
    lastPasserId: null,
    actionsLeft: context.actionsLeft - config.DRIVE_STEP_COST,
    attackers: context.attackers.map(function (attacker) {
      return attacker.id === handlerId ? { ...attacker, zone: step.targetZone } : attacker;
    }),
    defenders: context.defenders.map(function (defender) {
      return defender.manId === handlerId ? { ...defender, x: step.defenderPoint.x, y: step.defenderPoint.y, sagging: false } : defender;
    }),
  };
}

// The handler's defender after a screen: he trails behind the handler by gapFeet, on the side away from the rim.
// Returns the new defenders list.
export function displaceDefender(defenders, handlerId, handlerZoneId, gapFeet) {
  const point = zones[handlerZoneId];
  const axes = getAxes(point);
  return defenders.map(function (defender) {
    if (defender.manId !== handlerId) {
      return defender;
    }
    // The screen puts him behind the handler by the gap, but any sideways offset he already has (a missed gamble) stays.
    const across = (defender.x - point.x) * axes.across.x + (defender.y - point.y) * axes.across.y;
    return { ...defender, x: point.x - axes.along.x * gapFeet + axes.across.x * across, y: point.y - axes.along.y * gapFeet + axes.across.y * across, sagging: false };
  });
}
