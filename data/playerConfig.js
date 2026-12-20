// The lowest and highest rating in any given stat
export const MIN_RATING = 25;
export const MAX_RATING = 99;
export const RATING_VARIATION = 15

export const MIN_AGE = 18;
export const MAX_AGE = 40;

// Basketball positions
export const positions = ["pg", "sg", "sf", "pf", "c"];

// Typical rating for each position. Players get these +/- some random variation.
export const baseRatings = {
  pg: { outsideShooting: 72, insideShooting: 62, passing: 78, rebounding: 48, perimeterDefense: 70, interiorDefense: 45 },
  sg: { outsideShooting: 76, insideShooting: 64, passing: 62, rebounding: 50, perimeterDefense: 68, interiorDefense: 46 },
  sf: { outsideShooting: 68, insideShooting: 66, passing: 58, rebounding: 58, perimeterDefense: 64, interiorDefense: 56 },
  pf: { outsideShooting: 58, insideShooting: 70, passing: 52, rebounding: 70, perimeterDefense: 54, interiorDefense: 68 },
   c: { outsideShooting: 46, insideShooting: 74, passing: 48, rebounding: 78, perimeterDefense: 48, interiorDefense: 76 },
};

// An array of all the basketball attributes a player can have.
export const basketballAttributeNames = [
  "outsideShooting",
  "insideShooting",
  "passing",
  "rebounding",
  "perimeterDefense",
  "interiorDefense",
];

export const PLAYER_COUNT = 30;