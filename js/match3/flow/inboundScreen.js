import { distanceBetween, stepToward, keepInBounds } from "../movers/geometry.js";
import { planChoreography, applyChoreography, writeChoreography } from "../movers/choreography.js";
import { getScreenGapFeet } from "../plays/ballScreen.js";
import { spend } from "../core/clock.js";
import { snapshotFloor } from "../movers/moverModel.js";
import { addFrame } from "../events/eventWriter.js";
import * as timeConfig from "../../../data/match3/timeConfig.js";
import * as config from "../../../data/match3/inboundOptionsConfig.js";

// The set play of the inbound after a timeout (flow/inbound.js; data/match3/inboundOptionsConfig.js): the second receiver walks to the first receiver's defender and screens him, the
// defender is held back by the screen's gap (moved that far from the receiver, along the line from the receiver through him) and the pass goes bad less often.

export function getSetPlayGap(context, roles) {
  return getScreenGapFeet(context.offense.byId[roles.secondId], context.defense.byId[context.matchup[roles.handlerId]], context.ratingContext);
}

// What the inbounder sees in it, in points: the room of the gap and the risk the safer pass saves.
export function getSetPlayValue(context, roles, failChance, turnoverPoints) {
  return getSetPlayGap(context, roles) * config.SET_PLAY_POINTS_PER_FOOT + failChance * (1 - config.SET_PLAY_FAIL_SCALE) * turnoverPoints;
}

// Plays the screen: the two moves (the screener to the defender's near side, the defender held). Returns the moves written for the event.
export function runSetPlay(context, roles) {
  const floor = context.floor;
  const defenderId = context.matchup[roles.handlerId];
  const defender = floor.byId[defenderId];
  const receiver = floor.byId[roles.handlerId];
  const screenPoint = stepToward(defender, receiver, config.SET_PLAY_SCREEN_FEET);
  // The defender is held behind the screen: the receiver ends the gap further from him, along the same line (kept on the court).
  const clear = keepInBounds(stepToward(defender, receiver, distanceBetween(receiver, defender) + getSetPlayGap(context, roles)), 1);
  const plan = planChoreography(context, [{ id: roles.secondId, kind: "screen", to: screenPoint, exact: true, minSeconds: 1 }, { id: roles.handlerId, kind: "relocate", to: clear, minSeconds: 1 }], [[roles.secondId, defenderId, "brush"]]);
  applyChoreography(floor, plan);
  // The walk takes the clock it takes (whole units), and the floor after it is a frame of its own.
  spend(context.clock, Math.max(timeConfig.MIN_ACTION_UNITS, Math.ceil(plan.seconds)));
  const moves = writeChoreography(context.log, plan);
  addFrame(context.log, snapshotFloor(floor, context.log.attackDir));
  return moves;
}
