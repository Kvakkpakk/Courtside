// The half court divided into zones. Zones are named for the place, not for a playtype.
// x: feet sideways from the middle of the court (left is negative).
// y: feet from the baseline.
// shotType: which kind of shot a player in this zone takes by default: "threePoint", "midRange" or "inside".
// congestion: how busy and hectic the zone is, from 0 (quiet) to 3 (the rim). It makes far teammates
// harder to spot from the zone, and passes into the zone harder to complete (see js/vision.js and js/passDifficulty.js).
export const zones = {
  cornerLeft: { x: -22, y: 3, shotType: "threePoint", congestion: 0 },
  wingLeft: { x: -17, y: 22, shotType: "threePoint", congestion: 0 },
  elbowLeft: { x: -8, y: 19, shotType: "midRange", congestion: 1 },
  top: { x: 0, y: 28, shotType: "threePoint", congestion: 0 },
  elbowRight: { x: 8, y: 19, shotType: "midRange", congestion: 1 },
  wingRight: { x: 17, y: 22, shotType: "threePoint", congestion: 0 },
  cornerRight: { x: 22, y: 3, shotType: "threePoint", congestion: 0 },
  blockLeft: { x: -8, y: 8, shotType: "inside", congestion: 2 },
  blockRight: { x: 8, y: 8, shotType: "inside", congestion: 2 },
  highPost: { x: 0, y: 19, shotType: "midRange", congestion: 2 },
  rim: { x: 0, y: 5, shotType: "inside", congestion: 3 },
};

export const zoneIds = Object.keys(zones);

// Straight-line distance in feet turns into a distance of 0 to 4 with these cutoffs:
// up to 0.5 ft is the same zone (0), then up to 20 ft is 1, up to 31 ft is 2, up to 38 ft is 3, and more is 4.
export const DISTANCE_CUTOFFS_FEET = [0.5, 20, 31, 38];

// Distances that are longer or shorter than the feet suggest, as { zones: [a, b], distance }.
// Empty for now. Add a pair here when a distance feels wrong.
export const distanceOverrides = [];
