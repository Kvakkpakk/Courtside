import { getZoneDistance } from "./zoneMap.js";
import { zones } from "../../data/match/zones.js";
import { CONGESTION_DIFFICULTY_WEIGHT, DIFFICULTY_LABELS } from "../../data/match/passConfig.js";

// How hard a pass is to complete: a longer pass is harder, and so is a pass into a busy zone.
// The passing stat will be tested against this number later.
export function getPassDifficulty(fromZone, toZone) {
  const distance = getZoneDistance(fromZone, toZone);
  return distance + zones[toZone].congestion * CONGESTION_DIFFICULTY_WEIGHT;
}

// The label shown at the confirm step, such as "Easy pass" or "Tight window".
export function getPassDifficultyLabel(fromZone, toZone) {
  const difficulty = getPassDifficulty(fromZone, toZone);
  for (const entry of DIFFICULTY_LABELS) {
    if (difficulty < entry.limit) {
      return entry.label;
    }
  }
  return DIFFICULTY_LABELS[DIFFICULTY_LABELS.length - 1].label;
}
