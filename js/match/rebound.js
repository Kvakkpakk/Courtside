import { zones } from "../../data/match/zones.js";
import { SPEED_REFERENCE_RATING } from "../../data/match/defenseConfig.js";
import { clamp } from "../shared/utils.js";
import { getReboundRating } from "./outcomes.js";
import * as config from "../../data/match/outcomeConfig.js";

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

// How close a player is to the ball when it comes down, from 0 (far) to 1 (right under it). A faster player reaches farther.
function getCloseness(player, x, y, landing) {
  const distance = Math.hypot(x - landing.x, y - landing.y);
  const speedBonus = player.speed === undefined ? 0 : (player.speed - SPEED_REFERENCE_RATING) * config.REBOUND_REACH_PER_SPEED_RATING;
  const reach = config.REBOUND_REACH_FEET * Math.max(0.3, 1 + speedBonus);
  return Math.exp(-distance / reach);
}

// How much of an offensive player's weight is left after his defender boxes him out, from 0 to 1.
function getBoxOutFactor(player, defenderPlayer, playerPoint, defenderPoint) {
  const closerFeet = distanceToRim(playerPoint.x, playerPoint.y) - distanceToRim(defenderPoint.x, defenderPoint.y);
  const boxed = clamp(closerFeet / config.REBOUND_BOX_OUT_FULL_FEET, 0, 1);
  let loss = config.REBOUND_BOX_OUT_MAX;
  if (player.strength !== undefined && defenderPlayer.strength !== undefined) {
    loss += (defenderPlayer.strength - player.strength) * config.REBOUND_BOX_OUT_PER_STRENGTH;
  }
  return 1 - boxed * clamp(loss, 0, 1);
}

// The contest for a missed shot. context has offense, defense, matchup, defenders (positions in feet) and rng.
// Returns { chance, offenseWeights } where chance is the offense's chance of the rebound and offenseWeights is one
// { id, weight } per offensive player (used to pick who got it).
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
  for (const defender of context.defenders) {
    const player = context.matchup[defender.manId];
    const rating = getReboundRating(player, "defensiveRebounding") / 100;
    defenseTotal += Math.pow(rating, config.REBOUND_RATING_POWER) * getCloseness(player, defender.x, defender.y, landing);
  }

  const chance = clamp(offenseTotal / (offenseTotal + defenseTotal), config.OFFENSIVE_REBOUND_MIN, config.OFFENSIVE_REBOUND_MAX);
  return { chance, offenseWeights };
}
