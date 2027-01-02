import { distanceBetween, getRim } from "../movers/geometry.js";
import { COURT_LENGTH_FEET } from "../../../data/match3/courtGeometryConfig.js";
import { getSecondsToRun } from "../movers/moverSpeed.js";
import { getRunStart, needsTurn } from "../movers/moverModel.js";

// The race of the break, read one pair at a time (the break's switch and the rebound's call to retreat both use it): a runner and the defender who has to stop him, both running to `place`.
// `runner` and `defender` are { mover, player } (the mover as he stands on the floor now, the player for his ratings). Returns how many seconds the defender arrives after the runner:
// positive when the runner gets there first, negative when the defender does. The runner counts his carried speed and, with the ball, a slower run; the defender counts his reaction
// (`reactionSeconds`), his turn and his carried speed.
export function getRaceLead(ratingContext, runner, defender, place, carrying, reactionSeconds) {
  const runnerSeconds = getSecondsToRun(runner.player, distanceBetween(runner.mover, place), false, ratingContext, getRunStart(runner.mover, place), carrying);
  const defenderSeconds = reactionSeconds + getSecondsToRun(defender.player, distanceBetween(defender.mover, place), needsTurn(defender.mover, place), ratingContext, getRunStart(defender.mover, place));
  return defenderSeconds - runnerSeconds;
}

// The place under the basket a break runs to, seen from the frame of the side that still has the ball in the air: the basket that side defends, at the other end of the court.
export function getDefendedRimPlace() {
  const rim = getRim();
  return { x: rim.x, y: COURT_LENGTH_FEET - rim.y };
}
