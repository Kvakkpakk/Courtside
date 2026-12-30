import { chooseOption } from "../core/decide.js";
import { getRating } from "../core/ratings.js";
import { spend } from "../core/clock.js";
import { rollChance } from "../core/rolls.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { distanceBetween, stepToward } from "../movers/geometry.js";
import { getReachInSeconds, getSecondsToRun } from "../movers/moverSpeed.js";
import { planChoreography, applyChoreography, writeChoreography } from "../movers/choreography.js";
import { getDefenderStance, getRunStart, needsTurn, snapshotFloor } from "../movers/moverModel.js";
import { addFrame, pushEvent } from "../events/eventWriter.js";
import { getDefendersNow } from "./floorReaders.js";
import { getPassChances, resolvePass } from "../drive/passing.js";
import { takeShot, finishShot } from "../drive/finish.js";
import { getShotKindOfZone, getShotOdds, SHOT_POINTS } from "../plays/shotOdds.js";
import { getCarryTurnoverChance } from "./entryRoles.js";
import { switchForBreak } from "./breakSwitch.js";
import { zones } from "../../../data/match/zones.js";
import { SHOOT_OWN_OPEN_FEET } from "../../../data/match3/driveAndKickConfig.js";
import * as timeConfig from "../../../data/match3/timeConfig.js";
import * as config from "../../../data/match3/breakConfig.js";

// Rules (rule-inventory): GAME-09.
// The fast break (docs/planned/flow-plan.md, decisions 1 and 2 of 26 Dec). The ball carrier (the rebounder, or the man who stole it) looks up the floor. Each teammate who
// would get to a spot ahead of his defender is an option "pass to him", he can "go" himself, or he can "bring it up" (the entry of flow/advance.js: the half-court set). The
// carrier picks by the one decision rule; no chance of a break is rolled. Each runner reads the floor: the spots (the rim and the corners) are valued with the same shot odds
// the plays use, from the places the defenders will have got to (a defender faces the other way and loses his turn: getSecondsToRun(..., mustTurn)); the runner furthest
// ahead picks first and the next takes the best of what is left (a greedy hand-out). The defence runs goal-side of the spot of the man it matches.

function getSpotPoint(spotId) {
  return { x: zones[spotId].x, y: zones[spotId].y };
}

function getOffense(context) {
  return context.floor.movers.filter(function (mover) { return mover.side === "offense"; });
}

// The seconds before he starts: the two who lost the ball after a steal (nextStart.js) were watching it.
function getReaction(context, defenderId) {
  return context.surprised.includes(defenderId) ? config.STEAL_REACTION_SECONDS : 0;
}

// Where a defender is after `seconds` of running to stand goal-side of a man at `spot`.
function getDefenderPlace(context, defenderId, spot, seconds, onBall) {
  const mover = context.floor.byId[defenderId];
  const stance = getDefenderStance(spot, onBall);
  return stepToward(mover, stance, getReachInSeconds(context.defense.byId[defenderId], Math.max(0, seconds - getReaction(context, defenderId)), needsTurn(mover, stance), context.ratingContext, getRunStart(mover, stance)));
}

// One runner at one spot: his seconds, the seconds his defender needs, and what the shot is worth when he gets there.
function getSpotValue(context, runnerId, spotId, pass) {
  const rc = context.ratingContext;
  const runner = context.offense.byId[runnerId];
  const defenderId = context.matchup[runnerId];
  const spot = getSpotPoint(spotId);
  const seconds = getSecondsToRun(runner, distanceBetween(context.floor.byId[runnerId], spot), false, rc, getRunStart(context.floor.byId[runnerId], spot));
  const arrives = Math.max(seconds, pass ? timeConfig.PASS_UNITS : 0);
  const stance = getDefenderStance(spot, true);
  const defenderSeconds = getReaction(context, defenderId) + getSecondsToRun(context.defense.byId[defenderId], distanceBetween(context.floor.byId[defenderId], stance), needsTurn(context.floor.byId[defenderId], stance), rc, getRunStart(context.floor.byId[defenderId], stance));
  // He catches and shoots: the defence keeps running for the gather and the release (config.SHOT_PREP_SECONDS), a closeout, not a race to be goal-side of a corner.
  const shotAt = arrives + config.SHOT_PREP_SECONDS;
  const places = context.defense.players.map(function (player) {
    const place = getDefenderPlace(context, player.id, player.id === defenderId ? spot : getSpotPoint("rim"), shotAt, player.id === defenderId);
    return { x: place.x, y: place.y, player, id: player.id };
  });
  const mine = places.find(function (entry) { return entry.id === defenderId; });
  const kind = getShotKindOfZone(spotId);
  const open = distanceBetween(mine, spot);
  const defender = context.defense.byId[defenderId];
  const chance = getShotOdds(runner, kind, { defenderDistance: open, defender, defenders: places, caught: pass }, rc);
  const ownChance = getShotOdds(runner, kind, { defenderDistance: SHOOT_OWN_OPEN_FEET, defender, defenders: [], caught: pass }, rc);
  return { runnerId, spotId, spot, kind, seconds, arrives, lead: defenderSeconds - seconds, open, value: chance * SHOT_POINTS[kind], own: Math.max(chance, ownChance) * SHOT_POINTS[kind], places };
}

// The hand-out: the runner furthest ahead (at the rim) picks first, each takes the best-valued spot that is left.
function handOutSpots(context, carrierId) {
  const runners = getOffense(context).map(function (mover) { return mover.id; }).filter(function (id) { return id !== carrierId; });
  const ahead = runners.map(function (id) { return { id, lead: getSpotValue(context, id, "rim", true).lead }; }).sort(function (a, b) { return b.lead - a.lead; });
  const taken = new Set();
  const picks = {};
  for (const entry of ahead) {
    let best = null;
    for (const spotId of config.BREAK_SPOTS) {
      if (!taken.has(spotId)) {
        const option = getSpotValue(context, entry.id, spotId, true);
        if (best === null || option.value > best.value) {
          best = option;
        }
      }
    }
    if (best !== null) {
      taken.add(best.spotId);
      picks[entry.id] = best;
    }
  }
  return picks;
}

// The carrier's options: "pass:<id>" to each runner with a pick he gets to ahead of his defender, "go", and "bringUp".
function getBreakOptions(context, carrierId) {
  const picks = handOutSpots(context, carrierId);
  const options = [];
  const carrier = context.offense.byId[carrierId];
  const rc = context.ratingContext;
  for (const id of Object.keys(picks).map(Number)) {
    const pick = picks[id];
    if (pick.lead > config.MIN_LEAD_SECONDS) {
      const from = { x: context.floor.byId[carrierId].x, y: context.floor.byId[carrierId].y };
      const chances = getPassChances(context, carrier, from, pick.spot, pick.places);
      options.push({ id: "pass:" + id, value: pick.value * chances.complete - config.BREAK_VALUE_PREMIUM, own: pick.own * chances.complete, cost: Math.max(timeConfig.MIN_ACTION_UNITS, Math.ceil(pick.arrives)), detail: { pick, chances } });
    }
  }
  // An inbounder stands out of bounds: he cannot run the break himself.
  const own = getSpotValue(context, carrierId, "rim", false);
  if (!context.inbounding && own.lead > config.MIN_LEAD_SECONDS) {
    options.push({ id: "go", value: own.value - config.BREAK_VALUE_PREMIUM, own: own.own, cost: Math.max(timeConfig.MIN_ACTION_UNITS, Math.ceil(own.arrives)), detail: { pick: own } });
  }
  options.push({ id: "bringUp", value: config.HALF_COURT_FALLBACK_POINTS, cost: timeConfig.MIN_ACTION_UNITS });
  void rc;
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
    intentions.push({ id, kind: "run", to: stepToward(context.floor.byId[id], to, getReachInSeconds(player, seconds, false, context.ratingContext)), minSeconds: seconds });
  }
  for (const id of order) {
    const defenderId = context.matchup[id];
    const manSpot = spotOf[id] === undefined ? getSpotPoint("top") : spotOf[id];
    intentions.push({ id: defenderId, kind: "run", to: getDefenderPlace(context, defenderId, manSpot, seconds, id === chosenId), delay: getReaction(context, defenderId), minSeconds: Math.max(0.05, seconds - getReaction(context, defenderId)) });
  }
  // Each figure sets off with the speed he has (getRunStart toward his own target); the plan reads it as `headStart` and it is cleared again.
  const stealStart = {};
  for (const intention of intentions) {
    const mover = context.floor.byId[intention.id];
    stealStart[intention.id] = mover.headStart;
    mover.headStart = getRunStart(mover, intention.to);
  }
  const plan = planChoreography(context, intentions, []);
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
  const open = distanceBetween(floor.byId[shooterId], floor.byId[defenderId]);
  floor.ball.holder = shooterId;
  delete floor.ball.point;
  context.handlerId = shooterId;
  const shot = takeShot(context, shooterId, kind, open, context.defense.byId[defenderId], getDefendersNow(context), assistId !== null, assistId, helpers);
  return finishShot(context, helpers, shot);
}

// Runs the break the carrier chose. Returns the end of the possession ({ end, points }), or undefined when he chose to bring it up (the caller goes on with the entry).
export function runTransition(context, helpers) {
  const carrierId = context.handlerId;
  // A live change (rebound, steal) is a break the defence has to sort out; after a dead ball (an inbound) it is already set.
  if (!context.inbounding) {
    switchForBreak(context);
  }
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
  const plan = planBreakMoves(context, carrierId, chosenId, picks, passing ? undefined : chosen, units);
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
      return pass.end === undefined ? { end: "turnover", points: 0 } : pass.end;
    }
  }
  // The shot at the end of a break is a transition shot (the transition runner card, 27 Dec).
  context.transition = true;
  return shootAt(context, helpers, chosenId, passing ? carrierId : null, chosen.kind);
}
