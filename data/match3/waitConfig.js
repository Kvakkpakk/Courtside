// The wait (27 Dec, Ola: "in general a ballhandler should have the option to wait, costing action(s), and in that way let more off-ball stuff happen"). First guesses, not tuned.

// What a wait costs on the clock (units, which are seconds).
export const WAIT_UNITS = 1;
// The points a wait is worth less than its gain, for the clock it burns and the handler standing still (taken off the value besides the loss risk).
export const WAIT_COST = 0.01;
// The base chance that the handler loses the ball while he waits (the same function as the dribbling actions; a loose handle and quick hands raise it).
export const WAIT_TURNOVER_BASE = 0.01;
