import * as config from "../../data/match/raceConfig.js";

function getRating(value) {
  return value === undefined ? config.RACE_REFERENCE_RATING : value;
}

// The top speed of a player in feet per second.
export function getTopSpeed(player) {
  return config.RACE_TOP_SPEED + (getRating(player.speed) - config.RACE_REFERENCE_RATING) * config.RACE_TOP_SPEED_PER_SPEED_POINT;
}

// The seconds a player needs to run this many feet from a standing start (plus a change of direction if mustTurn).
export function getRaceSeconds(player, feet, mustTurn) {
  const quickness = getRating(player.lateralQuickness) - config.RACE_REFERENCE_RATING;
  const accelSeconds = Math.max(config.RACE_ACCEL_MIN_SECONDS, config.RACE_ACCEL_SECONDS - quickness * config.RACE_ACCEL_SECONDS_PER_QUICKNESS);
  const turn = mustTurn ? Math.max(config.RACE_TURN_MIN_SECONDS, config.RACE_TURN_SECONDS - quickness * config.RACE_TURN_SECONDS_PER_QUICKNESS) : 0;
  const accelerating = Math.min(Math.max(feet, 0), config.RACE_ACCEL_FEET);
  return turn + accelSeconds * Math.sqrt(accelerating / config.RACE_ACCEL_FEET) + Math.max(0, feet - config.RACE_ACCEL_FEET) / getTopSpeed(player);
}
