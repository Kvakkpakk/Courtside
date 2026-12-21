import { getZoneDistance } from "./zoneMap.js";
import { getSeededRandom } from "./seededRandom.js";
import { zones } from "../../data/match/zones.js";
import { MIN_IQ_BY_DISTANCE, ROLL_BONUS_MAX, ROLL_LABELS, CONGESTION_VISION_PENALTY } from "../../data/match/visionConfig.js";

// Returns the quality label for a roll between 0 and 1.
export function getRollLabel(roll) {
  for (const entry of ROLL_LABELS) {
    if (roll < entry.limit) {
      return entry.label;
    }
  }
  return ROLL_LABELS[ROLL_LABELS.length - 1].label;
}

// Returns true if a passer with this effective pass IQ can see someone this many zones away.
// A busy zone (high congestion) makes far teammates harder to spot.
function canSeeDistance(effectiveIQ, distance, passerZone) {
  let neededIQ = MIN_IQ_BY_DISTANCE[distance];
  if (distance >= 2) {
    neededIQ += zones[passerZone].congestion * CONGESTION_VISION_PENALTY;
  }
  return effectiveIQ >= neededIQ;
}

// The vision roll when the user clicks Pass.
// passer: { id, passIQ, zone }. teammates: [{ id, zone }].
// seedParts: (match seed, possession index, ...), so clicking Pass again gives the same result.
// Returns the roll, its label and which teammates the passer sees.
export function rollVision(passer, teammates, seedParts) {
  const roll = getSeededRandom(...seedParts, "vision", passer.id);
  const effectiveIQ = passer.passIQ + roll * ROLL_BONUS_MAX;

  const visibleIds = [];
  for (const teammate of teammates) {
    const distance = getZoneDistance(passer.zone, teammate.zone);
    if (canSeeDistance(effectiveIQ, distance, passer.zone)) {
      visibleIds.push(teammate.id);
    }
  }

  return {
    roll: roll,
    label: getRollLabel(roll),
    visibleIds: visibleIds,
  };
}
