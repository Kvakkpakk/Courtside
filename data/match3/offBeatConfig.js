// The off-ball beat (26 Dec; docs/planned/engine-v3-design.md "Off-ball beat, build plan"). First guesses, to tune after the whole match is stable.

// A beat is run before a handler pick only when the shot clock has at least this many units left (never on the last action).
export const OFF_BEAT_MIN_SHOT_CLOCK = 6;
// The most moves in one beat, by different players (a screener counts as moved).
export const OFF_BEAT_MAX_MOVES = 2;
// A move must gain at least this many expected points after the cost, to compete with staying.
export const OFF_BEAT_MIN_GAIN = 0.03;
export const OFF_BEAT_COST = 0.01;
// A screen is full when the screener stands on the straight path of the mover and nothing at this distance from it (feet).
export const OFF_BEAT_SCREEN_REACH_FEET = 14;
// How much a level of drift (the mover's willingness to move) and of screening (the screener's willingness to be used) scales the gain of a move: levels 0 to 4.
export const OFF_BEAT_DRIFT_SCALE = [0.4, 0.7, 1, 1.3, 1.6];
export const OFF_BEAT_SCREENING_SCALE = [0.5, 0.75, 1, 1.25, 1.5];
// The offScreenShooter card (strength 0 to 1) adds this many feet to the gap of a screen he comes off, times the screen's share (Ola, 27 Dec; the old design's 2 ft).
export const OFF_SCREEN_SHOOTER_FEET = 2;
// ... and only when he ends in a zone of this level or further out (handoffConfig.js ZONE_LEVEL: 2 = elbows and the high post, 3 = wings, top, corners).
export const OFF_SCREEN_SHOOTER_MIN_LEVEL = 2;

// The cutter card (27 Dec; POS-24): a cut to the rim holds his defender back this many feet at the top of the card (his strength at it, 0 to 1).
export const CUTTER_FEET = 3.5;
