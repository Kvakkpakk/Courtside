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
// A drive is only open when the defender is offset (Ola, 27 Dec 22:55): knocked at least this far to the side of the line to the rim, or at least DRIVE_OFFSET_GAP_FEET from the handler,
// or blocked by a screen. A defender in his stance (on the line, 2 ft off) is not offset and cuts every drive off.
export const DRIVE_OFFSET_SIDEWAYS_FEET = 0.5;
export const DRIVE_OFFSET_GAP_FEET = 4;
// A helper starts to move this long after the drive begins, seconds; he helps when his man is within HELP_MAX_MAN_DISTANCE_FEET of the rim.
export const HELP_REACTION_SECONDS = 0.2;
// How far a guard spot leans toward the ball (0: straight between the man and the rim, 1: halfway between the rim line and the ball line). The screener's defender
// stands between his man and the basket (Ola, 26 Dec: 0); a defender covering the man a helper left leans to the ball (1), as before.
export const FOLLOW_BALL_LEAN = 0;
export const COVER_BALL_LEAN = 1;
// How far from his man (feet) the screener's defender stands, toward the basket.
export const FOLLOW_GUARD_FEET = 4;
export const HELP_MAX_MAN_DISTANCE_FEET = 16;
// A helper within this distance of the finish contests it (his distance counts as the open feet).
export const HELP_CONTEST_FEET = 6;
// A pass fails with this base chance (the defence adds to it: defensePressureConfig.js), less for a better passer (passing 55 is the reference).
export const PASS_BASE_FAIL = 0.012;
export const PASS_FAIL_PER_RATING = 0.0003;
// The chance a handler sees the best kick-out when there is one: onBallIQ based, as the old DRIVE_READ numbers.
export const KICK_READ_BASE = 0.7;
export const KICK_READ_PER_RATING = 0.004;
export const KICK_READ_MIN = 0.35;
export const KICK_READ_MAX = 0.95;
// The pick between options is a softmax by expected points with this temperature (the old PICK_TEMPERATURE).
export const PICK_TEMPERATURE = 0.12;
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

// When valuing a drive the handler adds up the helpers in order (planExpectedDrive); he stops when the share left is under this (slice 2).
export const EXPECT_MIN_SHARE = 0.03;

// The help chain (Ola, 26 Dec; docs/planned/basketball-logic.md section 6): after the helper leaves his man, the nearest defenders to that man each decide to cover him (and so
// leave their own). At most this many links including the helper (the NBA's sink and fill is two or three levels), the nearest this many defenders are asked at each level, and
// each link starts this long after the one before (a defender sees the one before him leave).
export const HELP_CHAIN_MAX_LINKS = 3;
export const HELP_CHAIN_CANDIDATES = 2;
export const HELP_CHAIN_STEP_SECONDS = 0.2;

// How long a help chain the handler counts on when he values a drive (27 Dec, speed; Ola "ye"): only the helper's link. On 309 real drive options a chain of 1 link changes the value by at most 0.008
// points against the full 3 (the pick's temperature is 0.12). The chain that is played is still HELP_CHAIN_MAX_LINKS.
export const ESTIMATE_HELP_LINKS = 1;
// The chance a drive loses the ball is this base times the same rule as the other dribbling actions (data/match3/dribbleActionConfig.js). 30 Dec (Ola): lost-ball turnovers were 0.6 a team, the NBA's 2.7.
export const DRIVE_TURNOVER_BASE = 0.04;
