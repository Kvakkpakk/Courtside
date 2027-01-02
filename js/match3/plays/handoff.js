import { snapshotFloor } from "../movers/moverModel.js";
import { addFrame, pushEvent } from "../events/eventWriter.js";
import { loseBall } from "./dribbleAction.js";
import { playScreen, getScreen } from "./ballScreen.js";
import { pickNext } from "./nextPick.js";
import { getBestHandoff } from "./handoffValue.js";
import { zoneOf } from "../movers/geometry.js";
import { spend } from "../core/clock.js";
import { getFollowIntention } from "../drive/drivePlan.js";
import { planChoreography, applyChoreography, writeChoreography } from "../movers/choreography.js";

// The handoff. The handler may hand the ball to a teammate who stands in a zone next to his and runs to a new place (plays/handoffValue.js: a place next to the handler's zone, at his level or
// further out). It is an off-ball screen with the ball: the handler walks with it to the line the teammate's defender has to run, the teammate waits for the screen and runs off it (as the off-ball
// man does, plays/offBallMove.js), and at the screen the ball changes hands. The man who gets it is then the handler and the man who handed it over is the screener, so the ball screen is
// played at once (coverage over, under or switch; the screener's roll, pop, stay or slip). The walk and the run take whole units, the screen what it costs. The exchange can lose the ball.

function options(context) {
  const list = [];
  for (const mover of context.floor.movers) {
    const handoff = mover.side === "offense" && mover.id !== context.handlerId ? getBestHandoff(context, mover.id) : null;
    if (handoff !== null) {
      list.push({ id: "handoff:" + mover.id, value: handoff.value, own: handoff.own, cost: handoff.cost, detail: { receiverId: mover.id, side: handoff.side, place: handoff.place } });
    }
  }
  return list;
}

// The giver's walk with the ball to the screen (his defender goes with him) and the receiver's run off it, his defender following: one plan, whole units spent first so the event and its frame
// carry the same second.
function moveToScreen(context, helpers, giverId, handoff) {
  spend(helpers.clock, handoff.units);
  const plan = planChoreography(context, [
    { id: giverId, kind: "carry", to: handoff.meet, exact: true, minSeconds: handoff.walkSeconds },
    getFollowIntention(context, giverId, handoff.meet, handoff.walkSeconds),
    { id: handoff.receiverId, kind: "move", to: handoff.place, minSeconds: handoff.run.seconds, delay: handoff.walkSeconds },
    handoff.run.follow,
  ]);
  const moves = writeChoreography(helpers.log, plan);
  applyChoreography(context.floor, plan);
  return moves;
}

// The handoff is a ball screen with the ball handed over first: the exchange can lose the ball; then the man who got it is the handler, the man who handed it over sets the screen, and the
// ball screen is played (coverage, the screener's end, the roll; plays/ballScreen.js).
function resolve(context, optionId, helpers) {
  const receiverId = Number(optionId.split(":")[1]);
  const handlerId = context.handlerId;
  const handoff = getBestHandoff(context, receiverId);
  const handlerDefenderId = context.matchup[handlerId];
  const frameBefore = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
  const moves = moveToScreen(context, helpers, handlerId, handoff);
  const event = pushEvent(helpers.log, "handoff", handlerId, { receiverId, defenderId: context.matchup[receiverId], handlerDefenderId, walkUnits: handoff.units, toZone: zoneOf(handoff.place) });
  event.fromFrameId = frameBefore;
  event.moves = moves;
  const giverLost = loseBall(context, helpers, context.offense.byId[handlerId], context.defense.byId[handlerDefenderId], handoff.giverLoss);
  if (giverLost !== null) {
    event.result = "lost";
    event.frameId = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
    return giverLost;
  }
  context.floor.ball.holder = receiverId;
  delete context.floor.ball.point;
  const receiverLost = loseBall(context, helpers, context.offense.byId[receiverId], context.defense.byId[context.matchup[receiverId]], handoff.receiverLoss);
  if (receiverLost !== null) {
    event.result = "lost";
    event.frameId = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
    return receiverLost;
  }
  event.result = "handed";
  event.frameId = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
  context.handlerId = receiverId;
  context.caught = true;
  delete context.assistId;
  context.step += 1;
  // The run has moved the men: when the screen can no longer be set where they ended (the drive target is taken), the receiver simply has the ball and picks.
  if (getScreen(context, handlerId) === null) {
    return pickNext(context, helpers);
  }
  return playScreen(context, helpers, handlerId, handoff.side);
}

export const handoff = {
  id: "handoff",
  requires: function (context) {
    return context.floor.movers.some(function (mover) { return mover.side === "offense" && mover.id !== context.handlerId; });
  },
  options,
  resolve,
  moves: function (result) {
    return result.moves || [];
  },
  events: ["handoff", "screen", "roll", "turnover", "pass", "catch", "shot", "drive", "rebound"],
};
