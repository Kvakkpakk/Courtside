// The court in feet. Two frames (decided 25 Dec, option C with D):
//  - the attacker's frame, where the rules reason: x sideways from the middle (left negative), y feet from the baseline of the basket being attacked.
//    The zones in data/match/zones.js are in this frame.
//  - the fixed court frame, where frames and events are written: fx feet along the court from the left baseline (0 to 94), fy feet sideways from the
//    middle line (-25 to 25, positive to the right of a player facing the right basket). The home team attacks the right basket and does not switch ends.
export const COURT_LENGTH_FEET = 94;
export const COURT_WIDTH_FEET = 50;
// The centre of the rim, from the baseline.
export const RIM_FROM_BASELINE_FEET = 5.25;
// The three-point line (27 Dec, Ola, option A: a shot is a three by where it is taken, not by the zone cell): a straight line 22 ft from the middle in the corner, up to 14 ft from the baseline, then an arc 23.75 ft
// from the rim. THREE_LINE_GIVE_FEET: the engine's own three-point spots stand on it (the top spot is 1 ft inside the real arc: 22.75 ft from the rim), so a shot within this of the arc still counts as a three.
export const THREE_LINE_CORNER_FEET = 22;
export const THREE_LINE_CORNER_END_FEET = 14;
export const THREE_LINE_ARC_FEET = 23.75;
export const THREE_LINE_GIVE_FEET = 1;
// Which way each side attacks in the fixed frame: +1 toward the right basket.
export const ATTACK_DIRECTION = Object.freeze({ home: 1, away: -1 });
// Positions are written to frames rounded to this many feet (decided 25 Dec: 0.1).
export const FRAME_ROUND_FEET = 0.1;

// Figures stay this far inside the lines (decided 26 Dec, Ola: a ball handler went out of bounds round a screen in the corner). A detour that would leave the court is
// pulled back in, and a screen whose far side has no room for the handler is not set.
export const COURT_KEEP_IN_FEET = 1.5;
