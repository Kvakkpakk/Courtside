// The posterizing dunk and the shaken defender (rule-inventory GAME-03, GAME-20; carried from the old engine's outcomeConfig.js and momentumConfig.js, first guesses; Ola: "Y dunks on Z").
// A made rim shot by a man with at least POSTERIZER_MIN_DUNK dunk over a defender within POSTERIZER_MAX_DISTANCE_FEET of him posterizes the defender: he is shaken for SHAKEN_POSSESSIONS
// possessions (counted in game units, UNITS_PER_POSSESSION of energyConfig.js each) and his SHAKEN_STATS (data/match3/ratingModifierConfig.js) are lowered by up to SHAKEN_MAX_POINTS, the loss
// fading in a straight line to 0 as the units pass and countered by his mental resilience. A second dunk over him starts the count again; it does not stack.
export const POSTERIZER_MIN_DUNK = 75;
export const POSTERIZER_MAX_DISTANCE_FEET = 3;
export const SHAKEN_POSSESSIONS = 6;
