// Height. Strength is an ordinary stat (see playerConfig.js). Height is a fixed size in centimetres:
// it is drawn when the player is generated and does not change afterwards.
// To be decided later: players in an academy under 18 can still grow (there are no academies yet).

// Height by position: the average and the spread (about two thirds of the players are within one spread).
export const HEIGHT_BY_POSITION = {
  pg: { average: 188, spread: 4 },
  sg: { average: 195, spread: 4 },
  sf: { average: 201, spread: 4 },
  pf: { average: 206, spread: 4 },
  c: { average: 211, spread: 4 },
};
export const HEIGHT_MIN_CM = 170;
export const HEIGHT_MAX_CM = 226;

// Formulas that need height as a rating from MIN_RATING to MAX_RATING (see getHeightRating in js/generation/size.js)
// read this range: this height is the lowest rating and this one the highest.
export const HEIGHT_RATING_LOW_CM = 175;
export const HEIGHT_RATING_HIGH_CM = 225;

// Sizes are stored in centimetres and shown in the unit system the player picks (a Settings screen comes later).
// For now the choice is read from the browser storage under this key and defaults to metric.
export const UNIT_SYSTEMS = ["metric", "imperial"];
export const DEFAULT_UNIT_SYSTEM = "metric";
export const UNIT_SYSTEM_STORAGE_KEY = "unitSystem";
export const CM_PER_INCH = 2.54;
export const INCHES_PER_FOOT = 12;
