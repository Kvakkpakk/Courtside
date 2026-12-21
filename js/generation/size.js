import { clamp, randomBellAround } from "../shared/utils.js";
import { MIN_RATING, MAX_RATING } from "../../data/player/playerConfig.js";
import {
  HEIGHT_BY_POSITION,
  HEIGHT_MIN_CM,
  HEIGHT_MAX_CM,
  HEIGHT_RATING_LOW_CM,
  HEIGHT_RATING_HIGH_CM,
} from "../../data/player/sizeConfig.js";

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
