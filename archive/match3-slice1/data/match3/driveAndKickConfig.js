// Drive and kick (js/match3/plays/driveAndKick.js). First guesses, to tune after the slice measurement.
// The defender on the ball starts moving this long after the handler (the handler's first step is a read he has to react to), seconds. Ball handling
// against perimeter defense moves it: each rating point of difference is DRIVE_REACTION_PER_RATING seconds, never below DRIVE_REACTION_MIN seconds.
export const DRIVE_REACTION_SECONDS = 0.25;
export const DRIVE_REACTION_PER_RATING = 0.006;
export const DRIVE_REACTION_MIN = 0;
export const DRIVE_REFERENCE_RATING = 55;
// The defender looks for a place on the handler's path to cut him off: points at least DRIVE_LEAD_FEET ahead of the handler, every DRIVE_SAMPLE_FEET.
export const DRIVE_LEAD_FEET = 2;
export const DRIVE_SAMPLE_FEET = 0.5;
// The defender has cut a point off when he can be within this many feet of it (body contact range) no later than the handler.
// The least a cut-off drive still runs along its path, in feet (the defender backs up in front of the handler meanwhile).
export const DRIVE_MIN_STOP_RUN_FEET = 1.5;
export const DRIVE_CONTACT_FEET = 1;
// A helper starts to move this long after the drive begins, seconds; he helps when his man is within HELP_MAX_MAN_DISTANCE_FEET of the rim.
export const HELP_REACTION_SECONDS = 0.2;
export const HELP_MAX_MAN_DISTANCE_FEET = 16;
// A helper within this distance of the finish contests it (his distance counts as the open feet).
export const HELP_CONTEST_FEET = 6;
// A pass whose lane a defender can reach within PASS_INTERCEPT_SECONDS is in danger: the chance is the share of the reach that crosses the lane, times this.
export const PASS_INTERCEPT_SECONDS = 0.5;
export const PASS_INTERCEPT_MAX_CHANCE = 0.12;
// A pass that is not intercepted still fails with this base chance, less for a better passer (passing 55 is the reference).
export const PASS_BASE_FAIL = 0.035;
export const PASS_FAIL_PER_RATING = 0.0006;
// The chance a handler sees the best kick-out when there is one: onBallIQ based, as the old DRIVE_READ numbers.
export const KICK_READ_BASE = 0.7;
export const KICK_READ_PER_RATING = 0.004;
export const KICK_READ_MIN = 0.35;
export const KICK_READ_MAX = 0.95;
// The pick between options is a softmax by expected points with this temperature (the old PICK_TEMPERATURE).
export const PICK_TEMPERATURE = 0.12;
// After a miss: the chance the offense gets the rebound, to be replaced by the rebound layer (the old engine's offensive rebounds are about 11 of 95 misses plus).
export const SLICE_OFFENSIVE_REBOUND_CHANCE = 0.25;
// A drive runs round a defender who stands within DRIVE_DETOUR_TRIGGER_FEET of the straight path: the move carries a via point DRIVE_DETOUR_FEET to the side, so the court
// draws the handler going round him and not through him.
export const DRIVE_DETOUR_TRIGGER_FEET = 3;
export const DRIVE_DETOUR_FEET = 3.5;

// Slice only: the zones the ball handler may start in (one is rolled per possession, evenly), so the slice shows drives from every part of the floor.
export const SLICE_HANDLER_ZONES = ["top", "wingLeft", "wingRight", "elbowLeft", "elbowRight", "cornerLeft", "cornerRight", "blockLeft", "blockRight", "highPost"];

// The own part of a shot's value (what he always sees, core/decide.js): his odds with nobody near him, at this many feet (the old fully open distance).
export const SHOOT_OWN_OPEN_FEET = 6;

// No help out of the strong-side corner (the NBA rule, Cleaning the Glass): a defender whose man stands in the corner on the ball's side is not a helper.
export const HELP_NOT_FROM_STRONG_CORNER = true;
