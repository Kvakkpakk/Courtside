import { clamp, randomNormal } from "../shared/utils.js";
import { getHeightRating } from "./size.js";
import { getPlayerStrength } from "./teamProfile.js";
import {
  MAX_BEHAVIOR_LEVEL,
  DRIFT_STAT_WEIGHTS,
  SCREENING_STAT_WEIGHTS,
  BEHAVIOR_SCORE_LOW,
  BEHAVIOR_SCORE_HIGH,
  BEHAVIOR_NOISE_LEVELS,
  COACHABILITY_TYPES,
  COACHABILITY_BASE_SHARES,
  EGO_TILT,
} from "../../data/player/behaviorConfig.js";

// The value of a stat for the weights. "height" is the height rating.
function getWeightedStat(player, statName) {
  return statName === "height" ? getHeightRating(player.height) : player[statName];
}

// A level from 0 to MAX_BEHAVIOR_LEVEL: the average level from the weighted stats, plus noise.
function createLevel(player, weights) {
  let weightedSum = 0;
  let totalWeight = 0;
  for (const [statName, weight] of Object.entries(weights)) {
    weightedSum += getWeightedStat(player, statName) * weight;
    totalWeight += weight;
  }
  const score = weightedSum / totalWeight;
  const share = clamp((score - BEHAVIOR_SCORE_LOW) / (BEHAVIOR_SCORE_HIGH - BEHAVIOR_SCORE_LOW), 0, 1);
  const level = Math.round(randomNormal(share * MAX_BEHAVIOR_LEVEL, BEHAVIOR_NOISE_LEVELS));
  return clamp(level, 0, MAX_BEHAVIOR_LEVEL);
}

// Sets drift and screening on a player who already has his stats and height.
export function addBehaviorLevels(player) {
  player.drift = createLevel(player, DRIFT_STAT_WEIGHTS);
  player.screening = createLevel(player, SCREENING_STAT_WEIGHTS);
}

// Picks a coachability type for a player. rank is from -1 (the worst player in the league) to 1 (the best).
function pickCoachability(rank) {
  const weights = COACHABILITY_TYPES.map(function (type) {
    let weight = COACHABILITY_BASE_SHARES[type.id];
    if (type.side === "stubborn") {
      weight *= 1 + EGO_TILT * rank;
    } else if (type.side === "coachable") {
      weight *= 1 - EGO_TILT * rank;
    }
    return weight;
  });
  let roll = Math.random() * weights.reduce(function (sum, weight) { return sum + weight; }, 0);
  for (let i = 0; i < weights.length; i++) {
    roll -= weights[i];
    if (roll < 0) {
      return COACHABILITY_TYPES[i].id;
    }
  }
  return COACHABILITY_TYPES[COACHABILITY_TYPES.length - 1].id;
}

// Gives every player a coachability. It needs the whole league because ego follows the rank in the league.
export function assignCoachability(players) {
  const ranked = [...players].sort(function (a, b) {
    return getPlayerStrength(a) - getPlayerStrength(b);
  });
  ranked.forEach(function (player, index) {
    const rank = ranked.length === 1 ? 0 : (index / (ranked.length - 1)) * 2 - 1;
    player.coachability = pickCoachability(rank);
  });
}
