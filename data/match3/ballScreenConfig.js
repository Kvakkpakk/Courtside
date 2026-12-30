// The ball screen (slice, 26 Dec). Basketball rules behind the numbers: docs/planned/basketball-logic.md. First guesses, to tune in the slice report; the feet numbers come from the old PICK_AND_ROLL in data/match/outcomeConfig.js.
// A screener within this many feet of the handler can screen for him (the old maxScreenerDistanceFeet).
export const BALL_SCREEN_MAX_SCREENER_DISTANCE_FEET = 18.5;
// The screener stands this far from the on-ball defender, to the side the handler goes.
export const SCREEN_OFFSET_FEET = 2;
// The least the screener stands from the defender he screens (1.0 ft is the contact limit for a handler and his man).
export const SCREEN_CONTACT_FEET = 1.2;
// The seconds the screener needs, on top of his run, to get set (the handler waits and dribbles).
export const SCREEN_SET_SECONDS = 0.3;
// The feet the screen costs the on-ball defender (he trails the handler by this much more than the route round the screener): the base, plus the screener's
// strength (0 to 1, the screener card's stats) times the second number, less the defender's screen navigation above the reference times the third (the old numbers).
export const SCREEN_BASE_FEET = 0.5;
export const SCREEN_SCREENER_FEET = 2;
export const SCREEN_NAVIGATION_REFERENCE = 55;
// The screener card (27 Dec, Ola): the stats (strength, height, off-ball IQ) set every man's screen, as 3-point shooting sets every three; the card adds up to this many feet on
// top for the man who has it in his loadout, times his strength at it (0 to 1). The old design's number (PICK_AND_ROLL.screenerBonusFeet in data/match/outcomeConfig.js).
export const SCREEN_CARD_FEET = 1.5;
export const SCREEN_NAVIGATION_FEET_PER_RATING = 0.08;
// The slip (27 Dec, Ola "A": another end of the screener): he breaks for the roll before he sets the screen, when his man has stepped out (a hedge) or the two defenders mean to switch. There is no
// screen and no gap; his man is that many seconds late getting back to him.
export const SLIP_FOLLOW_DELAY_SECONDS = 0.5;

// The side step of the on-ball defender's route round the screener (feet). It is what decides how often a screen beats the defender; the plain drive's detour round a
// standing body is DRIVE_DETOUR_FEET (3.5) in driveAndKickConfig.js. Measured 26 Dec (3,000 possessions, with the base and the screener term): detour 3.5 with base 3.5 and screener 3 beat the defender every time; detour 0.5 with base 0.5 and screener 2 stops about a third of screened drives.
export const SCREEN_DETOUR_FEET = 0.5;

// The on-ball defender works over the screen (Ola, 26 Dec): his via point lies on the handler's side of the screener, this far from the screener, so he trails the
// handler through the gap instead of being pushed round the other side.
export const SCREEN_OVER_FEET = 2;

// A screen with no room on the far side of the screener (a corner, a line) still costs the defender this share of its usual gap at the least (Ola, 26 Dec). The value is a
// hypothesis for the harness: the less room the handler has, the fewer ways he can go and the easier the defence.
export const SCREEN_MIN_ROOM_SHARE = 0.25;

// After the screen the screener (a roll or a pop) ends at least this far from anybody's end of the drive (27 Dec); an end that would put him on top of somebody is not one he can take.
export const END_CLEAR_FEET = 1.6;

// The handler's estimate of a screen (27 Dec, speed; Ola "ok" to the pattern): each coverage is valued over this many of the screener's ends (the first: the roll, else the pop). Measured on 2,156
// real plans, the end explains 1% of the variance of a drive's value (coverage 42%, screener and side 57%); one end differs from the mean of the ends by under 0.03 points at the 90th percentile. The
// screener's own pick at the screen (resolve) still weighs all his ends.
export const ESTIMATE_ENDS = 1;

// How many coverages the handler values a screen under (27 Dec, speed; Ola: "likeliest two"): the likeliest ones by chance, their chances renormalised. The coverage the defence really plays at the
// screen is still rolled over all six (coverage/coverageChoice.js chooseCoverage).
export const ESTIMATE_COVERAGES = 2;
