import { getDefenderStance, getRunStart } from "../movers/moverModel.js";
import { getReachInSeconds, getSecondsToRun } from "../movers/moverSpeed.js";
import { distanceBetween, stepToward } from "../movers/geometry.js";
import { getStanceShell } from "./floorReaders.js";
import { SETTLE_ON, SETTLE_MIN_FEET } from "../../../data/match3/moverConfig.js";

// Rules (rule-inventory): DEF-01.
// The defense settles while an action is played: the planner asks this for more intentions: every defender that the action does not move walks toward his stance
// against his man as far as his speed takes him in the action's seconds. Without it a defender who was late after the bring-up stayed late for the whole possession (shooters 12 ft open on
// average). The hook is set on the context (`context.settle`) so the movers' folder does not read the flow's, and it is asked only by the callers that pass `{ settle: true }` as `others` (the off-ball beat and the pass's closeout): a drive, a screen, a post move or a rebound has its own defenders with duties.
export function createSettling(context) {
  return function settle(intentions, ignore) {
    if (!SETTLE_ON || intentions.length === 0) {
      return intentions;
    }
    const floor = context.floor;
    let seconds = 0;
    for (const intention of intentions) {
      const mover = floor.byId[intention.id];
      const player = context.offense.byId[intention.id] || context.defense.byId[intention.id];
      const run = mover === undefined || player === undefined ? 0 : getSecondsToRun(player, distanceBetween(mover, intention.to), false, context.ratingContext, getRunStart(mover, intention.to), floor.ball.holder === intention.id);
      seconds = Math.max(seconds, intention.minSeconds || 0, run);
    }
    if (seconds <= 0) {
      return intentions;
    }
    const busy = new Set(intentions.map(function (intention) { return intention.id; }).concat(ignore));
    const more = [];
    for (const key of Object.keys(context.matchup)) {
      const manId = Number(key);
      const defenderId = context.matchup[manId];
      const man = floor.byId[manId];
      const defender = floor.byId[defenderId];
      if (busy.has(defenderId) || man === undefined || defender === undefined) {
        continue;
      }
      const stance = getDefenderStance(man, manId === context.handlerId, getStanceShell(context, manId));
      if (distanceBetween(defender, stance) < SETTLE_MIN_FEET) {
        continue;
      }
      const reach = getReachInSeconds(context.defense.byId[defenderId], seconds, false, context.ratingContext);
      more.push({ id: defenderId, kind: "relocate", to: stepToward(defender, stance, reach) });
    }
    return intentions.concat(more);
  };
}
