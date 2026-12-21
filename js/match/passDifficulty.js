import { getZoneDistance } from "./zoneMap.js";
import { getLaneDefenders } from "./lane.js";
import { zones } from "../../data/match/zones.js";
import { LANE_DIFFICULTY_WEIGHT, PASSER_PRESSURE_WEIGHT, PASSER_PRESSURE_RADIUS_FEET, DIFFICULTY_LABELS } from "../../data/match/passConfig.js";

// Ball pressure: how much the passer's own defender bothers him, from 0 (open) to 1 (right on him).
function getPassPressure(fromZone, defenders, passerId) {
  const defender = defenders.find(function (entry) {
    return entry.manId === passerId;
  });
  if (defender === undefined) {
    return 0;
  }
  const distance = Math.hypot(defender.x - zones[fromZone].x, defender.y - zones[fromZone].y);
  return Math.max(0, 1 - distance / PASSER_PRESSURE_RADIUS_FEET);
}

// How hard a pass is to complete: a longer pass is harder, and so is a pass through defenders
// or a pass under ball pressure.
// The passing stat will be tested against this number later.
// defenders: [{ manId, x, y }] from createDefenders or advanceDefenders. passerId leaves out the passer's own defender.
export function getPassDifficulty(fromZone, toZone, defenders, passerId) {
  const distance = getZoneDistance(fromZone, toZone);
  const laneEffect = getLaneDefenders(fromZone, toZone, defenders, passerId) * LANE_DIFFICULTY_WEIGHT;
  const pressureEffect = getPassPressure(fromZone, defenders, passerId) * PASSER_PRESSURE_WEIGHT;
  return distance + laneEffect + pressureEffect;
}

// The label shown at the confirm step, such as "Easy pass" or "Tight window".
export function getPassDifficultyLabel(fromZone, toZone, defenders, passerId) {
  const difficulty = getPassDifficulty(fromZone, toZone, defenders, passerId);
  for (const entry of DIFFICULTY_LABELS) {
    if (difficulty < entry.limit) {
      return entry.label;
    }
  }
  return DIFFICULTY_LABELS[DIFFICULTY_LABELS.length - 1].label;
}
