// Winning, not points (Ola): late in a close game every decision is valued by what it does to the chance of winning (see js/match3/rules/winChance.js).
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
// The scheme change starts when at most this many possessions are left after the one being played.
export const LATE_SCHEME_POSSESSIONS_AFTER = 8;
// The press on an inbound in that situation (see inboundConfig.js): the team that leads retreats, the team that trails presses the whole court.
export const LEADING_DEFENSE_PRESS = "retreat";
export const TRAILING_DEFENSE_PRESS = "full";

// The points of an average possession (0, 1, 2 or 3 and their shares), to value what a steal takes from the offense when the situation changes what points are
// worth (see getGambleStakes in possession.js). Shares add up to 1.
export const POSSESSION_POINTS = [
  { points: 0, share: 0.46 },
  { points: 1, share: 0.05 },
  { points: 2, share: 0.3 },
  { points: 3, share: 0.19 },
];

// The coach's lineup late in a close game (Ola: a team that needs a three picks the five that gives the best chance of scoring it, and the same for the
// team that protects a lead). From this many possessions left after the one being played, each coach looks at what points are worth to his team (the
// utility of a three against a two, see winChance.js) and swaps in the rested bench player who fits the situation better than a man on the floor.
export const LATE_LINEUP_POSSESSIONS_AFTER = 8;
// How much a rating point of the skill counts, per unit of how much a three is worth more (or less) per point than a two (rating points of fit per rating point).
export const LATE_LINEUP_THREE_WEIGHT = 2;
// A team that leads and needs the clock: the share of ball handling, passing and perimeter defense that counts extra (per unit of how much a three is worth less).
export const LATE_LINEUP_SAFE_WEIGHT = 2;
// How much a player's overall strength still counts next to the fit (1 = as much as his rating).
export const LATE_LINEUP_STRENGTH_WEIGHT = 1;
// A bench player comes in only when his fit (as the coach sees it) is this much above the man he replaces; the coach's read is off by his Tactics (see
// getTacticsNoiseScale) times this standard deviation (rating points).
export const LATE_LINEUP_MARGIN = 4;
export const LATE_LINEUP_NOISE_SD = 4;
