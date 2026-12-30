// What the defence does to a pass and the two steal gambles (first guesses, to tune at recalibration; docs/planned/flow-plan.md "Gambles and the fouls they cause"). Numbers taken
// from data/match/gambleConfig.js and foulSpotsConfig.js where they exist.

// Pass difficulty (PASS-01, LANE-01), as chance of a bad pass on top of the passer's own: each defender in the lane adds by how near the line he stands (1 on it, 0 at LANE_WIDTH_FEET),
// a long pass is harder beyond DISTANCE_FREE_FEET, and the passer's own defender close on him adds up to BALL_PRESSURE_FAIL. Never above PASS_FAIL_CAP.
export const LANE_WIDTH_FEET = 8;
// Only a defender this near the pass line makes the pass fail more (1 on it, 0 at this width). Narrower than LANE_WIDTH_FEET, which the steal gamble and the bad-pass hit keep (Ola, 27 Dec: the pass fail chance should tell an open pass from a crowded one).
export const LANE_FAIL_WIDTH_FEET = 4;
export const LANE_FAIL_PER_DEFENDER = 0.008;
export const DISTANCE_FREE_FEET = 12;
export const DISTANCE_FAIL_PER_FOOT = 0.001;
export const BALL_PRESSURE_FEET = 6;
export const BALL_PRESSURE_FAIL = 0.008;
export const PASS_FAIL_CAP = 0.5;

// The steal gamble (GMB-01 to GMB-03). The chance is MAX_STEAL_CHANCE for an average defender right on his man or on the lane, fading to 0 at CLOSE_FEET, times his rating over
// RATING_REFERENCE (hands on the ball, passingLanes in a lane, each with its share of wingspan), at most STEAL_CHANCE_CAP. What a steal is worth, what a miss costs (on the ball
// the handler's edge, in a lane the open man; times how slowly he recovers), how far out of position a miss leaves an average defender and the limits of the recovery factor.
export const MAX_STEAL_CHANCE = 0.04;
export const CLOSE_FEET = 7;
export const RATING_REFERENCE = 55;
export const STEAL_CHANCE_CAP = 0.5;
export const WINGSPAN_SHARE_BALL = 0.15;
export const WINGSPAN_SHARE_LANE = 0.25;
export const STEAL_VALUE_POINTS = 1;
export const ON_BALL_MISS_COST_POINTS = 0.3;
export const LANE_MISS_COST_POINTS = 0.2;
export const BASE_OUT_FEET = 3;
export const OUT_FACTOR_MIN = 0.5;
export const OUT_FACTOR_MAX = 1.8;
// The defender nearest a passing lane gambles only when he is within this of it.
export const LANE_GAMBLE_MAX_FEET = 8;
