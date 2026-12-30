// What ball action costs in whole units (seconds), match3 layer 4, first guesses (docs/planned/engine-v3-design.md section 4). Dead time costs nothing.
// The first thing the vertical slice measures is units per possession (target about 14.4 for about 200 possessions a game).
// A pass in the air, a shot, and the minimum of any ball action.
export const PASS_UNITS = 1;
export const SHOT_UNITS = 1;
export const MIN_ACTION_UNITS = 1;
// The dribble before a catch-and-pass or a drive is the race time of the run, rounded to whole units, never below MIN_ACTION_UNITS.
