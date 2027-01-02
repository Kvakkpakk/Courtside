import { UNITS_PER_SECOND } from "./timeConfig.js";
// The real rebound (js/match3/rebound). The board numbers (rating mix, close radius, decay lengths, box-out, offence multiplier, landing radius, board clamp, the call's
// values and noise, the outlet estimate) are the old data in data/match/outcomeConfig.js and stay there as data. These are the numbers new to match3. First guesses, to tune.

// While the ball is in the air everybody runs, for this many units (seconds); the board is read from where each one got to.
export const FLIGHT_UNITS = UNITS_PER_SECOND;
// A defender who boxes out his man stands this far from him toward the rim, in feet.
export const BOX_STANCE_FEET = 1.5;
// How the call's noise becomes a softmax temperature: the temperature is the noise standard deviation (from defensive IQ) times this.
export const CALL_TEMPERATURE_PER_NOISE = 1;
// Who can win the board: after the flight only the men who stand within this many feet of the ring the ball comes down on are in
// the weighted draw; if nobody does, the man nearest to the ring has it. First guess, to tune.
export const BOARD_ELIGIBLE_FEET = 6;
