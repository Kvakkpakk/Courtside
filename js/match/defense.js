import { sets } from "../../data/match/sets.js";
import { zones } from "../../data/match/zones.js";
import { SAG_THREE_POINT_BELOW, SAG_ZONES, DEFENDER_SPEED_FEET } from "../../data/match/defenseConfig.js";

// Defenders carry a position in feet and move toward where they should be, a limited distance per action.
// A defender is { manId, x, y, sagging }. The default is man-to-man: he should stand in his man's zone,
// unless his man is a poor shooter on the three-point line (and not the ball handler), then he sags.

// The zone a defender should be in, and whether that is a sag.
function getTarget(attacker, ballHandlerId) {
  const sagZone = SAG_ZONES[attacker.zone];
  const sags =
    sagZone !== undefined &&
    attacker.id !== ballHandlerId &&
    zones[attacker.zone].shotType === "threePoint" &&
    attacker.threePoint < SAG_THREE_POINT_BELOW;

  return { zone: sags ? sagZone : attacker.zone, sagging: sags };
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
export function createDefenders(attackers, ballHandlerId) {
  return attackers.map(function (attacker) {
    const target = getTarget(attacker, ballHandlerId);
    return { manId: attacker.id, x: zones[target.zone].x, y: zones[target.zone].y, sagging: target.sagging };
  });
}

// After an action: every defender moves up to DEFENDER_SPEED_FEET toward where he should be now.
// Call it when the ball handler changes (a pass) so closeouts and sags follow the ball.
// Returns new defenders and leaves the old ones unchanged.
export function advanceDefenders(defenders, attackers, ballHandlerId) {
  return defenders.map(function (defender) {
    const attacker = attackers.find(function (entry) {
      return entry.id === defender.manId;
    });
    const target = getTarget(attacker, ballHandlerId);
    const goal = zones[target.zone];

    const dx = goal.x - defender.x;
    const dy = goal.y - defender.y;
    const distance = Math.hypot(dx, dy);
    const step = Math.min(distance, DEFENDER_SPEED_FEET);
    const scale = distance === 0 ? 0 : step / distance;

    return { manId: defender.manId, x: defender.x + dx * scale, y: defender.y + dy * scale, sagging: target.sagging };
  });
}

// How far a defender is from his man, in feet. 0 means right on him, larger means more open.
export function getDistanceFromMan(defender, attackers) {
  const attacker = attackers.find(function (entry) {
    return entry.id === defender.manId;
  });
  return Math.hypot(defender.x - zones[attacker.zone].x, defender.y - zones[attacker.zone].y);
}
