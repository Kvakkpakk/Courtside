// The movers (js/match3/movers). First guesses, to tune. The race numbers (acceleration, top speed, turn cost) are in data/match/raceConfig.js and unchanged.
// A defender guarding the ball stands this far in front of his man toward the rim (the old DRIVE_GUARD_FEET, 2, was this stance).
export const GUARD_FEET = 2;
// A defender whose man does not have the ball sags this far toward the rim (the help shell).
export const HELP_SAG_FEET = 8;
// The scheme's gap and sag (27 Dec; DEF-02, DEF-03, DEF-04 carried from data/match/defenseConfig.js): an off-ball defender's sag is HELP_SAG_FEET times the scheme's gapScale times a factor from his man's three-point
// rating (1 at GAP_SHOOTER_REFERENCE_RATING, GAP_PER_SHOOTER_RATING less per point above it, kept between the two limits), so a shooter is guarded tighter; a man in a three-point zone (from
// THREE_ZONE_FEET out) whose rating is under the scheme's sagBelow is left alone, SAG_EXTRA_FEET deeper.
export const GAP_SHOOTER_REFERENCE_RATING = 60;
export const GAP_PER_SHOOTER_RATING = 0.02;
export const GAP_MIN_FACTOR = 0.3;
export const GAP_MAX_FACTOR = 1.3;
export const THREE_ZONE_FEET = 22;
export const SAG_EXTRA_FEET = 4;
// Two movers closer than this at a decision are pushed apart.
export const MIN_SEPARATION_FEET = 2;

// An off-ball defender sags toward the rim but stays at least this far from it, in feet (so nobody guards a block player from under the basket).
export const HELP_RIM_KEEP_FEET = 6;

// Paths take space (26 Dec). Two figures on their way never come closer than this, in feet, except the pairs that are in contact on purpose (a screen, a stopped
// drive), who may come as close as the second number: the court draws them touching.
export const MIN_PATH_FEET = 1.6;
export const CONTACT_PATH_FEET = 1.2;
// The sideways steps, in feet, the path planner tries for a detour when two paths would run through each other.
export const PATH_DETOUR_STEPS_FEET = [2.5, 4, 5.5, 7, 9, 12];
// The side rule (27 Dec), tried before the ring search: the man who has to give way bends round the worst conflict, to the side away from the other (the right of his own way when
// they meet head on, within the tie distance), by what is missing plus the margin, up to this many rounds; the ring search is the fallback.
export const SIDE_RULE_ROUNDS = 6;
export const SIDE_RULE_MARGIN_FEET = 0.6;
export const SIDE_RULE_TIE_FEET = 0.3;
export const SIDE_RULE_GROWTH = 1.6;
// Which moves the planner keeps apart on the way (27 Dec, Ola: B): the ones where bodies meet on purpose or the route decides the play. Every other move (a cut, a relocation, a bring-up, a
// crash, a lunge) is a straight line, checked only at its end (the frames); court3's spacing keeps the drawn figures apart. A move of a kind not listed is not planned round others,
// but the others plan round it (it is an obstacle like any figure on its way).
export const PLANNED_MOVE_KINDS = Object.freeze(["relocate", "drive", "screen", "roll", "closeout", "double", "yield", "backDown", "stepBack"]);
// How many places along a path (evenly in time) are checked.
export const PATH_SAMPLES = 20;

// The route cache (26 Dec): the entries held at most, and the possessions the warm-up (a new league, or a new live game's first possessions) runs for each set of a team.
export const ROUTE_CACHE_LIMIT = 60000;
export const ROUTE_WARM_POSSESSIONS_PER_SET = 100;
// When no detour clears a path because its own end lies on the path of a figure planned before it, the planner moves the end: rings of these feet round it, every 30 degrees, the
// nearest that clears; the new end keeps END_APART_FEET from every other end and body.
export const END_SHIFT_STEPS_FEET = [2, 3.5, 5, 7];
export const END_APART_FEET = 2.0;

// The defense settles (27 Dec, calibration): while the offense spends the seconds of an action, a defender that the action does not move walks toward his stance against his man as far as his
// speed takes him in them (the "late defender" of the bring-up goes on getting back, instead of staying where the carry left him). SETTLE_MIN_FEET: nearer than this to the stance he stays.
export const SETTLE_ON = true;
export const SETTLE_MIN_FEET = 1;
