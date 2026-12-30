import { getZoneDistance } from "./zoneMap.js";
import { getSeededRandom } from "./seededRandom.js";
import { getLaneDefenders } from "./lane.js";
import { MIN_IQ_BY_DISTANCE, ROLL_BONUS_MAX, ROLL_LABELS, LANE_VISION_PENALTY } from "../../data/match/visionConfig.js";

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
// Defenders in the passing lane make far teammates harder to spot (laneDefenders is a weighted count).
function getNeededIQ(distance, laneDefenders) {
  let neededIQ = MIN_IQ_BY_DISTANCE[distance];
  if (distance >= 2) {
    neededIQ += laneDefenders * LANE_VISION_PENALTY;
  }
  return neededIQ;
}

function canSeeDistance(effectiveIQ, distance, laneDefenders) {
  return effectiveIQ >= getNeededIQ(distance, laneDefenders);
}

// The chance (0 to 1) that a passer sees a teammate, before the roll: the share of rolls that lift his pass IQ high enough.
// passer: { id, passIQ, zone }, teammate: { id, zone }. Same rules as rollVision, so the two agree on average.
export function getSeeChance(passer, teammate, defenders) {
  const distance = getZoneDistance(passer.zone, teammate.zone);
  const laneDefenders = getLaneDefenders(passer.zone, teammate.zone, defenders, passer.id, teammate.id);
  const missing = getNeededIQ(distance, laneDefenders) - passer.passIQ;
  if (missing <= 0) {
    return 1;
  }
  return ROLL_BONUS_MAX <= 0 ? 0 : Math.max(0, 1 - missing / ROLL_BONUS_MAX);
}

// The vision roll when the user clicks Pass.
// passer: { id, passIQ, zone }. teammates: [{ id, zone }]. defenders: [{ manId, x, y }] from createDefenders or advanceDefenders.
// seedParts: (match seed, possession index, ...), so clicking Pass again gives the same result.
// Returns the roll, its label and which teammates the passer sees.
export function rollVision(passer, teammates, seedParts, defenders) {
  const roll = getSeededRandom(...seedParts, "vision", passer.id);
  const effectiveIQ = passer.passIQ + roll * ROLL_BONUS_MAX;

  const visibleIds = [];
  for (const teammate of teammates) {
    const distance = getZoneDistance(passer.zone, teammate.zone);
    const laneDefenders = getLaneDefenders(passer.zone, teammate.zone, defenders, passer.id, teammate.id);
    if (canSeeDistance(effectiveIQ, distance, laneDefenders)) {
      visibleIds.push(teammate.id);
    }
  }

  return {
    roll: roll,
    label: getRollLabel(roll),
    visibleIds: visibleIds,
  };
}
