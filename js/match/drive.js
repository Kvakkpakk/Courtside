import { zones } from "../../data/match/zones.js";
import { getStepFeet } from "./defense.js";
import { clamp } from "../shared/utils.js";
import * as config from "../../data/match/driveConfig.js";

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

// True if a handler in this zone can drive.
export function canDriveFrom(zoneId) {
  return config.DRIVE_TARGETS[zoneId] !== undefined;
}

// One drive step for the handler: where he ends up, how open he is and where his defender is afterwards. Nothing changes.
// context needs zoneOf, defenders, matchup and offense.playersById. Returns null if he cannot drive from his zone.
export function resolveDriveStep(context, handlerId) {
  const fromZone = context.zoneOf[handlerId];
  const targets = config.DRIVE_TARGETS[fromZone];
  if (targets === undefined) {
    return null;
  }
  const handler = context.offense.playersById[handlerId];
  const defenderPlayer = context.matchup[handlerId];
  const defender = context.defenders.find(function (entry) {
    return entry.manId === handlerId;
  });
  const from = zones[fromZone];
  const read = readDefender(from, defender);

  const beaten = read.along <= config.DRIVE_BEATEN_ALONG_FEET;
  const clearness = clamp(Math.abs(read.across) / config.DRIVE_CLEAR_ACROSS_FEET, 0, 1);

  // The side he drives to is the one away from his defender. A beaten defender is behind him, so he goes straight.
  let side = "center";
  if (!beaten && clearness >= 1) {
    side = read.across > 0 ? "left" : "right";
  }
  const targetZone = targets[side] === undefined ? targets.center : targets[side];

  let feet;
  if (beaten) {
    feet = config.DRIVE_BEATEN_BASE_FEET + Math.min(-read.along, config.DRIVE_BEATEN_EXTRA_MAX_FEET);
  } else {
    feet = config.DRIVE_OFFSET_FEET * clearness - config.DRIVE_BLOCK_FEET * (1 - clearness);
  }
  const handlerBurst = (rating(handler.speed) + rating(handler.lateralQuickness)) / 2;
  const defenderBurst = (rating(defenderPlayer.speed) + rating(defenderPlayer.lateralQuickness)) / 2;
  const handlerSkill = (rating(handler.offTheDribble) + rating(handler.ballHandling)) / 2;
  feet += (handlerBurst - defenderBurst) * config.DRIVE_BURST_FEET_PER_RATING;
  feet += (handlerSkill - rating(defenderPlayer.perimeterDefense)) * config.DRIVE_SKILL_FEET_PER_RATING;
  if (beaten) {
    feet -= getStepFeet(defenderPlayer, true) * config.DRIVE_STEP_COST * config.DRIVE_RECOVER_SHARE;
  }
  const separation = clamp(feet, 0, config.DRIVE_MAX_FEET);

  // The defender ends up behind the handler (on the way back to where the handler came from), the separation away.
  const to = zones[targetZone];
  const back = Math.hypot(from.x - to.x, from.y - to.y);
  const backX = back === 0 ? 0 : (from.x - to.x) / back;
  const backY = back === 0 ? 1 : (from.y - to.y) / back;
  return {
    fromZone,
    targetZone,
    side,
    beaten,
    separation,
    defenderPoint: { x: to.x + backX * separation, y: to.y + backY * separation },
  };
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
    return { ...defender, x: point.x - axes.along.x * gapFeet, y: point.y - axes.along.y * gapFeet, sagging: false };
  });
}
