import { roll, rollChance } from "../core/rolls.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { spend } from "../core/clock.js";
import { getRim, distanceBetween, keepInBounds, stepToward } from "../movers/geometry.js";
import { getSecondsToRun } from "../movers/moverSpeed.js";
import { clearOfOthers, planChoreography, applyChoreography, writeChoreography } from "../movers/choreography.js";
import { snapshotFloor } from "../movers/moverModel.js";
import { addFrame, pushEvent } from "../events/eventWriter.js";
import { decideCalls, getBoardTotals, makeBoardState } from "./reboundCalls.js";
import { callBoardFoul } from "./boardFoulHook.js";
import * as config from "../../../data/match/outcomeConfig.js";
import * as reboundConfig from "../../../data/match3/reboundConfig.js";
import * as foulConfig from "../../../data/match3/shootingFoulConfig.js";

// Rules (rule-inventory): REB-07.
// The rebound after a miss (REB-01 to REB-08, POS-33 to POS-35 of rule-inventory.md; the rules are listed in docs/planned/flow-plan.md "The real rebound"). In order:
//   1. the ball comes down at a spot of the half circle around the rim, the radius by the kind of shot (two named rolls);
//   2. the calls (reboundCalls.js): each of the ten runs during the ball's flight, a crasher at the spot, a retreater back, a boxer between his man and the rim, a leaker
//      up the court; the moves are planned as honest paths and applied;
//   3. the board is read from where they got to: the offence's share of the weights, clamped, one named roll decides the side, one picks the man on that side by weight;
//   4. the rebounder takes the ball at the spot (a run of his own when it is beyond his reach; a ball inside his close radius is simply his).
// Returns the rebound event's outcome: { offensive, rebounderId }, or { ended } (the end of the possession) when a foul on the boards came first (step 3).

function getLandingPoint(context, kind) {
  const rim = getRim();
  context.step += 1;
  const radius = (kind === "freeThrow" ? foulConfig.FREE_THROW_LANDING_RADIUS_FEET : config.REBOUND_LANDING_RADIUS_FEET[kind]) * Math.sqrt(roll(context.seed, context.possession, ROLL_NAMES.REBOUND_SPOT, null, context.step));
  const angle = Math.PI * roll(context.seed, context.possession, ROLL_NAMES.REBOUND_SPOT, null, context.step + 1);
  context.step += 1;
  return { x: rim.x + radius * Math.cos(angle), y: rim.y + radius * Math.sin(angle) };
}

// Under the rim ten bodies want the same few feet. The ends are worked out first and then pushed apart (a man and the defender boxing him may stand BOX_CONTACT_FEET apart,
// everybody else CROWD_FEET), so nobody ends inside another; the planner then takes every figure to his end as an exact place along an honest path.
function relaxEnds(ends, pairs) {
  const ids = Object.keys(ends).map(Number);
  const isPair = function (a, b) { return pairs.some(function (pair) { return (pair[0] === a && pair[1] === b) || (pair[0] === b && pair[1] === a); }); };
  for (let pass = 0; pass < reboundConfig.CROWD_PASSES; pass++) {
    let moved = false;
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const a = ends[ids[i]];
        const b = ends[ids[j]];
        const need = isPair(ids[i], ids[j]) ? reboundConfig.BOX_CONTACT_FEET : reboundConfig.CROWD_FEET;
        const distance = distanceBetween(a, b);
        if (distance < need - 1e-6) {
          const away = distance === 0 ? { x: 1, y: 0 } : { x: (b.x - a.x) / distance, y: (b.y - a.y) / distance };
          // Each gives half the room; what the lines cut off from one (a man on the baseline) the other gives on top.
          const push = (need - distance) / 2;
          const aWanted = { x: a.x - away.x * push, y: a.y - away.y * push };
          const bWanted = { x: b.x + away.x * push, y: b.y + away.y * push };
          const aKept = keepInBounds(aWanted, 1);
          const bKept = keepInBounds(bWanted, 1);
          const aLost = distanceBetween(aWanted, aKept);
          const bLost = distanceBetween(bWanted, bKept);
          ends[ids[i]] = keepInBounds({ x: aKept.x - away.x * bLost, y: aKept.y - away.y * bLost }, 1);
          ends[ids[j]] = keepInBounds({ x: bKept.x + away.x * aLost, y: bKept.y + away.y * aLost }, 1);
          moved = true;
        }
      }
    }
    if (!moved) {
      break;
    }
  }
  return ends;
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
  const boxPairs = state.defense.filter(function (entry) { return decision.calls[entry.id] === "box"; }).map(function (entry) { return [entry.id, entry.manId]; });
  relaxEnds(ends, boxPairs);
  const intentions = state.offense.concat(state.defense).map(function (entry) {
    return { id: entry.id, kind: decision.calls[entry.id], to: ends[entry.id], exact: true, minSeconds: reboundConfig.FLIGHT_UNITS };
  });
  return planChoreography(context, intentions, boxPairs);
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

// His run to the spot after the flight: a ball inside his close radius is his at once; beyond it he runs, at most GRAB_FEET (the ball bounces to the player who is there, it
// does not need all ten of them to run through each other), and the run costs its whole units. His end is pushed out of the bodies round the spot.
function planGrab(context, state, rebounderId) {
  const floor = context.floor;
  const entry = state.offense.concat(state.defense).find(function (e) { return e.id === rebounderId; });
  const mover = floor.byId[rebounderId];
  const near = distanceBetween(mover, state.landing) <= entry.profile.radius;
  const others = floor.movers.filter(function (other) { return other.id !== rebounderId; });
  const clearOf = function (point) { return others.every(function (other) { return distanceBetween(point, other) >= reboundConfig.GRAB_CLEAR_FEET; }); };
  // The ball goes toward the spot; if that end is in the crowd he takes it where he stands (the relaxed end of the flight is clear of everyone).
  let end = { x: mover.x, y: mover.y };
  if (!near) {
    const wanted = clearOfOthers(stepToward(mover, state.landing, reboundConfig.GRAB_FEET), floor, [rebounderId], []);
    end = clearOf(wanted) ? wanted : end;
  }
  // A shuffle of a few inches is no run: he takes the ball where he stands.
  if (distanceBetween(mover, end) < reboundConfig.MIN_GRAB_RUN_FEET) {
    end = { x: mover.x, y: mover.y };
  }
  const seconds = distanceBetween(mover, end) === 0 ? 0 : getSecondsToRun(entry.player, distanceBetween(mover, end), false, context.ratingContext);
  const opponentId = entry.manId === undefined ? entry.defenderId : entry.manId;
  const plan = planChoreography(context, [{ id: rebounderId, kind: "rebound", to: end, exact: true, minSeconds: seconds }], [[rebounderId, opponentId]]);
  return { plan, units: seconds === 0 ? 0 : Math.ceil(seconds) };
}

export function runRebound(context, helpers, kind) {
  const { log, clock } = helpers;
  const floor = context.floor;
  const landing = getLandingPoint(context, kind);
  const state = makeBoardState(context, landing);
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
  const share = Math.min(config.OFFENSIVE_REBOUND_MAX, Math.max(config.OFFENSIVE_REBOUND_MIN, totals.offense / (totals.offense + totals.defense)));
  context.step += 1;
  const offensive = rollChance(context.seed, context.possession, ROLL_NAMES.REBOUND_SIDE, null, share, context.step);
  context.step += 1;
  const rebounderId = pickByWeight(context, offensive ? totals.offenseWeights : totals.defenseWeights);
  const grab = planGrab(context, state, rebounderId);
  applyChoreography(floor, grab.plan, true);
  spend(clock, grab.units);
  floor.ball.holder = rebounderId;
  delete floor.ball.point;

  const event = pushEvent(log, "rebound", rebounderId, { offensive, chance: Math.round(share * 1000) / 1000 });
  event.moves = writeChoreography(log, grab.plan);
  event.frameId = addFrame(log, snapshotFloor(floor, log.attackDir));
  return { offensive, rebounderId, share };
}

function ids(calls, kind) {
  return Object.keys(calls).filter(function (id) { return calls[id] === kind; }).map(Number);
}
