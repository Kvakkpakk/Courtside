import { chooseOption } from "../core/decide.js";
import { getContestFeet } from "../movers/contestFeet.js";
import { getRating } from "../core/ratings.js";
import { spend, toSeconds, toUnits } from "../core/clock.js";
import { rollChance } from "../core/rolls.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { distanceBetween, stepToward } from "../movers/geometry.js";
import { getReachInSeconds } from "../movers/moverSpeed.js";
import { planChoreography, applyChoreography, writeChoreography } from "../movers/choreography.js";
import { getRunStart, snapshotFloor } from "../movers/moverModel.js";
import { addFrame, pushEvent } from "../events/eventWriter.js";
import { getDefendersNow } from "./floorReaders.js";
import { getPassChances, resolvePass } from "../drive/passing.js";
import { takeShot, finishShot } from "../drive/finish.js";
import { getCarryTurnoverChance } from "./entryRoles.js";
import { switchForBreak } from "./breakSwitch.js";
import * as timeConfig from "../../../data/match3/timeConfig.js";
import * as config from "../../../data/match3/breakConfig.js";
import { getSpotPoint, getOffense, getBreakFollow, getOwnRun, handOutSpots } from "./breakSpots.js";

// Rules (rule-inventory): GAME-09, CPH-01.
// The fast break (docs/planned/flow-plan.md, decisions 1 and 2 of). The ball carrier (the rebounder, or the man who stole it) looks up the floor. Each teammate who
// would get to a spot ahead of his defender is an option "pass to him", he can "go" himself, or he can "bring it up" (the entry of flow/advance.js: the half-court set). The
// carrier picks by the one decision rule; no chance of a break is rolled. Each runner reads the floor: the spots (the rim and the corners) are valued with the same shot odds
// the plays use, from the places the defenders will have got to (a defender faces the other way and loses his turn: getSecondsToRun(..., mustTurn)); the runner furthest
// ahead picks first and the next takes the best of what is left (a greedy hand-out). The defence runs goal-side of the spot of the man it matches.

// The carrier's options: "pass:<id>" to each runner with a pick he gets to ahead of his defender, "go", and "bringUp".
function getBreakOptions(context, carrierId) {
  const picks = handOutSpots(context, carrierId);
  const options = [];
  const carrier = context.offense.byId[carrierId];
  for (const id of Object.keys(picks).map(Number)) {
    const pick = picks[id];
    if (pick.lead > config.MIN_LEAD_SECONDS) {
      const from = { x: context.floor.byId[carrierId].x, y: context.floor.byId[carrierId].y };
      const chances = getPassChances(context, carrier, from, pick.spot, pick.places);
      options.push({ id: "pass:" + id, value: pick.value * chances.complete - config.BREAK_VALUE_PREMIUM, own: pick.own * chances.complete, cost: Math.max(timeConfig.MIN_ACTION_UNITS, toUnits(pick.arrives)), detail: { pick, chances } });
    }
  }
  const own = getOwnRun(context, carrierId);
  if (own.lead > config.MIN_LEAD_SECONDS) {
    options.push({ id: "go", value: own.value - config.BREAK_VALUE_PREMIUM, own: own.own, cost: Math.max(timeConfig.MIN_ACTION_UNITS, toUnits(own.arrives)), detail: { pick: own } });
  }
  options.push({ id: "bringUp", value: config.HALF_COURT_FALLBACK_POINTS, cost: timeConfig.MIN_ACTION_UNITS });
  return { options, picks };
}

// The moves of the break: every attacker to his spot (the chosen runner to his, the other runners to theirs, the carrier trailing toward the top), every defender goal-side of
// the spot of his man, as far as `seconds` of running takes him.
function planBreakMoves(context, carrierId, chosenId, picks, own, seconds) {
  const intentions = [];
  const spotOf = {};
  for (const id of Object.keys(picks).map(Number)) {
    spotOf[id] = picks[id].spot;
  }
  spotOf[carrierId] = own === undefined ? getSpotPoint("top") : own.spot;
  if (own !== undefined) {
    for (const id of Object.keys(spotOf).map(Number)) {
      if (id !== carrierId && distanceBetween(spotOf[id], own.spot) < 1) {
        spotOf[id] = getSpotPoint("top");
      }
    }
  }
  const order = [chosenId].concat(getOffense(context).map(function (m) { return m.id; }).filter(function (id) { return id !== chosenId; }));
  for (const id of order) {
    const to = spotOf[id] === undefined ? getSpotPoint("top") : spotOf[id];
    const player = context.offense.byId[id];
    intentions.push({ id, kind: "run", to: stepToward(context.floor.byId[id], to, getReachInSeconds(player, seconds, false, context.ratingContext, 0, context.floor.ball.holder === id)), minSeconds: seconds });
  }
  for (const id of order) {
    const defenderId = context.matchup[id];
    // The defence keeps running for the gather and the release of the shot (SHOT_PREP_SECONDS), which the shot's own clock time covers; the valuation prices the same run.
    intentions.push(getBreakFollow(context, defenderId, id, spotOf[id] === undefined ? getSpotPoint("top") : spotOf[id], seconds + config.SHOT_PREP_SECONDS, id === chosenId));
  }
  // Each figure sets off with the speed he has (getRunStart toward his own target); the plan reads it as `headStart` and it is cleared again.
  const stealStart = {};
  for (const intention of intentions) {
    const mover = context.floor.byId[intention.id];
    stealStart[intention.id] = mover.headStart;
    mover.headStart = getRunStart(mover, intention.to);
  }
  const plan = planChoreography(context, intentions);
  for (const intention of intentions) {
    const mover = context.floor.byId[intention.id];
    if (stealStart[intention.id] === undefined) {
      delete mover.headStart;
    } else {
      mover.headStart = stealStart[intention.id];
    }
  }
  return plan;
}


function shootAt(context, helpers, shooterId, assistId, kind) {
  const floor = context.floor;
  const defenderId = context.matchup[shooterId];
  const open = getContestFeet(floor.byId[defenderId], floor.byId[shooterId]);
  floor.ball.holder = shooterId;
  delete floor.ball.point;
  context.handlerId = shooterId;
  const shot = takeShot(context, shooterId, kind, open, context.defense.byId[defenderId], getDefendersNow(context), assistId !== null, assistId, helpers);
  return finishShot(context, helpers, shot);
}

// Runs the break the carrier chose. Returns the end of the possession ({ end, points }), or undefined when he chose to bring it up (the caller goes on with the entry).
export function runTransition(context, helpers) {
  const carrierId = context.handlerId;
  // A live change (rebound, steal) is a break the defence has to sort out.
  switchForBreak(context);
  const { options, picks } = getBreakOptions(context, carrierId);
  context.step += 1;
  const choice = chooseOption(options, { seed: context.seed, door: context.door, possession: context.possession, actorId: carrierId, step: context.step, iq: getRating(context.offense.byId[carrierId], "onBallIQ", context.ratingContext) });
  if (choice.id === "bringUp") {
    return undefined;
  }
  const floor = context.floor;
  const passing = choice.id !== "go";
  const chosen = choice.detail.pick;
  const chosenId = passing ? chosen.runnerId : carrierId;
  const units = choice.cost;
  const plan = planBreakMoves(context, carrierId, chosenId, picks, passing ? undefined : chosen, toSeconds(units));
  applyChoreography(floor, plan);
  spend(context.clock, units);
  const event = pushEvent(context.log, "advance", carrierId, { how: "break", choice: choice.id, units, spot: chosen.spotId, leadSeconds: Math.round(chosen.lead * 100) / 100 });
  event.moves = writeChoreography(context.log, plan);
  event.frameId = addFrame(context.log, snapshotFloor(floor, context.log.attackDir));
  context.step += 1;
  if (!passing && rollChance(context.seed, context.possession, ROLL_NAMES.CARRY_TURNOVER, carrierId, getCarryTurnoverChance(context.offense.byId[carrierId], context.defense.byId[context.matchup[carrierId]], "rim", context.ratingContext), context.step)) {
    const lost = pushEvent(context.log, "turnover", carrierId, { cause: "carryLost", stealerId: null });
    floor.ball.holder = null;
    floor.ball.point = { x: floor.byId[carrierId].x, y: floor.byId[carrierId].y };
    lost.frameId = addFrame(context.log, snapshotFloor(floor, context.log.attackDir));
    return { end: "turnover", points: 0 };
  }
  if (passing) {
    const from = { x: floor.byId[carrierId].x, y: floor.byId[carrierId].y };
    const to = { x: floor.byId[chosenId].x, y: floor.byId[chosenId].y };
    const chances = getPassChances(context, context.offense.byId[carrierId], from, to, getDefendersNow(context));
    const pass = resolvePass(context, helpers, { passerId: carrierId, receiverId: chosenId, from, to, chances });
    if (!pass.completed) {
      return { end: "turnover", points: 0 };
    }
  }
  // The shot at the end of a break is a transition shot (the transition runner card).
  context.transition = true;
  return shootAt(context, helpers, chosenId, passing ? carrierId : null, chosen.kind);
}
