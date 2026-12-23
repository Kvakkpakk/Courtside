import { sets } from "../../data/match/sets.js";
import { zones } from "../../data/match/zones.js";
import { getZoneDistance } from "./zoneMap.js";
import { schemes, defaultSchemeId } from "../../data/match/schemes.js";
import {
  SAG_ZONES,
  DEFENDER_SPEED_FEET,
  SPEED_REFERENCE_RATING,
  FEET_PER_SPEED_RATING,
  DEFENDER_MIN_STEP_FEET,
  LATERAL_QUICKNESS_REFERENCE_RATING,
  FEET_PER_LATERAL_QUICKNESS_RATING,
  GAP_FEET_BY_ZONE_DISTANCE,
  GAP_SHOOTER_REFERENCE_RATING,
  GAP_PER_SHOOTER_RATING,
  GAP_MIN_FACTOR,
  GAP_MAX_FACTOR,
  GAP_MIN_FEET_FROM_RIM,
} from "../../data/match/defenseConfig.js";

// Defenders carry a position in feet and move toward where they should be, a limited distance per action.
// A defender is { manId, x, y, sagging }. The default is man-to-man: he should stand in his man's zone,
// unless his man is a poor shooter on the three-point line (and not the ball handler), then he sags.

// Where a defender should be: { x, y, sagging, gap }. He stands in his man's zone, unless his man is a poor shooter on the
// three-point line (and not the ball handler): then he sags. Otherwise a defender away from the ball stands in the gap,
// a few feet from his man toward the rim.
function getTarget(attacker, ballHandlerId, attackers, scheme = schemes[defaultSchemeId]) {
  const sagZone = SAG_ZONES[attacker.zone];
  const sags =
    sagZone !== undefined &&
    attacker.id !== ballHandlerId &&
    zones[attacker.zone].shotType === "threePoint" &&
    attacker.threePoint < scheme.sagBelow;
  if (sags) {
    return { x: zones[sagZone].x, y: zones[sagZone].y, sagging: true, gap: false };
  }

  const point = zones[attacker.zone];
  const handler = attackers.find(function (entry) {
    return entry.id === ballHandlerId;
  });
  if (attacker.id === ballHandlerId || handler === undefined) {
    return { x: point.x, y: point.y, sagging: false, gap: false };
  }
  const threat = Math.min(GAP_MAX_FACTOR, Math.max(GAP_MIN_FACTOR, 1 - (attacker.threePoint - GAP_SHOOTER_REFERENCE_RATING) * GAP_PER_SHOOTER_RATING));
  const toRim = Math.hypot(zones.rim.x - point.x, zones.rim.y - point.y);
  const feet = Math.min(GAP_FEET_BY_ZONE_DISTANCE[getZoneDistance(attacker.zone, handler.zone)] * threat * scheme.gapScale, Math.max(0, toRim - GAP_MIN_FEET_FROM_RIM));
  if (feet <= 0 || toRim === 0) {
    return { x: point.x, y: point.y, sagging: false, gap: false };
  }
  return { x: point.x + ((zones.rim.x - point.x) / toRim) * feet, y: point.y + ((zones.rim.y - point.y) / toRim) * feet, sagging: false, gap: true };
}

// The five attackers of a set with their zones and shooting, from an assignment and the players by id.
// This is also the "attackers" input of the other functions: [{ id, zone, threePoint }].
export function getAttackers(setId, assignment, playersById) {
  return assignment.map(function (playerId, slotIndex) {
    return {
      id: playerId,
      zone: sets[setId].slots[slotIndex].zone,
      threePoint: playersById[playerId].threePoint,
    };
  });
}

// The start of a possession: every defender is where he should be.
export function createDefenders(attackers, ballHandlerId, scheme) {
  return attackers.map(function (attacker) {
    const target = getTarget(attacker, ballHandlerId, attackers, scheme);
    return { manId: attacker.id, x: target.x, y: target.y, sagging: target.sagging, gap: target.gap };
  });
}

// How many feet a defender can move in one action. defenderPlayer is the player who defends (his speed sets the distance).
// closingOut is true for the defender of the man who just got the ball: his lateral quickness adds to it.
// Without a player, or for a player with no speed, it is the flat DEFENDER_SPEED_FEET.
export function getStepFeet(defenderPlayer, closingOut) {
  if (defenderPlayer === undefined || defenderPlayer.speed === undefined) {
    return DEFENDER_SPEED_FEET;
  }
  let feet = DEFENDER_SPEED_FEET + (defenderPlayer.speed - SPEED_REFERENCE_RATING) * FEET_PER_SPEED_RATING;
  if (closingOut && defenderPlayer.lateralQuickness !== undefined) {
    feet += (defenderPlayer.lateralQuickness - LATERAL_QUICKNESS_REFERENCE_RATING) * FEET_PER_LATERAL_QUICKNESS_RATING;
  }
  return Math.max(DEFENDER_MIN_STEP_FEET, feet);
}

// After an action: every defender moves toward where he should be now, as far as his speed lets him.
// Call it when the ball handler changes (a pass) so closeouts and sags follow the ball.
// defenderPlayers is { attackerId: the player who defends him } (the matchup). Leave it out for the flat distance.
// Returns new defenders and leaves the old ones unchanged.
export function advanceDefenders(defenders, attackers, ballHandlerId, defenderPlayers = {}, scheme) {
  return defenders.map(function (defender) {
    const attacker = attackers.find(function (entry) {
      return entry.id === defender.manId;
    });
    const goal = getTarget(attacker, ballHandlerId, attackers, scheme);

    const dx = goal.x - defender.x;
    const dy = goal.y - defender.y;
    const distance = Math.hypot(dx, dy);
    const closingOut = !goal.sagging && attacker.id === ballHandlerId;
    const step = Math.min(distance, getStepFeet(defenderPlayers[defender.manId], closingOut));
    const scale = distance === 0 ? 0 : step / distance;

    return { manId: defender.manId, x: defender.x + dx * scale, y: defender.y + dy * scale, sagging: goal.sagging, gap: goal.gap };
  });
}

// How far a defender is from his man, in feet. 0 means right on him, larger means more open.
export function getDistanceFromMan(defender, attackers) {
  const attacker = attackers.find(function (entry) {
    return entry.id === defender.manId;
  });
  return Math.hypot(defender.x - zones[attacker.zone].x, defender.y - zones[attacker.zone].y);
}
