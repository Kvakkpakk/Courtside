import { toSeconds } from "../core/clock.js";
import { roll } from "../core/rolls.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { getRim, distanceToRim, stepToward, toFixed, roundFeet } from "../movers/geometry.js";
import { planChoreography, applyChoreography, writeChoreography } from "../movers/choreography.js";
import { snapshotFloor } from "../movers/moverModel.js";
import { addFrame, pushEvent } from "../events/eventWriter.js";
import { decideCalls, getBoardTotals, makeBoardState } from "./reboundCalls.js";
import { callBoardFoul } from "./boardFoulHook.js";
import * as config from "../../../data/match/outcomeConfig.js";
import * as reboundConfig from "../../../data/match3/reboundConfig.js";
import * as foulConfig from "../../../data/match3/shootingFoulConfig.js";

// Rules (rule-inventory): REB-07.
// The rebound after a miss (REB-01 to REB-08, POS-33 to POS-35 of rule-inventory.md; the rules are listed in docs/planned/flow-plan.md "The real rebound"). In order:
//   1. the ball comes down on a ring round the rim, the radius by the kind of shot (no landing roll: it lands where the man who gets it stands);
//   2. the calls (reboundCalls.js): each of the ten runs during the ball's flight, a crasher at the spot, a retreater back, a boxer between his man and the rim, a leaker
//      up the court; the moves are planned as honest paths and applied;
//   3. the board is read from where they got to: the offence's share of the weights, clamped, one named roll decides the side, one picks the man on that side by weight;
//   4. the rebounder takes the ball at the spot (a run of his own when it is beyond his reach; a ball inside his close radius is simply his).
// Returns the rebound event's outcome: { offensive, rebounderId }, or { ended } (the end of the possession) when a foul on the boards came first (step 3).

// The ring round the rim the ball comes down on, in feet: the mean radius of a spot drawn evenly over the half circle of the kind of shot (two thirds of its radius).
function getRingFeet(kind) {
  const radius = kind === "freeThrow" ? foulConfig.FREE_THROW_LANDING_RADIUS_FEET : config.REBOUND_LANDING_RADIUS_FEET[kind];
  return radius * 2 / 3;
}

function planFlight(context, state, decision) {
  const floor = context.floor;
  const ends = {};
  for (const entry of state.offense) {
    ends[entry.id] = decision.spots[entry.id];
  }
  for (const entry of state.defense) {
    if (decision.calls[entry.id] !== "box") {
      ends[entry.id] = decision.spots[entry.id];
    }
  }
  for (const entry of state.defense) {
    if (decision.calls[entry.id] === "box") {
      const aim = stepToward(ends[entry.manId], getRim(), reboundConfig.BOX_STANCE_FEET);
      ends[entry.id] = stepToward(floor.byId[entry.id], aim, state.reach[entry.id]);
    }
  }
  const intentions = state.offense.concat(state.defense).map(function (entry) {
    return { id: entry.id, kind: decision.calls[entry.id], to: ends[entry.id], exact: true, minSeconds: toSeconds(reboundConfig.FLIGHT_UNITS) };
  });
  return planChoreography(context, intentions);
}

// Who is in the draw for the board: the men of either side who stand within BOARD_ELIGIBLE_FEET of the ring the ball comes down on, as the floor stands after the
// flight; none of them: the nearest man to the ring alone.
export function getEligible(context, state, weights) {
  const far = function (entry) { return Math.abs(distanceToRim(context.floor.byId[entry.id]) - state.ringFeet); };
  const near = weights.filter(function (entry) { return far(entry) <= reboundConfig.BOARD_ELIGIBLE_FEET; });
  if (near.length > 0) {
    return near;
  }
  const nearest = weights.slice().sort(function (a, b) { return far(a) - far(b); })[0];
  return [{ id: nearest.id, weight: 1 }];
}

function pickByWeight(context, weights) {
  const total = weights.reduce(function (sum, entry) { return sum + entry.weight; }, 0);
  let draw = roll(context.seed, context.possession, ROLL_NAMES.REBOUND_WHO, null, context.step) * total;
  for (const entry of weights) {
    draw -= entry.weight;
    if (draw <= 0) {
      return entry.id;
    }
  }
  return weights[weights.length - 1].id;
}

// The board as the floor stands after the flight (the planner may have moved a figure off its aimed place to keep bodies apart).
function readBoard(context, state) {
  const spots = {};
  for (const entry of state.offense.concat(state.defense)) {
    spots[entry.id] = { x: context.floor.byId[entry.id].x, y: context.floor.byId[entry.id].y };
  }
  return getBoardTotals(state, spots);
}

export function runRebound(context, helpers, kind) {
  const { log } = helpers;
  const floor = context.floor;
  const state = makeBoardState(context, getRingFeet(kind));
  const decision = decideCalls(context, state);
  const flight = planFlight(context, state, decision);
  applyChoreography(floor, flight);
  // The run during the ball's flight is its own event and frame: the reader draws one move per figure per frame, and the grab that follows is another.
  const run = pushEvent(log, "boardRun", null, {
    crashers: ids(decision.calls, "crash"),
    retreaters: ids(decision.calls, "retreat"),
    boxers: ids(decision.calls, "box"),
    leakers: ids(decision.calls, "leak"),
  });
  run.moves = writeChoreography(log, flight);
  run.frameId = addFrame(log, snapshotFloor(floor, log.attackDir));

  const totals = readBoard(context, state);
  // A foul on the boards comes first (POS-33): the fouler and the man he fouls are picked by their weights on the board.
  const fouled = callBoardFoul(context, helpers, function (side) { context.step += 1; return pickByWeight(context, side === "defense" ? totals.defenseWeights : totals.offenseWeights); });
  if (fouled !== null) {
    return { ended: fouled };
  }
  // One draw over all ten: no side roll. The men within reach of the spot are drawn by their weights; the side is whoever wins. The share is only what the draw gave the offence.
  context.step += 1;
  const eligible = getEligible(context, state, totals.offenseWeights.concat(totals.defenseWeights));
  const rebounderId = pickByWeight(context, eligible);
  const offensive = state.offense.some(function (entry) { return entry.id === rebounderId; });
  const weightOf = function (list) { return list.reduce(function (sum, entry) { return sum + entry.weight; }, 0); };
  const share = weightOf(eligible.filter(function (entry) { return state.offense.some(function (o) { return o.id === entry.id; }); })) / weightOf(eligible);
  // The ball comes down where he stands, in the fixed picture's feet like a frame's ball: the court draws the missed shot off the rim to this spot.
  const seen = toFixed(log.attackDir, floor.byId[rebounderId]);
  run.landing = { x: roundFeet(seen.x), y: roundFeet(seen.y) };
  floor.ball.holder = rebounderId;
  delete floor.ball.point;

  const event = pushEvent(log, "rebound", rebounderId, { offensive, chance: Math.round(share * 1000) / 1000 });
  // Who goes up for it: the man who takes it and his matchup, unless the matchup went back (his call is not crash or box). For the picture only, nothing is decided by it.
  const matchupId = offensive ? state.offense.find(function (entry) { return entry.id === rebounderId; }).defenderId : state.defenseById[rebounderId].manId;
  const matchupCall = decision.calls[matchupId];
  event.matchupId = matchupId;
  event.matchupCall = matchupCall;
  event.jumpers = matchupCall === "crash" || matchupCall === "box" ? [rebounderId, matchupId] : [rebounderId];
  event.moves = [];
  event.frameId = addFrame(log, snapshotFloor(floor, log.attackDir));
  return { offensive, rebounderId, share };
}

function ids(calls, kind) {
  return Object.keys(calls).filter(function (id) { return calls[id] === kind; }).map(Number);
}
