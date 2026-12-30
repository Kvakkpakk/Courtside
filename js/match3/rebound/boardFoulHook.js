// The foul on the boards, called from the rebound. A rebound can end in a foul and a foul can end in a rebound (the last
// free throw missed), so rebound/runRebound.js and fouls/playFouls.js need each other. playFouls.js registers runBoardFoul
// here when it loads, and the rebound calls it through callBoardFoul, so neither file imports the other.
let boardFoul = null;

export function setBoardFoul(fn) {
  boardFoul = fn;
}

export function callBoardFoul(context, helpers, pick) {
  if (boardFoul === null) {
    throw new Error("callBoardFoul called before fouls/playFouls.js was loaded");
  }
  return boardFoul(context, helpers, pick);
}
