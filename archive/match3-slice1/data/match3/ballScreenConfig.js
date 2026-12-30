// The ball screen (slice, 26 Dec). Basketball rules behind the numbers: docs/planned/basketball-logic.md. First guesses, to tune in the slice report; the feet numbers come from the old PICK_AND_ROLL in data/match/outcomeConfig.js.
// A screener within this many feet of the handler can screen for him (the old maxScreenerDistanceFeet).
export const BALL_SCREEN_MAX_SCREENER_DISTANCE_FEET = 18.5;
// The screener stands this far from the on-ball defender, to the side the handler goes.
export const SCREEN_OFFSET_FEET = 2;
// The seconds the screener needs, on top of his run, to get set (the handler waits and dribbles).
export const SCREEN_SET_SECONDS = 0.3;
// The feet the screen costs the on-ball defender (he trails the handler by this much more than the route round the screener): the base, plus the screener's
// strength (0 to 1, the screener card's stats) times the second number, less the defender's screen navigation above the reference times the third (the old numbers).
export const SCREEN_BASE_FEET = 0.5;
export const SCREEN_SCREENER_FEET = 2;
export const SCREEN_NAVIGATION_REFERENCE = 55;
export const SCREEN_NAVIGATION_FEET_PER_RATING = 0.08;

// The side step of the on-ball defender's route round the screener (feet). It is what decides how often a screen beats the defender; the plain drive's detour round a
// standing body is DRIVE_DETOUR_FEET (3.5) in driveAndKickConfig.js. Measured 26 Dec (3,000 possessions, with the base and the screener term): detour 3.5 with base 3.5 and screener 3 beat the defender every time; detour 0.5 with base 0.5 and screener 2 stops about a third of screened drives.
export const SCREEN_DETOUR_FEET = 0.5;

// The on-ball defender works over the screen (Ola, 26 Dec): his via point lies on the handler's side of the screener, this far from the screener, so he trails the
// handler through the gap instead of being pushed round the other side.
export const SCREEN_OVER_FEET = 2;

// A screen with no room on the far side of the screener (a corner, a line) still costs the defender this share of its usual gap at the least (Ola, 26 Dec). The value is a
// hypothesis for the harness: the less room the handler has, the fewer ways he can go and the easier the defence.
export const SCREEN_MIN_ROOM_SHARE = 0.25;
