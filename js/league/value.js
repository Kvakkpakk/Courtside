import { basketballAttributes } from "../../data/player/playerConfig.js";
import { RATING_WEIGHTS, RATING_SCALE } from "../../data/player/ratingWeights.js";
import { getPlayerStrength } from "../generation/teamProfile.js";

// A player's value: his rating in his position (the weights come from simulation, see tools/ratingFit.js). Without weights it is the placeholder strength.
export function getPlayerValue(player) {
  if (RATING_WEIGHTS === null) {
    return getPlayerStrength(player);
  }
  const weights = RATING_WEIGHTS[player.positions[0]];
  let value = 0;
  for (const attribute of basketballAttributes) {
    value += weights[attribute.name] * player[attribute.name];
  }
  return RATING_SCALE.offset + RATING_SCALE.factor * value;
}

// The potential of a young player: the average of his best ceilings, the same shape as strength.
export function getPlayerPotential(player) {
  const best = basketballAttributes.map(function (attribute) { return player.ceilings[attribute.name]; }).sort(function (a, b) { return b - a; }).slice(0, 8);
  return best.reduce(function (sum, value) { return sum + value; }, 0) / best.length;
}
