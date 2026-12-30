// The coach's timeouts (27 Dec; GAME-11, carried from data/match/gameConfig.js; the counts per period are the rules record's `timeoutsPerQuarter`, `timeoutsLastQuarter` and `timeoutsPerOvertime`).
// A coach with a timeout left calls one when it is worth more than what he gives up, valued in points per possession over the next TIMEOUT_LOOKAHEAD_POSSESSIONS: what the rest is worth
// (both fives get TIMEOUT_ENERGY_RECOVERY, so the more tired team gains more: the difference of what each five gets back in strength, times TIMEOUT_REST_POINTS_PER_STRENGTH) and, when the
// start is a live ball (a timeout is then the stop that opens the window for changes), what the changes he would make are worth. Against it stands the timeout he could use later:
// TIMEOUT_KEEP_POINTS times the share of the period left, divided by the timeouts he has (a timeout about to be lost costs nothing). His read is off by TIMEOUT_READ_NOISE_POINTS, and of the
// energies by his fatigue management. Left out until they exist in match3: the shaken defenders and the set play on the inbound. First guesses.
export const TIMEOUT_LOOKAHEAD_POSSESSIONS = 8;
export const TIMEOUT_REST_POINTS_PER_STRENGTH = 0.008;
export const TIMEOUT_KEEP_POINTS = 0.1;
export const TIMEOUT_READ_NOISE_POINTS = 0.01;
export const TIMEOUT_ENERGY_RECOVERY = 3;
