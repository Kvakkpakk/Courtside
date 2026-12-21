// How much the congestion of the zone the ball goes into adds to a pass's difficulty.
// Set to 0 to switch the effect off.
export const CONGESTION_DIFFICULTY_WEIGHT = 0.5;

// Label for a pass. Each entry applies when the difficulty is below its limit.
// Difficulty is the distance (0 to 4) plus the congestion effect.
export const DIFFICULTY_LABELS = [
  { limit: 1.5, label: "Easy pass" },
  { limit: 3, label: "Medium pass" },
  { limit: 4, label: "Tight window" },
  { limit: 99, label: "Very tight window" },
];
