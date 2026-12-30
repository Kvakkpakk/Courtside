import * as config from "../../../data/match/raceConfig.js";
import { getProfile } from "../core/playerProfile.js";

// Rules (rule-inventory): DEF-05, RACE-01, RACE-02.
// How fast a player runs, from the race numbers of the old engine (data/match/raceConfig.js, `race.js`), now read through the rating accessor so
// fatigue and the rest of the modifier stack slow him down. Quickness decides a short run and the change of direction, speed a longer one.

// Feet per second at top speed.
export function getTopSpeedOf(player, context) {
  return getProfile(player, context).speed.top;
}

function getTurnSeconds(player, context) {
  return getProfile(player, context).speed.turn;
}

function getAccelSeconds(player, context) {
  return getProfile(player, context).speed.accel;
}

// Seconds to run this many feet from a standing start, plus a change of direction when mustTurn. `headStart` (0 to 1, default 0) is the share of the acceleration he already has:
// a man who takes the ball on the run (a steal) is that far along the curve when the race begins.
export function getSecondsToRun(player, feet, mustTurn, context, headStart = 0) {
  const turn = mustTurn ? getTurnSeconds(player, context) : 0;
  const accel = getAccelSeconds(player, context);
  const early = config.RACE_ACCEL_FEET * headStart * headStart;
  const total = Math.max(feet, 0) + early;
  const accelerating = Math.min(total, config.RACE_ACCEL_FEET);
  return turn + accel * Math.sqrt(accelerating / config.RACE_ACCEL_FEET) - accel * headStart + Math.max(0, total - config.RACE_ACCEL_FEET) / getTopSpeedOf(player, context);
}

// The inverse: how many feet he covers in this many seconds from a standing start. Exactly the opposite of getSecondsToRun (checked in tools/match3Check.mjs).
export function getReachInSeconds(player, seconds, mustTurn, context, headStart = 0) {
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
  return config.RACE_ACCEL_FEET + (since - accel) * getTopSpeedOf(player, context) - early;
}
