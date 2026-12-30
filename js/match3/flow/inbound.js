import { spend, resetShotClock } from "../core/clock.js";
import { distanceBetween, stepToward } from "../movers/geometry.js";
import { getReachInSeconds, getSecondsToRun } from "../movers/moverSpeed.js";
import { planChoreography, applyChoreography, writeChoreography } from "../movers/choreography.js";
import { getDefenderStance, snapshotFloor } from "../movers/moverModel.js";
import { addFrame, pushEvent } from "../events/eventWriter.js";
import { getPassChances, resolvePass } from "../drive/passing.js";
import { getDefendersNow, getStanceShell } from "./floorReaders.js";
import { getInboundRoles, getInboundPlaces } from "./inboundRoles.js";
import { runTransition } from "./transition.js";
import { runBringUp } from "./advance.js";
import { getSetPlayValue, runSetPlay } from "./inboundScreen.js";
import { choosePress, getPressStance, runPressFoul, runFiveSeconds } from "./press.js";
import { SECOND_RECEIVER_WEIGHT } from "../../../data/match3/pressConfig.js";
import * as optionConfig from "../../../data/match3/inboundOptionsConfig.js";
import { chooseOption } from "../core/decide.js";
import { getRating } from "../core/ratings.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import * as timeConfig from "../../../data/match3/timeConfig.js";

// The inbound (docs/planned/flow-plan.md, "The inbound"; rule-inventory INB-01, INB-02, POS-40; match.md "the inbound"): after a made basket (from behind the baseline) and after a
// dead ball (from the sideline). The floor of the possession before has been turned (turnFloor). In order:
//   1. the ten go to their places: the inbounder out of bounds (a straight walk, the lines do not stop him), the receivers and the runner where the drawing has them, the other
//      five (the old team) run back toward their stance against the men's places, as far as their speed takes them in the units the others need (a late defender is a real state);
//   2. the inbounder looks up the floor: a long pass to a runner who is ahead of his man is the break option of flow/transition.js (he cannot run it himself);
//   3. else the safe inbound: the one pass of the engine (drive/passing.js) to the bring-up man, which can be taken; then the way into the set as after a rebound (advance.js).
// The press (27 Dec, flow/press.js): the level is a stance of the defenders; a press foul and the five seconds are checked before the pass; the inbounder may throw to the second receiver
// when the first is denied. Not here: the set play after a timeout and the quick advance (flow-plan.md).

// The side the ball went out on (the sideline inbound): where it lies, else the right.
function getSide(floor) {
  const at = floor.deadAt !== undefined ? floor.deadAt : floor.ball.point;
  return at !== undefined && at.x < 0 ? -1 : 1;
}

// The moves of the formation: the inbounder walks straight to his spot out of bounds, the others are planned by the mover layer, the defenders go toward their stance.
function planFormation(context, roles, places, units, level) {
  const floor = context.floor;
  const rc = context.ratingContext;
  const intentions = [];
  for (const id of Object.keys(places).map(Number)) {
    if (id !== roles.inbounderId) {
      intentions.push({ id, kind: "relocate", to: places[id] });
    }
  }
  for (const manId of Object.keys(context.matchup).map(Number)) {
    const defenderId = context.matchup[manId];
    const stance = getPressStance(level, roles, places, manId) || getDefenderStance(places[manId], manId === roles.handlerId, getStanceShell(context, manId));
    const reach = getReachInSeconds(context.defense.byId[defenderId], units, false, rc);
    intentions.push({ id: defenderId, kind: "relocate", to: stepToward(floor.byId[defenderId], stance, reach), minSeconds: units });
  }
  const plan = planChoreography(context, intentions, []);
  const mover = floor.byId[roles.inbounderId];
  const to = places[roles.inbounderId];
  const seconds = getSecondsToRun(context.offense.byId[roles.inbounderId], distanceBetween(mover, to), false, rc);
  plan.moves.push({ id: mover.id, kind: "relocate", from: { x: mover.x, y: mover.y }, via: null, to, delay: 0, seconds, intention: { id: mover.id, kind: "relocate", to } });
  plan.seconds = Math.max(plan.seconds, seconds);
  return plan;
}

// Everyone's time to be in place: the offence's own runs (the inbounder's too), at least one unit.
function getFormationUnits(context, places) {
  const rc = context.ratingContext;
  let most = 0;
  for (const id of Object.keys(places).map(Number)) {
    const mover = context.floor.byId[id];
    most = Math.max(most, getSecondsToRun(context.offense.byId[id], distanceBetween(mover, places[id]), false, rc));
  }
  return Math.max(timeConfig.MIN_ACTION_UNITS, Math.ceil(most));
}

// The inbounder's target: the first receiver, or the second when the pass to him completes so much more often that the first's lead, at SECOND_RECEIVER_WEIGHT, is gone (a denied first
// receiver is the reason to look for the other).
function getTarget(context, roles, from) {
  const passer = context.offense.byId[roles.inbounderId];
  const defenders = getDefendersNow(context);
  const options = [roles.handlerId, roles.secondId].map(function (id, index) {
    const to = { x: context.floor.byId[id].x, y: context.floor.byId[id].y };
    const chances = getPassChances(context, passer, from, to, defenders);
    return { id, to, chances, score: chances.complete * (index === 0 ? 1 : SECOND_RECEIVER_WEIGHT) };
  });
  return options[1].score > options[0].score ? options[1] : options[0];
}

// The inbounder's pick between the safe pass and the quick advance (data/match3/inboundOptionsConfig.js): the saved clock against the extra risk, seen times INBOUND_VALUE_SCALE, with his onBallIQ.
export function pickOption(context, roles, target, afterTimeout) {
  const quick = optionConfig.QUICK_SAVED_UNITS * optionConfig.QUICK_POINTS_PER_UNIT - optionConfig.QUICK_EXTRA_FAIL * optionConfig.INBOUND_TURNOVER_POINTS;
  const list = [{ id: "safe", value: 0 }, { id: "quick", value: quick * optionConfig.INBOUND_VALUE_SCALE }];
  if (afterTimeout) {
    list.push({ id: "screen", value: getSetPlayValue(context, roles, target.chances.failChance, optionConfig.INBOUND_TURNOVER_POINTS) * optionConfig.INBOUND_VALUE_SCALE });
  }
  context.step += 1;
  const pick = chooseOption(list, { seed: context.seed, door: context.door, possession: context.possession, actorId: roles.inbounderId, step: context.step, iq: getRating(context.offense.byId[roles.inbounderId], "onBallIQ", context.ratingContext), rollName: ROLL_NAMES.INBOUND_PICK });
  return pick.id;
}

export function runInbound(context, setup) {
  const floor = context.floor;
  const helpers = { log: context.log, clock: context.clock };
  const rc = context.ratingContext;
  const kind = setup.how === "madeBasket" ? "baseline" : "sideline";
  const roles = getInboundRoles(setup, rc);
  const places = getInboundPlaces(kind, roles, getSide(floor), floor.deadAt === undefined ? undefined : floor.deadAt.y);
  const units = getFormationUnits(context, places);
  const level = choosePress(context, context.defense.scheme);
  const plan = planFormation(context, roles, places, units, level);
  applyChoreography(floor, plan);
  // The NBA rule (Ola, 27 Dec, option B): the game clock runs while the inbounder walks out and the others set up, but the shot clock starts only when the inbound pass is touched in play.
  spend(context.clock, units);
  resetShotClock(context.clock, false);
  floor.ball.holder = roles.inbounderId;
  delete floor.ball.point;
  context.handlerId = roles.inbounderId;
  const event = pushEvent(context.log, "inbound", roles.inbounderId, { kind, receiverId: roles.handlerId, runnerId: roles.runnerId, units, press: level, shotClock: context.clock.shotClock });
  event.moves = writeChoreography(context.log, plan);
  event.frameId = addFrame(context.log, snapshotFloor(floor, context.log.attackDir));
  context.step += 1;

  context.inbounding = true;
  const early = runTransition(context, helpers);
  context.inbounding = false;
  if (early !== undefined) {
    return early;
  }
  const fouled = runPressFoul(context, helpers, level, roles);
  if (fouled !== null) {
    return fouled;
  }
  const from = { x: floor.byId[roles.inbounderId].x, y: floor.byId[roles.inbounderId].y };
  const target = getTarget(context, roles, from);
  const late = runFiveSeconds(context, helpers, roles.inbounderId, target.chances.complete);
  if (late !== null) {
    return late;
  }
  const option = pickOption(context, roles, target, setup.afterTimeout === true);
  const quick = option === "quick";
  let chances = target.chances;
  if (quick) {
    chances = { ...chances, failChance: chances.failChance + optionConfig.QUICK_EXTRA_FAIL, complete: chances.complete - optionConfig.QUICK_EXTRA_FAIL };
  } else if (option === "screen") {
    event.setPlay = runSetPlay(context, roles);
    event.setPlayFrameId = context.log.frames.length - 1;
    const fail = chances.failChance * optionConfig.SET_PLAY_FAIL_SCALE;
    chances = { ...chances, failChance: fail, complete: 1 - fail };
  }
  event.option = option;
  const pass = resolvePass(context, helpers, { passerId: roles.inbounderId, receiverId: target.id, from, to: target.to, chances });
  if (!pass.completed) {
    return pass.end === undefined ? { end: "turnover", points: 0 } : pass.end;
  }
  floor.ball.holder = target.id;
  context.handlerId = target.id;
  return runBringUp(context, { ...setup, how: "inbound", quick, offense: { ...setup.offense, bringUpId: target.id } });
}
