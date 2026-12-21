// The lowest pass IQ (including the roll bonus) needed to see a teammate this many zones away.
// Teammates in the same zone or next door are always seen.
export const MIN_IQ_BY_DISTANCE = { 0: 0, 1: 0, 2: 50, 3: 70, 4: 85 };

// The vision roll adds between 0 and this many points to the passer's pass IQ.
// Because it is capped, a low pass IQ can never see far players, whatever the roll.
export const ROLL_BONUS_MAX = 15;

// How much each point of congestion in the passer's zone raises the pass IQ needed to see far teammates
// (2 or more zones away). Set to 0 to switch the effect off.
export const CONGESTION_VISION_PENALTY = 8;

// Quality label for a roll. Each entry applies when the roll (0 to 1) is below its limit.
export const ROLL_LABELS = [
  { limit: 0.2, label: "Poor roll" },
  { limit: 0.5, label: "Medium roll" },
  { limit: 0.8, label: "Good roll" },
  { limit: 0.95, label: "Excellent roll" },
  { limit: 1.01, label: "Top roll" },
];
