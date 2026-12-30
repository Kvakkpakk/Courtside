import { getDefEffect } from "../match3/rules/defCards.js";
import { zones } from "../../data/match/zones.js";
import { getStatValue } from "../generation/size.js";
import { clamp } from "../shared/utils.js";
import { getReboundRating } from "./outcomes.js";
import * as config from "../../data/match/outcomeConfig.js";
import * as weightConfig from "../../data/match/weightConfig.js";
import { TRANSITION_AFTER_DEFENSIVE_REBOUND_PER_CRASHER, TRANSITION_AFTER_DEFENSIVE_REBOUND_PER_LEAKER } from "../../data/match/gameConfig.js";
import { sampleNoise } from "../match3/rules/matchupChoice.js";

const RIM = zones.rim;

function distanceToRim(x, y) {
  return Math.hypot(x - RIM.x, y - RIM.y);
}

// Where the ball comes down: a random spot in the half circle around the rim that faces the court. The radius depends on
// the kind of shot, and every spot in the half circle is equally likely.
function getLandingPoint(kind, rng) {
  const radius = config.REBOUND_LANDING_RADIUS_FEET[kind] * Math.sqrt(rng());
  const angle = rng() * Math.PI;
  return { x: RIM.x + radius * Math.cos(angle), y: RIM.y + radius * Math.sin(angle) };
}

// How close a player is to the ball when it comes down, from 0 (far) to 1 (right under it), in three rings (REBOUND_CLOSE_RADIUS_BASE_FEET
// in outcomeConfig.js): inside his close radius (height, wingspan and leap) he has it, beyond it his quickness decides how far he gets with a
// step, and beyond that his speed.
function getRating(player, name) {
  const value = getStatValue(player, name);
  return value === undefined ? config.REBOUND_REACH_REFERENCE_RATING : value;
}

function getCloseness(player, x, y, landing) {
  const distance = Math.hypot(x - landing.x, y - landing.y);
  let radius = config.REBOUND_CLOSE_RADIUS_BASE_FEET;
  for (const [name, perRating] of Object.entries(config.REBOUND_CLOSE_RADIUS_TERMS)) {
    radius += (getRating(player, name) - config.REBOUND_REACH_REFERENCE_RATING) * perRating;
  }
  radius = Math.max(0, radius);
  const stepDecay = config.REBOUND_STEP_DECAY_FEET * Math.max(0.3, 1 + (getRating(player, "lateralQuickness") - config.REBOUND_REACH_REFERENCE_RATING) * config.REBOUND_STEP_DECAY_PER_QUICKNESS_RATING);
  const farDecay = config.REBOUND_FAR_DECAY_FEET * Math.max(0.3, 1 + (getRating(player, "speed") - config.REBOUND_REACH_REFERENCE_RATING) * config.REBOUND_FAR_DECAY_PER_SPEED_RATING);
  const beyond = Math.max(0, distance - radius);
  const inStep = Math.min(beyond, config.REBOUND_STEP_ZONE_FEET);
  const far = Math.max(0, beyond - config.REBOUND_STEP_ZONE_FEET);
  return Math.exp(-inStep / stepDecay - far / farDecay);
}

// How much of an offensive player's weight is left after his defender boxes him out, from 0 to 1.
function getBoxOutFactor(player, defenderPlayer, playerPoint, defenderPoint) {
  // A defender with a good head for it holds position even when he is not fully ahead.
  const positionFeet = defenderPlayer.defensiveIQ === undefined ? 0 : (defenderPlayer.defensiveIQ - config.REBOUND_BOX_OUT_IQ_REFERENCE_RATING) * config.REBOUND_BOX_OUT_FEET_PER_DEFENSIVE_IQ;
  const closerFeet = distanceToRim(playerPoint.x, playerPoint.y) - distanceToRim(defenderPoint.x, defenderPoint.y) + positionFeet;
  const boxed = clamp(closerFeet / config.REBOUND_BOX_OUT_FULL_FEET, 0, 1);
  let loss = config.REBOUND_BOX_OUT_MAX;
  if (player.strength !== undefined && defenderPlayer.strength !== undefined) {
    loss += (defenderPlayer.strength - player.strength) * config.REBOUND_BOX_OUT_PER_STRENGTH;
  }
  if (player.weight !== undefined && defenderPlayer.weight !== undefined) {
    loss += (defenderPlayer.weight - player.weight) * weightConfig.BOX_OUT_PER_KG;
  }
  if (defenderPlayer.defensiveIQ !== undefined) {
    loss += (defenderPlayer.defensiveIQ - config.REBOUND_BOX_OUT_IQ_REFERENCE_RATING) * config.REBOUND_BOX_OUT_PER_DEFENSIVE_IQ;
  }
  return 1 - boxed * clamp(loss, 0, 1);
}

// The contest for a missed shot. context has offense, defense, matchup, defenders (positions in feet) and rng.
// Returns { chance, offenseWeights, defenseWeights } where chance is the offense's chance of the rebound and the weights are one
// { id, weight } per player (used to pick who got it).
export function getReboundContest(context, kind) {
  const landing = getLandingPoint(kind, context.rng);

  const offenseWeights = [];
  let offenseTotal = 0;
  for (const id of context.offense.assignment) {
    const player = context.offense.playersById[id];
    const point = zones[context.zoneOf[id]];
    const defender = context.defenders.find(function (entry) {
      return entry.manId === id;
    });
    const rating = getReboundRating(player, "offensiveRebounding") / 100;
    let weight = Math.pow(rating, config.REBOUND_RATING_POWER) * getCloseness(player, point.x, point.y, landing);
    weight *= getBoxOutFactor(player, context.matchup[id], point, defender);
    weight *= config.REBOUND_OFFENSE_MULTIPLIER;
    offenseWeights.push({ id, weight });
    offenseTotal += weight;
  }

  let defenseTotal = 0;
  const defenseWeights = [];
  for (const defender of context.defenders) {
    const player = context.matchup[defender.manId];
    const rating = getReboundRating(player, "defensiveRebounding") / 100;
    const weight = Math.pow(rating, config.REBOUND_RATING_POWER) * getCloseness(player, defender.x, defender.y, landing) * (1 + getDefEffect(player, "glassCleaner", "reboundMultiplier"));
    defenseWeights.push({ id: player.id, weight });
    defenseTotal += weight;
  }

  // Crash or retreat, one player after the other (the ones before him have chosen). The shooter is among them.
  const retreaters = [];
  for (const entry of offenseWeights) {
    const player = context.offense.playersById[entry.id];
    const lost = entry.weight * (1 - config.REBOUND_RETREAT_FACTOR);
    const chanceWith = offenseTotal / (offenseTotal + defenseTotal);
    const chanceWithout = (offenseTotal - lost) / (offenseTotal - lost + defenseTotal);
    const crashValue = (chanceWith - chanceWithout) * config.REBOUND_PUTBACK_VALUE_POINTS;
    const retreatValue = (1 - chanceWithout) * TRANSITION_AFTER_DEFENSIVE_REBOUND_PER_CRASHER * config.REBOUND_BREAK_VALUE_POINTS;
    const iq = player.defensiveIQ === undefined ? config.REBOUND_CRASH_IQ_REFERENCE_RATING : player.defensiveIQ;
    const noise = Math.max(config.REBOUND_CRASH_NOISE_MIN, config.REBOUND_CRASH_NOISE_BASE - (iq - config.REBOUND_CRASH_IQ_REFERENCE_RATING) * config.REBOUND_CRASH_NOISE_PER_IQ);
    const scale = config.CRASHING_LEVELS[context.offense.crashing === undefined ? config.DEFAULT_CRASHING : context.offense.crashing];
    // A controlled player's call (crash or get back) replaces the engine's read.
    const call = context.crashCalls === undefined ? undefined : context.crashCalls[entry.id];
    const crashes = call !== undefined ? call === "crash" : scale === Infinity || (scale > 0 && crashValue * scale - retreatValue + sampleNoise(context.rng, noise) > 0);
    if (!crashes) {
      entry.weight *= config.REBOUND_RETREAT_FACTOR;
      offenseTotal -= lost;
      retreaters.push(entry.id);
    }
  }

  // The defense: box out and go for the rebound, or leak out to run (the other side of the same gamble). A leaker keeps
  // REBOUND_LEAK_FACTOR of his rebound weight and makes a fast break more likely if his team gets the rebound. He leaks when what
  // the fast break he starts is worth (with the coach's pushing setting as a factor) is more than the rebound he gives up.
  const leakers = [];
  // What a leaker is worth depends on the rebounder getting the ball to him: the usual outlet chance, from the passing of the
  // players likely to get the board.
  const crashed = context.offense.assignment.length - retreaters.length;
  const weightSum = defenseWeights.reduce(function (sum, entry) {
    return sum + entry.weight;
  }, 0);
  const outletChance = weightSum > 0 ? defenseWeights.reduce(function (sum, entry) {
    return sum + entry.weight * getOutletChance(context.defense.playersById[entry.id], crashed);
  }, 0) / weightSum : config.OUTLET_BASE_CHANCE;
  for (const entry of defenseWeights) {
    const player = context.defense.playersById[entry.id];
    const lost = entry.weight * (1 - config.REBOUND_LEAK_FACTOR);
    const chanceWith = defenseTotal / (offenseTotal + defenseTotal);
    const chanceWithout = (defenseTotal - lost) / (offenseTotal + defenseTotal - lost);
    const boardValue = (chanceWith - chanceWithout) * config.REBOUND_PUTBACK_VALUE_POINTS;
    const leakValue = chanceWithout * TRANSITION_AFTER_DEFENSIVE_REBOUND_PER_LEAKER * outletChance * config.REBOUND_BREAK_VALUE_POINTS;
    // The risk of a picked-off outlet is not changed by the coach's setting (he only changes how much the break is worth).
    const outletRisk = chanceWithout * (1 - outletChance) * config.OUTLET_TURNOVER_SHARE * config.OUTLET_TURNOVER_COST_POINTS;
    const iq = player.defensiveIQ === undefined ? config.REBOUND_CRASH_IQ_REFERENCE_RATING : player.defensiveIQ;
    const noise = Math.max(config.REBOUND_CRASH_NOISE_MIN, config.REBOUND_CRASH_NOISE_BASE - (iq - config.REBOUND_CRASH_IQ_REFERENCE_RATING) * config.REBOUND_CRASH_NOISE_PER_IQ);
    const scale = config.PUSHING_LEVELS[context.defense.pushing === undefined ? config.DEFAULT_PUSHING : context.defense.pushing];
    // A controlled defender's call (box out or leak out) replaces the engine's read.
    const call = context.reboundCalls === undefined ? undefined : context.reboundCalls[entry.id];
    const leaks = call !== undefined ? call === "leak" : scale === Infinity || (scale > 0 && leakValue * scale - outletRisk - boardValue + sampleNoise(context.rng, noise) > 0);
    if (leaks) {
      entry.weight *= config.REBOUND_LEAK_FACTOR;
      defenseTotal -= lost;
      leakers.push(entry.id);
    }
  }

  const chance = clamp(offenseTotal / (offenseTotal + defenseTotal), config.OFFENSIVE_REBOUND_MIN, config.OFFENSIVE_REBOUND_MAX);
  return { chance, offenseWeights, defenseWeights, retreaters, leakers };
}

// The chance the rebounder gets the ball out to a leaker (see OUTLET_* in outcomeConfig.js).
export function getOutletChance(passer, crashers) {
  const passing = passer.passing === undefined ? config.PASS_REFERENCE_RATING : passer.passing;
  const chance = config.OUTLET_BASE_CHANCE + (passing - config.PASS_REFERENCE_RATING) * config.OUTLET_CHANCE_PER_RATING - config.OUTLET_PENALTY_PER_CRASHER * crashers;
  return clamp(chance, config.OUTLET_MIN_CHANCE, config.OUTLET_MAX_CHANCE);
}
