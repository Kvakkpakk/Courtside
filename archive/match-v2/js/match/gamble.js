import { clamp } from "../shared/utils.js";
import { getStealFactor } from "./outcomes.js";
import { getRaceSeconds } from "./race.js";
import { getMatchupNoise, sampleNoise } from "../match3/rules/matchupChoice.js";
import { GAMBLE, GAMBLE_REFERENCE_PLAYER } from "../../data/match/gambleConfig.js";

// The steal gamble (see data/match/gambleConfig.js). A defender gambles when the steal is worth more to him than the failed gamble
// costs, as he reads it (noise from his defensiveIQ, like the other defensive reads).

// The chance a gamble steals the ball: higher the closer he is (distance in feet from his man on the ball, from the passing lane
// in a lane), scaled by his hands or passingLanes (statName) and by scale (the scheme's turnoverScale).
export function getGambleStealChance(defender, distanceFeet, statName, scale) {
  const closeness = Math.max(0, 1 - distanceFeet / GAMBLE.closeFeet);
  return Math.min(GAMBLE.maxStealChanceCap, GAMBLE.maxStealChance * closeness * getStealFactor(defender, statName) * scale);
}

// How many feet out of position a failed gamble leaves him: the base feet times how much slower than an average defender he recovers
// from the lunge (the race model, with the change of direction).
export function getGambleOutFeet(defender, distanceFeet) {
  const lunge = Math.max(GAMBLE.minLungeFeet, distanceFeet);
  const factor = getRaceSeconds(defender, lunge, true) / getRaceSeconds(GAMBLE_REFERENCE_PLAYER, lunge, true);
  return GAMBLE.baseOutFeet * clamp(factor, GAMBLE.outFactorMin, GAMBLE.outFactorMax);
}

// Does he gamble? failCost: what a failed gamble costs in points.
// stealValue: what the steal is worth (GAMBLE.stealValuePoints, or what the situation makes of it, see getGambleStakes in possession.js).
export function decideGamble(rng, defender, stealChance, failCost, stealValue = GAMBLE.stealValuePoints) {
  const value = stealChance * stealValue - (1 - stealChance) * failCost;
  return value + sampleNoise(rng, getMatchupNoise(defender.defensiveIQ) * GAMBLE.noiseScale) > 0;
}
