import { spend } from "../core/clock.js";
import * as config from "../../../data/match3/handoffConfig.js";
import * as timeConfig from "../../../data/match3/timeConfig.js";
import { planChoreography, applyChoreography, writeChoreography } from "../movers/choreography.js";
import { snapshotFloor } from "../movers/moverModel.js";
import { addFrame, pushEvent } from "../events/eventWriter.js";
import { getDefendersNow } from "../movers/defendersNow.js";
import { loseBall } from "./dribbleAction.js";
import { pickNext } from "./nextPick.js";
import { runHandoffSwitch } from "../coverage/coverageChoice.js";
import { getHandoff, isHandoffSpot } from "./handoffValue.js";

// The handoff (27 Dec, Ola's design). A teammate has moved to a zone next to the handler, from another zone next to him, at the handler's level or further out (isHandoffSpot,
// the off-ball beat makes the moves). The handler may hand him the ball: the receiver runs on with it, away from the handler, whose body screens the receiver's defender (the gap is
// the ball screen's: his screener card against the defender's screen navigation), and he picks again as after a catch. The exchange can lose the ball. The handler's other way to use
// the man is the ball screen (a drive with him as the screener), which is offered as before. The two defenders may switch after it (coverage/coverageChoice.js runHandoffSwitch, 27 Dec).

function getSpots(context) {
  return context.floor.movers.filter(function (mover) {
    return mover.side === "offense" && mover.id !== context.handlerId && context.cameFrom !== undefined && isHandoffSpot(context, mover.id, mover, context.cameFrom[mover.id]);
  });
}

function options(context) {
  const defendersNow = getDefendersNow(context);
  return getSpots(context).map(function (mover) {
    const handoff = getHandoff(context, mover.id, mover, defendersNow);
    return {
      id: "handoff:" + mover.id, value: handoff.value, own: handoff.own, cost: config.HANDOFF_UNITS + timeConfig.SHOT_UNITS,
      detail: { receiverId: mover.id, open: Math.round(handoff.open * 10) / 10, gapFeet: Math.round(handoff.gap * 10) / 10, chance: handoff.chance },
    };
  });
}

function resolve(context, optionId, helpers) {
  const receiverId = Number(optionId.split(":")[1]);
  const handlerId = context.handlerId;
  const handoff = getHandoff(context, receiverId, context.floor.byId[receiverId], getDefendersNow(context));
  const handlerDefenderId = context.matchup[handlerId];
  const frameBefore = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
  spend(helpers.clock, config.HANDOFF_UNITS);
  const event = pushEvent(helpers.log, "handoff", handlerId, { receiverId, defenderId: handoff.defenderId, handlerDefenderId, gapFeet: Math.round(handoff.gap * 10) / 10, units: config.HANDOFF_UNITS });
  event.fromFrameId = frameBefore;
  const lost = loseBall(context, helpers, context.offense.byId[handlerId], context.defense.byId[handlerDefenderId], handoff.lossChance);
  if (lost !== null) {
    event.result = "lost";
    event.frameId = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
    return lost;
  }
  const plan = planChoreography(context, [{ id: receiverId, kind: "cut", to: handoff.place, minSeconds: handoff.seconds }, { ...handoff.follow, to: handoff.heldEnd }], [[handlerId, receiverId], [handoff.defenderId, handlerId, "brush"]]);
  event.result = "handed";
  event.moves = writeChoreography(helpers.log, plan);
  applyChoreography(context.floor, plan);
  context.floor.ball.holder = receiverId;
  delete context.floor.ball.point;
  event.openFeet = Math.round(Math.hypot(context.floor.byId[handoff.defenderId].x - context.floor.byId[receiverId].x, context.floor.byId[handoff.defenderId].y - context.floor.byId[receiverId].y) * 10) / 10;
  event.frameId = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
  context.handlerId = receiverId;
  event.switched = runHandoffSwitch(context, handlerId);
  context.caught = true;
  delete context.assistId;
  delete context.cameFrom[receiverId];
  context.step += 1;
  return pickNext(context, helpers);
}

export const handoff = {
  id: "handoff",
  requires: function (context) {
    return getSpots(context).length > 0;
  },
  options,
  resolve,
  moves: function (result) {
    return result.moves || [];
  },
  events: ["handoff", "turnover", "pass", "catch", "shot", "drive", "rebound"],
};
