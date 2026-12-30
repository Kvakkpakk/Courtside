// The movers (js/match3/movers). First guesses, to tune. The race numbers (acceleration, top speed, turn cost) are in data/match/raceConfig.js and unchanged.
// A defender guarding the ball stands this far in front of his man toward the rim (the old DRIVE_GUARD_FEET, 2, was this stance).
export const GUARD_FEET = 2;
// A defender whose man does not have the ball sags this far toward the rim (the help shell).
export const HELP_SAG_FEET = 8;
// Two movers closer than this at a decision are pushed apart.
export const MIN_SEPARATION_FEET = 2;

// An off-ball defender sags toward the rim but stays at least this far from it, in feet (so nobody guards a block player from under the basket).
export const HELP_RIM_KEEP_FEET = 6;

// Paths take space (26 Dec). Two figures on their way never come closer than this, in feet, except the pairs that are in contact on purpose (a screen, a stopped
// drive), who may come as close as the second number: the court draws them touching.
export const MIN_PATH_FEET = 1.6;
export const CONTACT_PATH_FEET = 1.2;
// The sideways steps, in feet, the path planner tries for a detour when two paths would run through each other.
export const PATH_DETOUR_STEPS_FEET = [2.5, 4, 5.5, 7];
// How many places along a path (evenly in time) are checked.
export const PATH_SAMPLES = 20;
