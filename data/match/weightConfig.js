// Weight in the match (Ola): weight is mass, not strength. A heavier body wins contact: boxing out, holding position in the post, finishing
// through a defender, setting a screen. A heavy body also tires faster. Every effect is small and in kilograms; set one to 0 to switch it off.
// First guesses, to tune with the rest of the match. See docs/planned/match.md (Weight).

// Rebounding: weight is one more part of a player's size in a rebound (REBOUND_SIZE_WEIGHTS in outcomeConfig.js), as a rating (see getWeightRating).
export const REBOUND_WEIGHT_PART = 0.2;
// Boxing out: each kilogram the defender weighs more than the player he boxes out adds this to the share of the player's weight that is lost
// (a lighter defender loses some of it). For comparison, a point of strength difference is 0.01.
export const BOX_OUT_PER_KG = 0.004;

// The post (a drive from a post zone): weight counts as one more part of the handler's and of the defender's post rating (a rating, see getWeightRating).
export const POST_WEIGHT_PART = 1;

// Finishing at the rim through contact: each kilogram the defender weighs more than the shooter makes the cost of contact bigger by this
// (STRENGTH_CONTACT_PER_RATING in outcomeConfig.js is 0.012 for a point of strength).
export const CONTACT_PER_KG = 0.004;

// A screen is harder to get through when the screener is heavy: feet of extra gap for each kilogram above the reference weight (and fewer below).
export const SCREEN_REFERENCE_KG = 100;
export const SCREEN_FEET_PER_KG = 0.015;

// Stamina: a heavier player drains and recovers slower: the stamina factor (staminaConfig.js) loses this for each kilogram above the reference
// weight (and gains it below), kept between the limits.
export const STAMINA_REFERENCE_KG = 95;
export const STAMINA_FACTOR_PER_KG = 0.004;
export const STAMINA_WEIGHT_FACTOR_MIN = 0.85;
export const STAMINA_WEIGHT_FACTOR_MAX = 1.12;
