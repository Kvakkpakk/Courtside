// The ball screen (slice). Basketball rules behind the numbers: docs/planned/basketball-logic.md. First guesses, to tune in the slice report.
// A screener within this many hexes of the handler's defender's line can screen for the handler (18 ft).
export const BALL_SCREEN_WALK_HEXES = 12;
// How far the screener steps after the screen (a roll or a pop): every zone within this many hexes of the screen (12 ft). First guess, Ola sets it.
export const BALL_SCREEN_STEP_HEXES = 8;
// The seconds the screener needs, on top of his run, to get set (the handler waits and dribbles).
export const SCREEN_SET_SECONDS = 0.3;
// The feet the screen costs the on-ball defender (he trails the handler by this much more than the route round the screener): the base, plus the screener's
// strength (0 to 1, the screener card's stats) times the second number, less the defender's screen navigation above the reference times the third.
export const SCREEN_BASE_FEET = 0.5;
export const SCREEN_SCREENER_FEET = 2;
export const SCREEN_NAVIGATION_REFERENCE = 55;
// The screener card: the stats (strength, height, off-ball IQ) set every man's screen, as 3-point shooting sets every three; the card adds up to this many feet on
// top for the man who has it in his loadout, times his strength at it (0 to 1).
export const SCREEN_CARD_FEET = 1.5;
export const SCREEN_NAVIGATION_FEET_PER_RATING = 0.08;
// The slip: he breaks for the roll before he sets the screen, when his man has stepped out (a hedge) or the two defenders mean to switch. There is no
// screen and no gap; his man is that many seconds late getting back to him.
export const SLIP_FOLLOW_DELAY_SECONDS = 0.5;


// After the screen the screener (a roll or a pop) ends at least this far from anybody's end of the drive; an end that would put him on top of somebody is not one he can take.
export const END_CLEAR_FEET = 1.6;

// The handler's estimate of a screen: each coverage is valued over this many of the screener's ends (the first: the roll, else the pop). Measured on 2,156
// real plans, the end explains 1% of the variance of a drive's value (coverage 42%, screener and side 57%); one end differs from the mean of the ends by under 0.03 points at the 90th percentile. The
// screener's own pick at the screen (resolve) still weighs all his ends.
export const ESTIMATE_ENDS = 1;

// How many coverages the handler values a screen under: the likeliest ones by chance, their chances renormalised. The coverage the defence really plays at the
// screen is still rolled over all six (coverage/coverageChoice.js chooseCoverage).
export const ESTIMATE_COVERAGES = 2;
