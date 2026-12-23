import { zones } from "../../data/match/zones.js";
import { getStepFeet } from "./defense.js";
import { clamp } from "../shared/utils.js";
import * as config from "../../data/match/helpConfig.js";

// Help defense on drives: who helps, where he goes, and what his defensive IQ does to the call.
// A defender who helps is { manId, x, y, sagging: false, helping: true }. advanceDefenders builds new defenders
// without the flag, so he counts as helping only until the next pass.

const RIM = zones.rim;

// The spot a helper goes to for a handler standing at this point: HELP_AIM_FEET toward the rim, or the rim.
function getAim(point) {
  const length = Math.hypot(RIM.x - point.x, RIM.y - point.y);
  const feet = Math.min(config.HELP_AIM_FEET, length);
  if (length === 0) {
    return { x: point.x, y: point.y };
  }
  return { x: point.x + ((RIM.x - point.x) / length) * feet, y: point.y + ((RIM.y - point.y) / length) * feet };
}

// The defender who helps, or null if nobody is close enough. It is the off-ball defender nearest to the spot.
// Returns { manId, x, y }: the helper and where he stands after the step (as far as his speed lets him go).
export function findHelper(context, handlerId) {
  const aim = getAim(zones[context.zoneOf[handlerId]]);
  let best = null;
  let bestDistance = config.HELP_MAX_FEET * context.scheme.helpReachScale;
  for (const defender of context.defenders) {
    if (defender.manId === handlerId) {
      continue;
    }
    const distance = Math.hypot(aim.x - defender.x, aim.y - defender.y);
    if (distance <= bestDistance) {
      best = defender;
      bestDistance = distance;
    }
  }
  if (best === null) {
    return null;
  }
  const reach = getStepFeet(context.matchup[best.manId], false) * config.HELP_STEP_SHARE;
  const scale = bestDistance === 0 ? 0 : Math.min(1, reach / bestDistance);
  return { manId: best.manId, x: best.x + (aim.x - best.x) * scale, y: best.y + (aim.y - best.y) * scale };
}

// The defenders after the help: the helper has moved and is flagged. Leaves the old list unchanged.
export function applyHelp(defenders, help) {
  return defenders.map(function (defender) {
    return defender.manId === help.manId ? { manId: defender.manId, x: help.x, y: help.y, sagging: false, helping: true } : defender;
  });
}

// The chance the helper makes the right call, from his defensive IQ.
export function getRightCallChance(helperPlayer) {
  const iq = helperPlayer === undefined || helperPlayer.defensiveIQ === undefined ? config.HELP_IQ_REFERENCE_RATING : helperPlayer.defensiveIQ;
  const chance = config.HELP_IQ_BASE_CHANCE + (iq - config.HELP_IQ_REFERENCE_RATING) * config.HELP_IQ_PER_RATING;
  return clamp(chance, config.HELP_IQ_MIN_CHANCE, config.HELP_IQ_MAX_CHANCE);
}

// How much a helper close to the shooter lowers his shot chance (a number to subtract, 0 if nobody helps or he is too far).
// defenders: the list with the helper flagged, point: the shooter's spot, matchup: { attackerId: the player who defends him }.
export function getHelpContestPenalty(defenders, point, shooterId, matchup, kind) {
  const statName = kind === "rim" ? "rimProtection" : kind === "post" ? "postDefense" : "perimeterDefense";
  let penalty = 0;
  for (const defender of defenders) {
    if (defender.helping !== true || defender.manId === shooterId) {
      continue;
    }
    const closeness = 1 - Math.hypot(defender.x - point.x, defender.y - point.y) / config.HELP_CONTEST_FEET;
    if (closeness <= 0) {
      continue;
    }
    const rating = matchup[defender.manId][statName];
    const factor = clamp(rating / config.HELP_CONTEST_REFERENCE_RATING, config.HELP_CONTEST_MIN_FACTOR, config.HELP_CONTEST_MAX_FACTOR);
    penalty = Math.max(penalty, config.HELP_CONTEST_MAX * closeness * factor);
  }
  return penalty;
}

// The rotation after a help: the defender (not the handler's, not the helper) nearest to the helper's open man, within
// HELP_ROTATE_MAX_FEET of him, or null. Returns { manId: the rotator's own man, openManId, x, y } with x and y where the rotator
// stands after a closing-out step toward the open man. state needs defenders, matchup and attackers.
export function findRotator(state, helpManId, handlerId) {
  const openAttacker = state.attackers.find(function (attacker) {
    return attacker.id === helpManId;
  });
  const open = zones[openAttacker.zone];
  let best = null;
  let bestDistance = config.HELP_ROTATE_MAX_FEET;
  for (const defender of state.defenders) {
    if (defender.manId === handlerId || defender.manId === helpManId) {
      continue;
    }
    const distance = Math.hypot(open.x - defender.x, open.y - defender.y);
    if (distance <= bestDistance) {
      best = defender;
      bestDistance = distance;
    }
  }
  if (best === null) {
    return null;
  }
  const reach = getStepFeet(state.matchup[best.manId], true) * config.HELP_ROTATE_STEP_SHARE;
  const scale = bestDistance === 0 ? 0 : Math.min(1, reach / bestDistance);
  return { manId: best.manId, openManId: helpManId, x: best.x + (open.x - best.x) * scale, y: best.y + (open.y - best.y) * scale };
}

// The defenders and the matchup after the rotation: the rotator covers the open man (at his new spot), and the helper, who stays
// where he is, now has the rotator's man. Leaves the old defenders and matchup unchanged.
export function applyRotation(state, rotation) {
  const rotator = state.matchup[rotation.manId];
  const helper = state.matchup[rotation.openManId];
  const defenders = state.defenders.map(function (defender) {
    if (defender.manId === rotation.openManId) {
      return { manId: defender.manId, x: rotation.x, y: rotation.y, sagging: false, rotating: true };
    }
    if (defender.manId === rotation.manId) {
      const helperEntry = state.defenders.find(function (entry) {
        return entry.manId === rotation.openManId;
      });
      return { manId: defender.manId, x: helperEntry.x, y: helperEntry.y, sagging: false, helping: true };
    }
    return defender;
  });
  return { defenders, matchup: { ...state.matchup, [rotation.openManId]: rotator, [rotation.manId]: helper } };
}
