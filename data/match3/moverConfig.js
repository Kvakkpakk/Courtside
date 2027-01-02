// The movers (js/match3/movers). First guesses, to tune. The race numbers (acceleration, top speed, turn cost) are in data/match/raceConfig.js and unchanged.
// A defender guarding the ball stands this far in front of his man toward the rim (two hexes).
export const GUARD_FEET = 3;
// From this far from the rim in (four hexes) the guarding distance shrinks in a straight line, down to one hex (touching) next to the rim (movers/moverModel.js getGuardFeet). A first guess.
export const GUARD_RAMP_FEET = 6;
// A defender whose man does not have the ball sags this far toward the rim (the help shell; five hexes).
export const HELP_SAG_FEET = 7.5;
// The scheme's gap and sag (DEF-02, DEF-03, DEF-04): an off-ball defender's sag is HELP_SAG_FEET times the scheme's gapScale times a factor from his man's three-point
// rating (1 at GAP_SHOOTER_REFERENCE_RATING, GAP_PER_SHOOTER_RATING less per point above it, kept between the two limits), so a shooter is guarded tighter; a man in a three-point zone (from
// THREE_ZONE_FEET out) whose rating is under the scheme's sagBelow is left alone, SAG_EXTRA_FEET deeper.
export const GAP_SHOOTER_REFERENCE_RATING = 60;
export const GAP_PER_SHOOTER_RATING = 0.02;
export const GAP_MIN_FACTOR = 0.3;
export const GAP_MAX_FACTOR = 1.3;
export const THREE_ZONE_FEET = 22;
export const SAG_EXTRA_FEET = 4;
// A man who holds the ball runs slower than a man who does not: his top speed is cut by a share that falls as his ball handling rises (first guesses, to tune). The loss is
// CARRY_SPEED_LOSS_WORST at handling CARRY_HANDLING_LOW and below, CARRY_SPEED_LOSS_BEST at CARRY_HANDLING_HIGH and above, and in a straight line between.
export const CARRY_SPEED_LOSS_WORST = 0.12;
export const CARRY_SPEED_LOSS_BEST = 0.02;
export const CARRY_HANDLING_LOW = 25;
export const CARRY_HANDLING_HIGH = 99;
// Two movers closer than this at a decision are pushed apart.
export const MIN_SEPARATION_FEET = 2;

// An off-ball defender sags toward the rim but stays at least this far from it, in feet (so nobody guards a block player from under the basket).
export const HELP_RIM_KEEP_FEET = 6;

// Two figures never come closer than MIN_PATH_FEET, in feet (the drive plan and the double team read it); CONTACT_PATH_FEET is the gap the pairs in contact on purpose (a screen, a stopped
// drive) are kept at by `findClearSpot`. On the hex layer figures stand a hex (1.5 ft) apart at the closest.
export const MIN_PATH_FEET = 1.6;
export const CONTACT_PATH_FEET = 1.2;

// The defense settles: while the offense spends the seconds of an action, a defender that the action does not move walks toward his stance against his man as far as his
// speed takes him in them (the "late defender" of the bring-up goes on getting back, instead of staying where the carry left him). SETTLE_MIN_FEET: nearer than this to the stance he stays.
export const SETTLE_ON = true;
export const SETTLE_MIN_FEET = 1;

// The cushion: a defender stands further in front of a man who is running, so the man cannot simply fly by (movers/cushion.js). At full speed and an even match it is CUSHION_FEET_AT_FULL_SPEED
// (two hexes), less at a lower speed. A defender who must turn to meet where the man will be (after CUSHION_REACTION_SECONDS) stands CUSHION_TURN_FACTOR times further off. A quicker defender than
// the man needs less and a slower one more: the ratio of their acceleration times, kept between CUSHION_QUICK_MIN and CUSHION_QUICK_MAX. First guesses.
export const CUSHION_FEET_AT_FULL_SPEED = 3;
export const CUSHION_REACTION_SECONDS = 0.25;
export const CUSHION_TURN_FACTOR = 1.5;
export const CUSHION_QUICK_MIN = 0.6;
export const CUSHION_QUICK_MAX = 1.5;
