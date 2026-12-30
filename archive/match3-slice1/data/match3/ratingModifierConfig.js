// The modifier stack of the rating accessor (js/match3/core/ratings.js). First guesses taken from the old engine (stamina.js, morale.js), to tune at recalibration.

// Fatigue: below FATIGUE_START_ENERGY a rating loses up to FATIGUE_MAX_LOSS, by aging type (athletic stats suffer most, IQ stats least).
// Same numbers as data/match/staminaConfig.js; they are copied so match3 does not import the old engine's config at cutover.
export const FATIGUE_START_ENERGY = 70;
export const FATIGUE_MAX_LOSS = 0.5;
export const FATIGUE_BY_AGING_TYPE = { athletic: 1, skill: 0.6, iq: 0.3 };

// Game morale (-GAME_MORALE_LIMIT to GAME_MORALE_LIMIT) moves every rating but stamina by up to GAME_MAX_EFFECT; general morale (0 to 100, 50 usual) by up to GENERAL_MAX_EFFECT.
export const GAME_MORALE_LIMIT = 10;
export const GAME_MAX_EFFECT = 0.04;
export const GENERAL_MAX_EFFECT = 0.03;

// Clutch (decided 25 Dec: an attribute, a modest rating effect scaled by leverage). The effect at leverage 1 and a clutch rating at the top or bottom of the scale.
// The clutch stat does not exist in the player data yet; without it the modifier does nothing.
export const CLUTCH_STAT = "clutch";
export const CLUTCH_REFERENCE_RATING = 55;
export const CLUTCH_RATING_SPAN = 45;
export const CLUTCH_MAX_EFFECT = 0.03;

// Resilience (0 to 100, 50 usual): the factor on a drop is RESILIENCE_AT_ZERO - resilience / 100, so 1.5 at 0, 1 at 50, 0.5 at 100.
export const RESILIENCE_AT_ZERO = 1.5;
export const RESILIENCE_USUAL = 50;

// Injury and shaken: a fraction of the rating lost per point of the state (0 to 1). Set when those states are built in the flow layer.
export const INJURY_MAX_LOSS = 0.3;
export const SHAKEN_MAX_LOSS = 0.1;

// Stats the stack never touches.
export const UNMODIFIED_STATS = ["stamina"];
