import { COURT3_BENCH, COURT3_BENCH_X, COURT3_SEATED } from "../../data/match3/court3ViewConfig.js";

// The seats of the bench players (31 Dec, Ola "shouldn't there be bench players sitting on the benches?"): COURT3_BENCH.seats seats along a team's bench (floor3.js draws them). Which man sits
// where is kept by the record (gameRecord.js): the men off the court sit in order of the roster at the start, and a man who goes off takes the seat of the man who comes on.
// The spot of a seat: the middle of the seat; { x, y, look } (look: see COURT3_SEATED).
// How far below the seat's spot on the screen (in front of the bench, whatever way the camera is turned) a man's feet are: to the bench's front edge and `feetFeet` past it, all on one row.
export function getFeetBelowFeet() {
  return COURT3_BENCH.depth / 2 + COURT3_SEATED.feetFeet;
}

export function getSeatSpot(side, index) {
  const pitch = (COURT3_BENCH.length - 0.6) / COURT3_BENCH.seats;
  const seat = Math.min(index, COURT3_BENCH.seats - 1);
  const look = COURT3_SEATED.looks[seat];
  // The spot is the middle of the seat; the renderer draws the man with his feet a little below the bench on the screen (getFeetBelowFeet).
  const y = COURT3_BENCH.y;
  return { x: COURT3_BENCH_X[side] - COURT3_BENCH.length / 2 + 0.3 + (seat + 0.5) * pitch, y, look };
}
