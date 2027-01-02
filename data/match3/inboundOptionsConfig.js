import { UNITS_PER_SECOND } from "./timeConfig.js";
// The inbound's second option, the quick advance: the receiver catches it on the move, so the carry up the court takes
// QUICK_SAVED_UNITS less clock (never under one action); the pass is harder, QUICK_EXTRA_FAIL more on the chance it goes bad. The inbounder values it against the safe pass by what the saved
// clock is worth (QUICK_POINTS_PER_UNIT, room gained and carry saved in one) less the extra fail times INBOUND_TURNOVER_POINTS, and picks with his onBallIQ. First guesses.
export const QUICK_SAVED_UNITS = UNITS_PER_SECOND;
export const QUICK_EXTRA_FAIL = 0.016;
export const QUICK_POINTS_PER_UNIT = 0.02 / UNITS_PER_SECOND;
export const INBOUND_TURNOVER_POINTS = 1.2;
// The values differ by a few hundredths of a point, so the pick sees them times this.
export const INBOUND_VALUE_SCALE = 5;

// The set play after a timeout: the second receiver screens the first receiver's defender, who is held back by the screen's gap (plays/ballScreen.js
// getScreenGapFeet) and the pass is safer: it goes bad SET_PLAY_FAIL_SCALE of the usual. The inbounder values it as the gap's room (SET_PLAY_POINTS_PER_FOOT per foot) plus the risk saved.
export const SET_PLAY_FAIL_SCALE = 0.4;
export const SET_PLAY_POINTS_PER_FOOT = 0.02;
export const SET_PLAY_SCREEN_FEET = 2.5;
