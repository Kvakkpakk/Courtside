// Winning, not points: late in a close game every decision is valued by what it does to the chance of winning (see js/match3/rules/winChance.js).
// The time left is the possessions left in the game (every possession takes an equal share) and the actions left in the possession.
// First guesses, to tune.

// The spread of the points of one possession (the points of a possession are 0, 1, 2, 3 or more; the standard deviation is about this).
export const POINTS_SD_PER_POSSESSION = 1.2;
// With more than this many possessions left in the game (both teams together, after the one being played) points are points: the chance of winning
// is close to a straight line of the margin and nothing changes.
export const WIN_CHANCE_POSSESSIONS_AFTER = 14;
// How many points a 3-point swing is worth in the scale of the values (the engine values options in expected points). Values are rescaled so that a
// three that wins the game is worth 3.
export const UTILITY_REFERENCE_POINTS = 3;
// When a three-point basket changes the chance of winning by less than this (the game is decided one way or the other), points are points again.
export const MIN_WIN_CHANCE_SLOPE = 0.02;
// In a close game late (see above) the defense changes its scheme: the team that leads stays home on shooters (gives the two, guards the three), the team
// that trails packs the paint and goes for the ball. Scheme ids from schemes.js.
export const LEADING_DEFENSE_SCHEME = "tight";
export const TRAILING_DEFENSE_SCHEME = "trap";
