import { getRating } from "../core/ratings.js";
import { getDefenseEffect } from "../core/defenseCards.js";
import { getStatValue } from "../../generation/size.js";
import { distanceToRim } from "../movers/geometry.js";
import * as config from "../../../data/match/outcomeConfig.js";
import * as weightConfig from "../../../data/match/weightConfig.js";

// Rules (rule-inventory): OUT-20, REB-03.
// What decides who gets a board (REB-02 to REB-04 of rule-inventory.md), read from real places. A player's board profile is made once per rebound (the ratings do not change
// while the ball is in the air); the weights are then plain arithmetic on the profile and the places. Sizes (height, wingspan, weight) come as ratings from the size module
// and no modifier moves them. Everything else goes through the rating accessor.

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

function mix(from, to, amount) {
  return from + (to - from) * amount;
}

function getSize(player, name) {
  const value = getStatValue(player, name);
  return value === undefined ? config.REBOUND_REACH_REFERENCE_RATING : value;
}

function getAthletic(player, name, ratingContext) {
  return player[name] === undefined ? config.REBOUND_REACH_REFERENCE_RATING : getRating(player, name, ratingContext);
}

// His board rating: the stat with REBOUND_SIZE_SHARE of it replaced by his size, and for an offensive board part of it by his off-ball IQ.
function getBoardRating(player, offensive, ratingContext) {
  let total = 0;
  let weights = 0;
  for (const [name, weight] of Object.entries({ ...config.REBOUND_SIZE_WEIGHTS, weight: weightConfig.REBOUND_WEIGHT_PART })) {
    total += (name === "strength" || name === "vertical" ? getAthletic(player, name, ratingContext) : getSize(player, name)) * weight;
    weights += weight;
  }
  let rating = mix(getRating(player, offensive ? "offensiveRebounding" : "defensiveRebounding", ratingContext), total / weights, config.REBOUND_SIZE_SHARE);
  if (offensive) {
    rating = mix(rating, getRating(player, "offBallIQ", ratingContext), config.REBOUND_OFFENSIVE_IQ_SHARE);
  }
  return rating;
}

// Everything about a player the board reads, as numbers: power (rating to the power), the close radius (height, wingspan, leap), the two decay lengths (quickness, speed),
// and for the box-out his strength, weight and defensive IQ.
export function getBoardProfile(player, offensive, ratingContext) {
  const reference = config.REBOUND_REACH_REFERENCE_RATING;
  let radius = config.REBOUND_CLOSE_RADIUS_BASE_FEET;
  for (const [name, perRating] of Object.entries(config.REBOUND_CLOSE_RADIUS_TERMS)) {
    radius += ((name === "vertical" ? getAthletic(player, name, ratingContext) : getSize(player, name)) - reference) * perRating;
  }
  return {
    power: Math.pow(getBoardRating(player, offensive, ratingContext) / 100, config.REBOUND_RATING_POWER) * (offensive ? 1 : 1 + getDefenseEffect(player, "glassCleaner", "reboundMultiplier")),
    radius: Math.max(0, radius),
    stepDecay: config.REBOUND_STEP_DECAY_FEET * Math.max(0.3, 1 + (getAthletic(player, "lateralQuickness", ratingContext) - reference) * config.REBOUND_STEP_DECAY_PER_QUICKNESS_RATING),
    farDecay: config.REBOUND_FAR_DECAY_FEET * Math.max(0.3, 1 + (getAthletic(player, "speed", ratingContext) - reference) * config.REBOUND_FAR_DECAY_PER_SPEED_RATING),
    strength: getAthletic(player, "strength", ratingContext),
    weight: player.weight,
    iq: getRating(player, "defensiveIQ", ratingContext),
  };
}

// How close he is to where the ball comes down, 0 (far) to 1 (on it): the ball comes down on the ring round the rim that the kind of shot gives (no landing spot, the ball
// lands where one of the men is), so his distance is how far he stands from that ring. Inside his close radius he has it, beyond it his quickness decides how far a step gets him, then his speed.
export function getCloseness(profile, point, ringFeet) {
  const beyond = Math.max(0, Math.abs(distanceToRim(point) - ringFeet) - profile.radius);
  const inStep = Math.min(beyond, config.REBOUND_STEP_ZONE_FEET);
  const far = Math.max(0, beyond - config.REBOUND_STEP_ZONE_FEET);
  return Math.exp(-inStep / profile.stepDecay - far / profile.farDecay);
}

// How much of an offensive player's weight is left after his defender boxes him out, 0 to 1: the defender is ahead of him toward the rim (a good head for it holds position
// even when he is not fully ahead), and the loss grows with the defender's strength, weight and defensive IQ over the player's.
export function getBoxOutFactor(mine, his, myPoint, hisPoint) {
  const reference = config.REBOUND_BOX_OUT_IQ_REFERENCE_RATING;
  const closerFeet = distanceToRim(myPoint) - distanceToRim(hisPoint) + (his.iq - reference) * config.REBOUND_BOX_OUT_FEET_PER_DEFENSIVE_IQ;
  const boxed = clamp(closerFeet / config.REBOUND_BOX_OUT_FULL_FEET, 0, 1);
  let loss = config.REBOUND_BOX_OUT_MAX + (his.strength - mine.strength) * config.REBOUND_BOX_OUT_PER_STRENGTH + (his.iq - reference) * config.REBOUND_BOX_OUT_PER_DEFENSIVE_IQ;
  if (mine.weight !== undefined && his.weight !== undefined) {
    loss += (his.weight - mine.weight) * weightConfig.BOX_OUT_PER_KG;
  }
  return 1 - boxed * clamp(loss, 0, 1);
}
