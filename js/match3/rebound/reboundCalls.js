import { toSeconds } from "../core/clock.js";
import { chooseOption } from "../core/decide.js";
import { getRating } from "../core/ratings.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { getRim, keepInBounds, stepToward } from "../movers/geometry.js";
import { getReachInSeconds } from "../movers/moverSpeed.js";
import { getBoardProfile, getBoxOutFactor, getCloseness } from "./boardRating.js";
import * as config from "../../../data/match/outcomeConfig.js";
import * as gameConfig from "../../../data/match/gameConfig.js";
import * as reboundConfig from "../../../data/match3/reboundConfig.js";
import * as breakConfig from "../../../data/match3/breakConfig.js";
import { getRaceLead, getDefendedRimPlace } from "../flow/breakRace.js";

// Rules (rule-inventory): POS-34.
// The two calls before a board (REB-05 and REB-06 of rule-inventory.md, "the same gamble written twice, one function with a side parameter"): every offensive player crashes the
// board or retreats to defend, every defender boxes his man out or leaks out to run. A call is a run during the ball's flight, so each option has a real place to end up in
// (the reach of that player in the flight time), and the board is read from those places: no "keeps 15% of his weight" and no position record. The players choose one after the
// other (the ones before him have chosen), the offence first. The choice is the one decision rule with the noise from defensive IQ as its temperature.

// A crasher runs toward the ring the ball comes down on: the point of it on the line from the rim through him.
function getCrashSpot(mover, ringFeet, reach) {
  const rim = getRim();
  const away = Math.hypot(mover.x - rim.x, mover.y - rim.y);
  const aim = away === 0 ? { x: rim.x, y: rim.y + ringFeet } : { x: rim.x + (mover.x - rim.x) / away * ringFeet, y: rim.y + (mover.y - rim.y) / away * ringFeet };
  return stepToward(mover, aim, reach);
}

function getBackSpot(mover, reach) {
  return stepToward(mover, keepInBounds({ x: mover.x, y: mover.y + config.REBOUND_RETREAT_BACK_FEET }, 1), reach);
}

// Seconds the man he guards (who runs the break) would reach the basket this man defends before him if he stands at `point`: the race the break will be (flow/breakRace.js), run from
// where the board puts them (the runner at his call's spot, standing; he is not the ball carrier yet).
function getLateSeconds(context, spots, id, point) {
  const floor = context.floor;
  const runnerId = context.matchup[id];
  const runner = { mover: { ...floor.byId[runnerId], x: spots[runnerId].x, y: spots[runnerId].y }, player: context.defense.byId[runnerId] };
  const defender = { mover: { ...floor.byId[id], x: point.x, y: point.y }, player: context.offense.byId[id] };
  return Math.max(0, getRaceLead(context.ratingContext, runner, defender, getDefendedRimPlace(), false, 0));
}

function getBoxSpot(mover, man, reach) {
  return stepToward(mover, stepToward(man, getRim(), reboundConfig.BOX_STANCE_FEET), reach);
}

function getLeakSpot(mover, reach) {
  return stepToward(mover, keepInBounds({ x: mover.x, y: mover.y + config.REBOUND_LEAK_AHEAD_FEET }, 1), reach);
}

function getTemperature(iq) {
  const noise = Math.max(config.REBOUND_CRASH_NOISE_MIN, config.REBOUND_CRASH_NOISE_BASE - (iq - config.REBOUND_CRASH_IQ_REFERENCE_RATING) * config.REBOUND_CRASH_NOISE_PER_IQ);
  return noise * reboundConfig.CALL_TEMPERATURE_PER_NOISE;
}

// The outlet chance (REB-08) as the leak call's expectation of getting the ball out: the real outlet is a pass (drive/passing.js), this is only what a leaker counts on.
function getOutletEstimate(passing, crashers) {
  const chance = config.OUTLET_BASE_CHANCE + (passing - config.PASS_REFERENCE_RATING) * config.OUTLET_CHANCE_PER_RATING - config.OUTLET_PENALTY_PER_CRASHER * crashers;
  return Math.min(config.OUTLET_MAX_CHANCE, Math.max(config.OUTLET_MIN_CHANCE, chance));
}

// The board at these places: the offence's weights (rating to the power, closeness, box-out by his man's place, the offence multiplier) and the defence's.
// state: { ringFeet, offense: [{ id, defenderId, profile }], defense: [{ id, profile }] }. spots: { id: point }.
export function getBoardTotals(state, spots) {
  let offense = 0;
  let defense = 0;
  const offenseWeights = state.offense.map(function (entry) {
    const defender = state.defenseById[entry.defenderId];
    const weight = entry.profile.power * getCloseness(entry.profile, spots[entry.id], state.ringFeet) * getBoxOutFactor(entry.profile, defender.profile, spots[entry.id], spots[entry.defenderId]) * config.REBOUND_OFFENSE_MULTIPLIER;
    offense += weight;
    return { id: entry.id, weight };
  });
  const defenseWeights = state.defense.map(function (entry) {
    const weight = entry.profile.power * getCloseness(entry.profile, spots[entry.id], state.ringFeet);
    defense += weight;
    return { id: entry.id, weight };
  });
  return { offense, defense, offenseWeights, defenseWeights };
}

function getShare(totals) {
  return totals.offense / (totals.offense + totals.defense);
}

export function makeBoardState(context, ringFeet) {
  const rc = context.ratingContext;
  const state = { ringFeet, offense: [], defense: [], defenseById: {}, reach: {}, spots: {} };
  for (const id of context.offense.assignment) {
    const defenderId = context.matchup[id];
    state.offense.push({ id, defenderId, player: context.offense.byId[id], profile: getBoardProfile(context.offense.byId[id], true, rc) });
    const defender = { id: defenderId, player: context.defense.byId[defenderId], manId: id, profile: getBoardProfile(context.defense.byId[defenderId], false, rc) };
    state.defense.push(defender);
    state.defenseById[defenderId] = defender;
  }
  for (const entry of state.offense.concat(state.defense)) {
    state.reach[entry.id] = getReachInSeconds(entry.player, toSeconds(reboundConfig.FLIGHT_UNITS), false, rc);
  }
  return state;
}

function pickCall(context, who, options, iq) {
  context.step += 1;
  const picked = chooseOption(options, { seed: context.seed, door: context.door, possession: context.possession, actorId: who, step: context.step, iq, rollName: ROLL_NAMES.REBOUND_CALL, temperature: getTemperature(iq) });
  return picked.id;
}

// Everybody's call, in turn, and the place each ends up in. Returns { calls: { id: "crash"|"retreat"|"box"|"leak" }, spots: { id: point } }.
export function decideCalls(context, state) {
  const floor = context.floor;
  const calls = {};
  const spots = {};
  for (const entry of state.offense) {
    spots[entry.id] = getCrashSpot(floor.byId[entry.id], state.ringFeet, state.reach[entry.id]);
    calls[entry.id] = "crash";
  }
  for (const entry of state.defense) {
    spots[entry.id] = getBoxSpot(floor.byId[entry.id], floor.byId[entry.manId], state.reach[entry.id]);
    calls[entry.id] = "box";
  }
  const crashScale = config.CRASHING_LEVELS[context.offense.crashing === undefined ? config.DEFAULT_CRASHING : context.offense.crashing];
  for (const entry of state.offense) {
    const mover = floor.byId[entry.id];
    const back = getBackSpot(mover, state.reach[entry.id]);
    const withHim = getShare(getBoardTotals(state, spots));
    const withoutHim = getShare(getBoardTotals(state, { ...spots, [entry.id]: back }));
    const crashValue = (withHim - withoutHim) * config.REBOUND_PUTBACK_VALUE_POINTS;
    // What retreating saves: the seconds he would be later to the basket than his man, if the other side gets the board, for the one man of five who runs.
    const savedSeconds = getLateSeconds(context, spots, entry.id, spots[entry.id]) - getLateSeconds(context, spots, entry.id, back);
    const retreatValue = (1 - withoutHim) * Math.max(0, savedSeconds) * breakConfig.BREAK_LATE_POINTS_PER_SECOND / state.offense.length;
    const call = crashScale === Infinity ? "crash" : pickCall(context, entry.id, [{ id: "crash", value: crashValue * crashScale }, { id: "retreat", value: retreatValue }], entry.profile.iq);
    calls[entry.id] = call;
    if (call === "retreat") {
      spots[entry.id] = back;
    }
  }
  const crashers = state.offense.filter(function (entry) { return calls[entry.id] === "crash"; }).length;
  const pushScale = config.PUSHING_LEVELS[context.defense.pushing === undefined ? config.DEFAULT_PUSHING : context.defense.pushing];
  const rc = context.ratingContext;
  for (const entry of state.defense) {
    const mover = floor.byId[entry.id];
    const away = getLeakSpot(mover, state.reach[entry.id]);
    const totalsWith = getBoardTotals(state, spots);
    const totalsWithout = getBoardTotals(state, { ...spots, [entry.id]: away });
    const boardValue = (getShare(totalsWithout) - getShare(totalsWith)) * config.REBOUND_PUTBACK_VALUE_POINTS;
    const holdWeights = totalsWithout.defenseWeights;
    const weightSum = holdWeights.reduce(function (sum, w) { return sum + w.weight; }, 0);
    const outlet = weightSum > 0 ? holdWeights.reduce(function (sum, w) { return sum + w.weight * getOutletEstimate(getRating(state.defenseById[w.id].player, "passing", rc), crashers); }, 0) / weightSum : config.OUTLET_BASE_CHANCE;
    const defenseBoard = 1 - getShare(totalsWithout);
    const leakValue = defenseBoard * gameConfig.TRANSITION_AFTER_DEFENSIVE_REBOUND_PER_LEAKER * outlet * config.REBOUND_BREAK_VALUE_POINTS * (pushScale === Infinity ? 1 : pushScale);
    const outletRisk = defenseBoard * (1 - outlet) * config.OUTLET_TURNOVER_SHARE * config.OUTLET_TURNOVER_COST_POINTS;
    const call = pushScale === Infinity ? "leak" : pickCall(context, entry.id, [{ id: "box", value: boardValue }, { id: "leak", value: leakValue - outletRisk }], entry.profile.iq);
    calls[entry.id] = call;
    if (call === "leak") {
      spots[entry.id] = away;
    }
  }
  return { calls, spots };
}
