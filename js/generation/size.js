import { clamp, randomBellAround } from "../shared/utils.js";
import { hashText, createSeededRandom } from "../shared/seeded.js";
import { MIN_RATING, MAX_RATING } from "../../data/player/playerConfig.js";
import {
  HEIGHT_BY_POSITION,
  HEIGHT_MIN_CM,
  HEIGHT_MAX_CM,
  HEIGHT_RATING_LOW_CM,
  HEIGHT_RATING_HIGH_CM,
  WINGSPAN_OVER_HEIGHT_AVERAGE_CM,
  WINGSPAN_OVER_HEIGHT_SPREAD_CM,
  WINGSPAN_OVER_HEIGHT_MIN_CM,
  WINGSPAN_OVER_HEIGHT_MAX_CM,
  WEIGHT_BMI_AVERAGE,
  WEIGHT_BMI_SPREAD,
  WEIGHT_BMI_STRENGTH_REFERENCE,
  WEIGHT_BMI_PER_STRENGTH,
  WEIGHT_BMI_MIN,
  WEIGHT_BMI_MAX,
  WEIGHT_RATING_LOW_KG,
  WEIGHT_RATING_HIGH_KG,
  BUILD_BMI_LIMITS,
  BUILD_BMI_HEAVIEST,
} from "../../data/player/sizeConfig.js";

// A stat of a player for a formula. "height" is the height rating (see getHeightRating), every other name is the stat itself.
// Players from older saves have no height, strength and so on, so the result can be undefined.
export function getStatValue(player, statName) {
  if (statName === "height") {
    return player.height === undefined ? undefined : getHeightRating(player.height);
  }
  if (statName === "wingspan") {
    return player.wingspan === undefined ? undefined : getWingspanRating(player.wingspan);
  }
  if (statName === "weight") {
    return player.weight === undefined ? undefined : getWeightRating(player.weight);
  }
  return player[statName];
}

// A wingspan in centimetres for a height.
export function createWingspan(height) {
  return height + randomBellAround(WINGSPAN_OVER_HEIGHT_AVERAGE_CM, WINGSPAN_OVER_HEIGHT_SPREAD_CM, WINGSPAN_OVER_HEIGHT_MIN_CM, WINGSPAN_OVER_HEIGHT_MAX_CM);
}

// A wingspan as a rating: the same scale as height, moved up by the average extra length, so an average wingspan is as good as an average height.
export function getWingspanRating(centimetres) {
  return getHeightRating(centimetres - WINGSPAN_OVER_HEIGHT_AVERAGE_CM);
}

// A random height in centimetres for a position.
export function createHeight(position) {
  const size = HEIGHT_BY_POSITION[position];
  return randomBellAround(size.average, size.spread, HEIGHT_MIN_CM, HEIGHT_MAX_CM);
}

// A height as a rating from MIN_RATING to MAX_RATING, for formulas that mix it with the stats.
export function getHeightRating(centimetres) {
  const share = clamp((centimetres - HEIGHT_RATING_LOW_CM) / (HEIGHT_RATING_HIGH_CM - HEIGHT_RATING_LOW_CM), 0, 1);
  return Math.round(MIN_RATING + share * (MAX_RATING - MIN_RATING));
}

// A weight in kilograms: the BMI (a bell around the average, a little higher for a stronger player) times the height squared. It is made from the
// player's identity, not from Math.random, so adding it did not change any other number of the generation. Needs the height and the strength.
export function createWeight(player) {
  const random = createSeededRandom(hashText("weight|" + [player.id, player.firstName, player.lastName, player.height].join("|")));
  const bell = random() + random() + random() + random() - 2; // about -1.7 to 1.7, bell shaped, spread about 0.58
  const strengthShift = (player.strength - WEIGHT_BMI_STRENGTH_REFERENCE) * WEIGHT_BMI_PER_STRENGTH;
  const bmi = clamp(WEIGHT_BMI_AVERAGE + (bell / 0.58) * WEIGHT_BMI_SPREAD + strengthShift, WEIGHT_BMI_MIN, WEIGHT_BMI_MAX);
  const metres = player.height / 100;
  return Math.round(bmi * metres * metres);
}

// A weight as a rating from MIN_RATING to MAX_RATING, for formulas that mix it with the stats.
export function getWeightRating(kilograms) {
  const share = clamp((kilograms - WEIGHT_RATING_LOW_KG) / (WEIGHT_RATING_HIGH_KG - WEIGHT_RATING_LOW_KG), 0, 1);
  return Math.round(MIN_RATING + share * (MAX_RATING - MIN_RATING));
}

// The body mass index of a player, or undefined for a player without a weight (an old save).
export function getBodyMassIndex(player) {
  if (player.weight === undefined || player.height === undefined) {
    return undefined;
  }
  const metres = player.height / 100;
  return player.weight / (metres * metres);
}

// The build drawn on the avatar for a player, from his BMI; undefined if he has no weight.
export function getBuildOf(player) {
  const bmi = getBodyMassIndex(player);
  if (bmi === undefined) {
    return undefined;
  }
  for (const limit of BUILD_BMI_LIMITS) {
    if (bmi < limit.below) {
      return limit.build;
    }
  }
  return BUILD_BMI_HEAVIEST;
}
