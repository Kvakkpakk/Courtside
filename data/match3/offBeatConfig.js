import { UNITS_PER_SECOND } from "./timeConfig.js";
// The off-ball beat. First guesses, to tune after the whole match is stable.

// A beat is run before a handler pick only when the shot clock has at least this many units left (never on the last action).
export const OFF_BEAT_MIN_SHOT_CLOCK = 6 * UNITS_PER_SECOND;
// How far a man may step in a beat: a zone is in range when it has a free tile this many hexes from him (one hex is 1.5 ft: 10 is 15 ft).
export const OFF_BEAT_REACH_HEXES = 10;
// The most moves in one beat, by different players (a screener counts as moved).
export const OFF_BEAT_MAX_MOVES = 2;
// A move must gain at least this many expected points after the cost, to compete with staying.
export const OFF_BEAT_MIN_GAIN = 0.03;
export const OFF_BEAT_COST = 0.01;
// ... and this much more for each hex he runs (a teammate who walks to set a screen pays it for his walk): a short relocation is cheap, a run of 15 ft has to earn it.
export const OFF_BEAT_COST_PER_HEX = 0.01;
// A teammate screens for him only from a tile this many hexes from where he stands (he walks there).
export const OFF_BEAT_SCREEN_WALK_HEXES = 8;
// How much a level of drift (the mover's willingness to move) and of screening (the screener's willingness to be used) scales the gain of a move: levels 0 to 4.
export const OFF_BEAT_DRIFT_SCALE = [0.4, 0.7, 1, 1.3, 1.6];
export const OFF_BEAT_SCREENING_SCALE = [0.5, 0.75, 1, 1.25, 1.5];
// The offScreenShooter card (strength 0 to 1) adds this many feet to the gap of a screen he comes off, times the screen's share.
export const OFF_SCREEN_SHOOTER_FEET = 2;
//... and only when he ends in a zone of this level or further out (handoffConfig.js ZONE_LEVEL: 2 = elbows and the high post, 3 = wings, top, corners).
export const OFF_SCREEN_SHOOTER_MIN_LEVEL = 2;

// The cutter card (POS-24): a cut to the rim holds his defender back this many feet at the top of the card (his strength at it, 0 to 1).
export const CUTTER_FEET = 3.5;
