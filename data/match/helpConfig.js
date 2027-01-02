// Help defense on drives. All numbers are first guesses, to tune in the harness. See docs/planned/match.md.
// When a drive step leaves the handler with room or past his man, one off-ball defender can leave his man and help.
// He moves toward the lane, makes the handler's shot harder and the rim harder to score at, and leaves his man open.

// Help is called when a drive step takes the handler into one of these zones (the lane and the free-throw line), whether or not
// he beat his man, or when it beats his man or leaves him at least HELP_TRIGGER_SEPARATION_FEET from his own defender.
export const HELP_TRIGGER_SEPARATION_FEET = 2;
// Defensive IQ decides whether he makes the right call (help when it lowers what the offense gets, stay when it does not).
// The chance of the right call is HELP_IQ_BASE_CHANCE at the reference rating, plus HELP_IQ_PER_RATING for each point above
// (or minus below it), kept between HELP_IQ_MIN_CHANCE and HELP_IQ_MAX_CHANCE. A player with no rating counts as the reference.
export const HELP_IQ_BASE_CHANCE = 0.7;
export const HELP_IQ_PER_RATING = 0.01;
export const HELP_IQ_MIN_CHANCE = 0.5;
export const HELP_IQ_MAX_CHANCE = 0.95;

// A helper who is close to the shooter makes the shot harder, on top of the shooter's own defender. The shot chance drops by up to
// HELP_CONTEST_MAX when the helper is on the shooter and fades to nothing at HELP_CONTEST_FEET. It is scaled by the helper's rating
// (interior defense for rim and post shots, perimeter defense for the rest) against the reference, between the min and max factor.
// Only one helper counts, the closest. First guesses.
export const HELP_CONTEST_MAX = 0.1;
export const HELP_CONTEST_FEET = 6;
// Rotation: when a helper has left his man, the nearest other defender (not the handler's defender) within HELP_ROTATE_MAX_FEET
// of the open man steps over to cover him, and the helper is then responsible for the man the rotator left. The two swap men.
// The rotator moves as far as a closing-out step (speed and lateral quickness) lets him. His defensive IQ sets the chance he
// rotates, with the same numbers as the help call (HELP_IQ_*). First guesses.
export const HELP_ROTATE_MAX_FEET = 14;
