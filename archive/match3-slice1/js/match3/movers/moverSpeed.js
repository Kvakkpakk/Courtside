import * as config from "../../../../../data/match/raceConfig.js";
import { getRating } from "../core/ratings.js";

// How fast a player runs, from the race numbers of the old engine (data/match/raceConfig.js, `race.js`), now read through the rating accessor so
// fatigue and the rest of the modifier stack slow him down. Quickness decides a short run and the change of direction, speed a longer one.

// Feet per second at top speed.
export function getTopSpeedOf(player, context) {
  return config.RACE_TOP_SPEED + (getRating(player, "speed", context) - config.RACE_REFERENCE_RATING) * config.RACE_TOP_SPEED_PER_SPEED_POINT;
}

function getTurnSeconds(player, context) {
  const quickness = getRating(player, "lateralQuickness", context) - config.RACE_REFERENCE_RATING;
  return Math.max(config.RACE_TURN_MIN_SECONDS, config.RACE_TURN_SECONDS - quickness * config.RACE_TURN_SECONDS_PER_QUICKNESS);
}

function getAccelSeconds(player, context) {
  const quickness = getRating(player, "lateralQuickness", context) - config.RACE_REFERENCE_RATING;
  return Math.max(config.RACE_ACCEL_MIN_SECONDS, config.RACE_ACCEL_SECONDS - quickness * config.RACE_ACCEL_SECONDS_PER_QUICKNESS);
}

// Seconds to run this many feet from a standing start, plus a change of direction when mustTurn.
export function getSecondsToRun(player, feet, mustTurn, context) {
  const turn = mustTurn ? getTurnSeconds(player, context) : 0;
  const accelerating = Math.min(Math.max(feet, 0), config.RACE_ACCEL_FEET);
  return turn + getAccelSeconds(player, context) * Math.sqrt(accelerating / config.RACE_ACCEL_FEET) + Math.max(0, feet - config.RACE_ACCEL_FEET) / getTopSpeedOf(player, context);
}

// The inverse: how many feet he covers in this many seconds from a standing start. Exactly the opposite of getSecondsToRun (checked in tools/match3Check.mjs).
export function getReachInSeconds(player, seconds, mustTurn, context) {
  const left = seconds - (mustTurn ? getTurnSeconds(player, context) : 0);
  if (left <= 0) {
    return 0;
  }
  const accel = getAccelSeconds(player, context);
  if (left <= accel) {
    return config.RACE_ACCEL_FEET * (left / accel) * (left / accel);
  }
  return config.RACE_ACCEL_FEET + (left - accel) * getTopSpeedOf(player, context);
}
