import * as config from "../../../data/match/raceConfig.js";
import * as moverConfig from "../../../data/match3/moverConfig.js";
import { getProfile } from "../core/playerProfile.js";
import { getRating } from "../core/ratings.js";

// Rules (rule-inventory): DEF-05, RACE-01, RACE-02.
// How fast a player runs, from the race numbers (data/match/raceConfig.js, `race.js`), read through the rating accessor so
// fatigue and the rest of the modifier stack slow him down. Quickness decides a short run and the change of direction, speed a longer one.

// The share of his top speed a man keeps while he holds the ball: 1 minus a loss that is the bigger the worse his ball handling (moverConfig.js).
export function getCarryFactor(player, context) {
  const handling = Math.min(1, Math.max(0, (getRating(player, "ballHandling", context) - moverConfig.CARRY_HANDLING_LOW) / (moverConfig.CARRY_HANDLING_HIGH - moverConfig.CARRY_HANDLING_LOW)));
  return 1 - (moverConfig.CARRY_SPEED_LOSS_WORST - (moverConfig.CARRY_SPEED_LOSS_WORST - moverConfig.CARRY_SPEED_LOSS_BEST) * handling);
}

// Feet per second at top speed; `carrying`: he holds the ball, so the top speed is cut (getCarryFactor).
export function getTopSpeedOf(player, context, carrying = false) {
  return getProfile(player, context).speed.top * (carrying ? getCarryFactor(player, context) : 1);
}

export function getTurnSeconds(player, context) {
  return getProfile(player, context).speed.turn;
}

function getAccelSeconds(player, context) {
  return getProfile(player, context).speed.accel;
}

// Seconds to run this many feet from a standing start, plus a change of direction when mustTurn. `headStart` (0 to 1, default 0) is the share of the acceleration he already has:
// a man who takes the ball on the run (a steal) is that far along the curve when the race begins. `carrying`: he holds the ball (his top speed is cut).
export function getSecondsToRun(player, feet, mustTurn, context, headStart = 0, carrying = false) {
  const turn = mustTurn ? getTurnSeconds(player, context) : 0;
  const accel = getAccelSeconds(player, context);
  const early = config.RACE_ACCEL_FEET * headStart * headStart;
  const total = Math.max(feet, 0) + early;
  const accelerating = Math.min(total, config.RACE_ACCEL_FEET);
  return turn + accel * Math.sqrt(accelerating / config.RACE_ACCEL_FEET) - accel * headStart + Math.max(0, total - config.RACE_ACCEL_FEET) / getTopSpeedOf(player, context, carrying);
}

// The inverse: how many feet he covers in this many seconds from a standing start. Exactly the opposite of getSecondsToRun.
export function getReachInSeconds(player, seconds, mustTurn, context, headStart = 0, carrying = false) {
  const left = seconds - (mustTurn ? getTurnSeconds(player, context) : 0);
  if (left <= 0) {
    return 0;
  }
  const accel = getAccelSeconds(player, context);
  const early = config.RACE_ACCEL_FEET * headStart * headStart;
  const since = left + accel * headStart;
  if (since <= accel) {
    return config.RACE_ACCEL_FEET * (since / accel) * (since / accel) - early;
  }
  return config.RACE_ACCEL_FEET + (since - accel) * getTopSpeedOf(player, context, carrying) - early;
}
