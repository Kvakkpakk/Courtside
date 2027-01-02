import { UNITS_PER_SECOND } from "./timeConfig.js";
// The wait (a ball handler has the option to wait, costing action(s), and so lets more off-ball stuff happen). First guesses, not tuned.

// What a wait costs on the clock (units, which are seconds).
export const WAIT_UNITS = UNITS_PER_SECOND;
// The points a wait is worth less than its gain, for the clock it burns and the handler standing still (taken off the value besides the loss risk).
export const WAIT_COST = 0.01;
// The base chance that the handler loses the ball while he waits (the same function as the dribbling actions; a loose handle and quick hands raise it).
export const WAIT_TURNOVER_BASE = 0.01;

// The high post playmaking (a move of the high post card, once each time he stands in the high post): a wait of the same time and cost in which the off-ball men get two beats, not one.
// Its worth is the wait's potential times this factor (the second beat adds less than the first: the best man has moved, and the men overlap). First guess.
export const PLAYMAKING_POTENTIAL_FACTOR = 1.5;
