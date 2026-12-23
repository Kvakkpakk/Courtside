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

// Wingspan (Ola): a size in centimetres like height, drawn from the player's height plus a length that is usually a bit more than his
// height (real players average about 6 cm more, from a little under to about 18 cm more). It is a size, not a stat: it does not change.
export const WINGSPAN_OVER_HEIGHT_AVERAGE_CM = 6;
export const WINGSPAN_OVER_HEIGHT_SPREAD_CM = 4;
export const WINGSPAN_OVER_HEIGHT_MIN_CM = -4;
export const WINGSPAN_OVER_HEIGHT_MAX_CM = 18;

// Weight (Ola): a size in kilograms like height and wingspan, made when the player is generated and then fixed. It comes from his height and a
// body mass index (BMI = kilograms per square metre of height): about 24.4 on average with a spread, a little higher for stronger players.
// A big body is not the same as a strong one, so strength is a stat and weight is mass: it counts in contact (see data/match/weightConfig.js).
export const WEIGHT_BMI_AVERAGE = 24.4;
export const WEIGHT_BMI_SPREAD = 1.7;
export const WEIGHT_BMI_STRENGTH_REFERENCE = 60;
export const WEIGHT_BMI_PER_STRENGTH = 0.045;
export const WEIGHT_BMI_MIN = 19.5;
export const WEIGHT_BMI_MAX = 33;
// Formulas that need weight as a rating from MIN_RATING to MAX_RATING read this range (see getWeightRating in js/generation/size.js).
export const WEIGHT_RATING_LOW_KG = 70;
export const WEIGHT_RATING_HIGH_KG = 135;
// The build drawn on the avatar follows from the BMI: below the first limit lean, then average, then strong, above the last heavy.
export const BUILD_BMI_LIMITS = [
  { below: 22.5, build: "lean" },
  { below: 25.5, build: "average" },
  { below: 28, build: "strong" },
];
export const BUILD_BMI_HEAVIEST = "heavy";

// Sizes are stored in centimetres and shown in the unit system the player picks (a Settings screen comes later).
// For now the choice is read from the browser storage under this key and defaults to metric.
export const UNIT_SYSTEMS = ["metric", "imperial"];
export const DEFAULT_UNIT_SYSTEM = "metric";
export const UNIT_SYSTEM_STORAGE_KEY = "unitSystem";
export const CM_PER_INCH = 2.54;
export const INCHES_PER_FOOT = 12;
export const POUNDS_PER_KG = 2.20462;
