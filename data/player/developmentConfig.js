// How a player develops and ages. Every number here can later move to a Settings screen.

// Peak age: the age a player reaches his ceiling. Each player gets his own, drawn from a bell curve.
export const PEAK_AGE_AVERAGE = 27;
export const PEAK_AGE_SPREAD = 2;
export const PEAK_AGE_MIN = 24;
export const PEAK_AGE_MAX = 31;

// The label shown on the player card comes from the peak age.
export const EARLY_PEAKER_MAX_AGE = 25; // a peak age at or below this is an "Early peaker"
export const LATE_BLOOMER_MIN_AGE = 29; // a peak age at or above this is a "Late bloomer"

// Growth. A stat starts at GROWTH_START_AGE this far below its ceiling: a share of the distance
// from MIN_RATING to the ceiling. The share is drawn per stat, so a high floor means less to grow.
export const GROWTH_START_AGE = 18;
export const GROWTH_SHARE_MIN = 0.15;
export const GROWTH_SHARE_MAX = 0.4;
// Above 1 means fast growth early and slower growth near the peak.
export const GROWTH_CURVE_POWER = 1.5;

// Decline. A stat starts to decline DECLINE_DELAY years after the peak age, then loses
// DECLINE_PER_YEAR rating points a year.
export const decline = {
  athletic: { delay: 3, perYear: 2.5 },
  skill: { delay: 5, perYear: 1.5 },
  iq: { delay: 6, perYear: 0.75 },
};

// Potential grade: the band a stat's hidden ceiling is in. The first band whose min is reached wins.
// S is above the normal top (89), so only the rare outlier reaches it. It is per stat, like every grade.
export const POTENTIAL_BANDS = [
  { grade: "S", min: 90 },
  { grade: "A", min: 82 },
  { grade: "B", min: 74 },
  { grade: "C", min: 66 },
  { grade: "D", min: 58 },
  { grade: "F", min: 0 },
];

// Rare outlier: a tiny chance per player that one of his best stats gets a ceiling above the normal top.
export const OUTLIER_CHANCE = 0.004;
export const OUTLIER_MIN_CEILING = 90;
export const OUTLIER_MAX_CEILING = 92;
export const OUTLIER_FROM_TOP_STATS = 3; // picked among his highest N ceilings

// Shifts that move ceilings up (strong teams, stars) are squeezed near the normal top, so nobody
// piles up at one value. A ceiling already at NORMAL_TOP_CEILING gets no upward shift, and one at
// or below SHIFT_FULL_BELOW gets all of it. Only the rare outlier goes above the normal top.
export const NORMAL_TOP_CEILING = 89;
export const SHIFT_FULL_BELOW = 55;
