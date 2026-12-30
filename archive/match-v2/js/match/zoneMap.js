import { zones, zoneIds, DISTANCE_CUTOFFS_FEET, distanceOverrides } from "../../data/match/zones.js";

// The straight-line distance between two zones in feet.
function getDistanceInFeet(zoneA, zoneB) {
  return Math.hypot(zones[zoneA].x - zones[zoneB].x, zones[zoneA].y - zones[zoneB].y);
}

// Turns feet into a distance of 0 to 4 by finding the first cutoff the distance fits under.
export function convertFeetToDistance(feet) {
  for (let i = 0; i < DISTANCE_CUTOFFS_FEET.length; i++) {
    if (feet <= DISTANCE_CUTOFFS_FEET[i]) {
      return i;
    }
  }
  return DISTANCE_CUTOFFS_FEET.length;
}

// A lookup table of every distance, built once when the page loads.
const distanceTable = {};
for (const zoneA of zoneIds) {
  distanceTable[zoneA] = {};
  for (const zoneB of zoneIds) {
    distanceTable[zoneA][zoneB] = convertFeetToDistance(getDistanceInFeet(zoneA, zoneB));
  }
}

// Applies the special cases from the config, in both directions.
for (const override of distanceOverrides) {
  const [zoneA, zoneB] = override.zones;
  distanceTable[zoneA][zoneB] = override.distance;
  distanceTable[zoneB][zoneA] = override.distance;
}

// Returns the distance between two zones, from 0 (the same zone) up to 4.
export function getZoneDistance(zoneA, zoneB) {
  return distanceTable[zoneA][zoneB];
}

// The longest distance between any two zones.
export const MAX_ZONE_DISTANCE = DISTANCE_CUTOFFS_FEET.length;
