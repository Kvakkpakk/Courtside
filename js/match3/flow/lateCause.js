import { getDefenderStance, needsTurn } from "../movers/moverModel.js";
import { getSecondsToRun } from "../movers/moverSpeed.js";
import { distanceBetween } from "../movers/geometry.js";
import { getStanceShell } from "./floorReaders.js";
import { makeBecause } from "../events/because.js";
import * as breakConfig from "../../../data/match3/breakConfig.js";
import * as causeConfig from "../../../data/match3/lateCauseConfig.js";

// Why a defender is late at the bring-up (Ola, 29 Dec: a coach wants to know who did well). Pure: `lateBySeconds` is how long after the step ends he gets to his stance, `delay` his
// reaction time (a steal), `defenderSeconds` the time his own run takes and `atManPaceSeconds` the time the same run would take at his man's pace. Returns the cause id or null
// (not late): surprise when the delay alone cost him the arrival, pace when he would have been in time at his man's pace, start when he was too far even for that.
export function getLateCause(lateBySeconds, delay, defenderSeconds, atManPaceSeconds, stepSeconds) {
  if (lateBySeconds <= causeConfig.LATE_CAUSE_MIN_SECONDS) {
    return null;
  }
  if (delay > 0 && defenderSeconds <= stepSeconds) {
    return "surprise";
  }
  return atManPaceSeconds <= stepSeconds ? "pace" : "start";
}

// The reasons for the carry of the bring-up (call before the plan is applied: it reads the floor as the step starts): one for every defender who will be late. `stepSeconds` is the
// seconds the step lasts on the floor.
export function getLateCauses(context, setup, targetOf, stepSeconds) {
  const floor = context.floor;
  const rc = context.ratingContext;
  const reasons = [];
  for (const manId of setup.offense.assignment) {
    const defenderId = context.matchup[manId];
    const stance = getDefenderStance(targetOf[manId], false, getStanceShell(context, manId));
    const delay = context.surprised.includes(defenderId) ? breakConfig.STEAL_REACTION_SECONDS : 0;
    const defenderSeconds = getSecondsToRun(context.defense.byId[defenderId], distanceBetween(floor.byId[defenderId], stance), needsTurn(floor.byId[defenderId], stance), rc);
    const atManPaceSeconds = getSecondsToRun(context.offense.byId[manId], distanceBetween(floor.byId[defenderId], stance), needsTurn(floor.byId[defenderId], stance), rc);
    const cause = getLateCause(delay + defenderSeconds - stepSeconds, delay, defenderSeconds, atManPaceSeconds, stepSeconds);
    if (cause !== null) {
      reasons.push(makeBecause(cause, { manId, defenderId, zone: setup.offense.zoneOf[manId] }));
    }
  }
  return reasons;
}
