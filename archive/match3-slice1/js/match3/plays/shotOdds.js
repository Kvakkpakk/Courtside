import { getRating } from "../core/ratings.js";
import { zones } from "../../../../../data/match/zones.js";
import * as config from "../../../../../data/match/outcomeConfig.js";
import { MIN_RATING, MAX_RATING } from "../../../../../data/player/playerConfig.js";
import { distanceBetween } from "../movers/geometry.js";
import { getRim } from "../movers/geometry.js";

// The chance a shot goes in, as the old engine's getShotChance (js/match/outcomes.js), read through the rating accessor. For the vertical slice the
// passive cards, the leap and wingspan terms and the late-clock feet are left out; they join when plays are built out (layer 2). Same config numbers
// (data/match/outcomeConfig.js, which stays shared), so the slice's odds can be compared with the old engine's on the same player and the same open feet.

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

function normalize(rating) {
  return clamp((rating - MIN_RATING) / (MAX_RATING - MIN_RATING), 0, 1);
}

function mix(from, to, amount) {
  return from + (to - from) * amount;
}

// The shot kind of a zone for a player who just shoots: three, mid, post or rim.
export function getShotKindOfZone(zoneId) {
  const shotType = zones[zoneId].shotType;
  if (shotType === "threePoint") {
    return "three";
  }
  if (shotType === "midRange") {
    return "mid";
  }
  return zoneId === "rim" ? "rim" : "post";
}

export function getShotRatingOf(player, kind, context) {
  let rating = 0;
  for (const [statName, weight] of Object.entries(config.shotStats[kind])) {
    rating += getRating(player, statName, context) * weight;
  }
  return rating;
}

export function getOpenness(defenderDistanceFeet) {
  return clamp(defenderDistanceFeet / config.OPEN_DISTANCE_FEET, 0, 1);
}

function getContactFactor(player, context) {
  if (player.strength === undefined) {
    return 1;
  }
  return clamp(1 - (getRating(player, "strength", context) - config.STRENGTH_CONTACT_REFERENCE) * config.STRENGTH_CONTACT_PER_RATING, config.STRENGTH_CONTACT_MIN, config.STRENGTH_CONTACT_MAX);
}

// The best rimProtection among defenders within the protect radius of the rim, and how many stand there. defenders: [{ x, y, player }] in the attacker's frame.
function getRimProtection(defenders, context) {
  const rim = getRim();
  let best = 0;
  let crowd = 0;
  for (const entry of defenders) {
    if (distanceBetween(entry, rim) <= config.RIM_PROTECT_RADIUS_FEET) {
      best = Math.max(best, normalize(getRating(entry.player, "rimProtection", context)));
      crowd++;
    }
  }
  return { best, crowd };
}

// situation: { defenderDistance (feet), defender (player), defenders [{x, y, player}], caught (true after a pass, false off the dribble) }
export function getShotOdds(shooter, kind, situation, context) {
  const range = config.shotChanceRange[kind];
  let chance = mix(range.atMinRating, range.atMaxRating, normalize(getShotRatingOf(shooter, kind, context)));
  const openness = getOpenness(situation.defenderDistance);
  const contact = kind === "rim" ? getContactFactor(shooter, context) : 1;
  chance += config.OPEN_BONUS[kind] * openness - config.CONTEST_PENALTY[kind] * (1 - openness) * contact;
  if (situation.caught === false && config.PULL_UP_PENALTY[kind] !== undefined) {
    chance -= config.PULL_UP_PENALTY[kind] * (1 - normalize(getRating(shooter, "offTheDribble", context)));
  }
  const defenderStat = kind === "rim" ? "rimProtection" : kind === "post" ? "postDefense" : "perimeterDefense";
  const defender = situation.defender;
  chance -= ((getRating(defender, defenderStat, context) - config.DEFENDER_REFERENCE_RATING) * config.DEFENDER_CHANCE_PER_RATING
    + (getRating(defender, "defensiveIQ", context) - config.DEFENDER_REFERENCE_RATING) * config.DEFENSIVE_IQ_CHANCE_PER_RATING) * (1 - openness);
  if (kind === "rim" || kind === "post") {
    const protection = getRimProtection(situation.defenders, context);
    chance -= (protection.best * config.RIM_PROTECT_MAX + protection.crowd * config.RIM_CROWD_PENALTY) * contact;
  }
  return clamp(chance, 0.05, 0.95);
}

export const SHOT_POINTS = config.shotPoints;
