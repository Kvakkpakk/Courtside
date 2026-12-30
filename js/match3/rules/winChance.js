import * as config from "../../../data/match/winChanceConfig.js";

// Winning, not points (Ola). The chance that the team with the ball wins, from the score difference (its lead, negative when behind) and the
// possessions left in the game after the one being played. A normal curve of the margin the rest of the game adds; with no possession left the margin
// decides (a tie goes to overtime, which is a half).

function normalCdf(x) {
  // Abramowitz and Stegun 7.1.26 for the error function.
  const t = 1 / (1 + 0.3275911 * Math.abs(x) / Math.SQRT2);
  const poly = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  const erf = 1 - poly * Math.exp(-(x * x) / 2);
  return x >= 0 ? 0.5 * (1 + erf) : 0.5 * (1 - erf);
}

export function getWinChance(difference, possessionsAfter) {
  if (possessionsAfter <= 0) {
    return difference > 0 ? 1 : difference < 0 ? 0 : 0.5;
  }
  return normalCdf(difference / (config.POINTS_SD_PER_POSSESSION * Math.sqrt(possessionsAfter)));
}

// The values of a situation: { difference, possessionsAfter } (the difference is the lead of the team with the ball before this possession).
// Returns the function that turns the points of a possession into what they are worth (in points, the scale the engine values options in), or null
// when points are points (early in the game, or a game that is decided).
export function createUtility(situation) {
  if (situation === undefined || situation === null || situation.possessionsAfter > config.WIN_CHANCE_POSSESSIONS_AFTER) {
    return null;
  }
  const base = getWinChance(situation.difference, situation.possessionsAfter);
  const reference = getWinChance(situation.difference + config.UTILITY_REFERENCE_POINTS, situation.possessionsAfter) - base;
  if (reference < config.MIN_WIN_CHANCE_SLOPE) {
    return null;
  }
  const cache = new Map();
  return function (points) {
    if (points === 0) {
      return 0;
    }
    if (!cache.has(points)) {
      cache.set(points, (config.UTILITY_REFERENCE_POINTS * (getWinChance(situation.difference + points, situation.possessionsAfter) - base)) / reference);
    }
    return cache.get(points);
  };
}

// Is the game close enough, this late, that it can still go either way?
export function isContested(situation) {
  return createUtility(situation) !== null;
}
