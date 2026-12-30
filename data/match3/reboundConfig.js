// The real rebound (js/match3/rebound). The board numbers (rating mix, close radius, decay lengths, box-out, offence multiplier, landing radius, board clamp, the call's
// values and noise, the outlet estimate) are the old data in data/match/outcomeConfig.js and stay there as data. These are the numbers new to match3. First guesses, to tune.

// While the ball is in the air everybody runs, for this many units (seconds); the board is read from where each one got to.
export const FLIGHT_UNITS = 1;
// A defender who boxes out his man stands this far from him toward the rim, in feet.
export const BOX_STANCE_FEET = 1.5;
// Under the rim the ends are pushed apart: a man and the defender who boxes him out may stand this close (shoulders touching), everybody else this far, in feet; the number of
// passes the push gets.
export const BOX_CONTACT_FEET = 1.3;
export const CROWD_FEET = 3.5;
export const CROWD_PASSES = 40;
// How the call's noise becomes a softmax temperature: the temperature is the old noise standard deviation (from defensive IQ) times this.
export const CALL_TEMPERATURE_PER_NOISE = 1;
// The rebounder's run to the spot after the flight is at most this long, in feet.
export const GRAB_FEET = 4;
// A run shorter than this is no run (he takes the ball where he stands), in feet.
export const MIN_GRAB_RUN_FEET = 0.5;
// The rebounder's run only ends where nobody is closer than this, in feet; else he takes the ball where he stands.
export const GRAB_CLEAR_FEET = 1.8;
