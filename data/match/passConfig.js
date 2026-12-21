// How much each defender in the passing lane adds to a pass's difficulty.
// A defender guarding the receiver counts too, since he stands at the end of the lane.
// Set to 0 to switch the effect off.
export const LANE_DIFFICULTY_WEIGHT = 0.5;

// How much the defender guarding the passer adds to a pass's difficulty (ball pressure).
// The full amount applies when he stands on the passer. It fades to 0 at PASSER_PRESSURE_RADIUS_FEET,
// so a passer whose defender has sagged off is open and pays nothing. Set to 0 to switch the effect off.
// Kept below the lane weight so that a nearby open receiver can still be an "Easy pass".
export const PASSER_PRESSURE_WEIGHT = 0.25;
export const PASSER_PRESSURE_RADIUS_FEET = 8;

// Label for a pass. Each entry applies when the difficulty is below its limit.
// Difficulty is the distance (0 to 4) plus the lane effect.
export const DIFFICULTY_LABELS = [
  { limit: 1.5, label: "Easy pass" },
  { limit: 3, label: "Medium pass" },
  { limit: 4, label: "Tight window" },
  { limit: 99, label: "Very tight window" },
];
