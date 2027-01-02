import { HEX_WIDTH_FEET, HEX_TOP_SPEED_FEET } from "../../../data/match3/hexConfig.js";
import { getSecondsToRun, getTurnSeconds } from "../movers/moverSpeed.js";

// How fast a man crosses the hexes. One tick is the time the fastest possible man takes to cross one hex; no one is quicker than a hex a tick.
// The schedule of a man is the tick by which he can have taken each of his first hexes, from his own race numbers (the rating stack, the acceleration from a standing start, the turn before he
// sets off), the same as `getSecondsToRun` gives for the feet. The path finder (hexPaths.js) keeps a man to it.
//   getStepTicks(player, context, count, mustTurn, headStart, carrying) -> [tick of the 1st hex, of the 2nd,...]

// Engine seconds in one tick.
export const HEX_TICK_SECONDS = HEX_WIDTH_FEET / HEX_TOP_SPEED_FEET;

export function getStepTicks(player, context, count, mustTurn, headStart = 0, carrying = false) {
  const ticks = [];
  for (let k = 1; k <= count; k++) {
    const seconds = getSecondsToRun(player, k * HEX_WIDTH_FEET, mustTurn, context, headStart, carrying);
    ticks.push(Math.max(Math.ceil(seconds / HEX_TICK_SECONDS - 1e-9), k === 1 ? 1 : ticks[k - 2] + 1));
  }
  return ticks;
}

// The ticks of a turn of 180 degrees for this man (his turn seconds, the same the schedule charges at the start when he must turn).
export function getTurnTicks(player, context) {
  return Math.ceil(getTurnSeconds(player, context) / HEX_TICK_SECONDS - 1e-9);
}
