import { roll } from "./rolls.js";
import { ROLL_NAMES } from "./rollNames.js";
import { READ_IQ_REFERENCE_RATING, READ_ERROR_AT_REFERENCE, READ_ERROR_FLOOR, READ_ERROR_HALF_RATINGS, READ_ERROR_MAX } from "../../../../../data/match/readConfig.js";
import { ON_BALL_IQ_REFERENCE_RATING, PICK_TEMPERATURE_PER_ON_BALL_IQ, PICK_TEMPERATURE_MIN_FACTOR, PICK_TEMPERATURE_MAX_FACTOR } from "../../../../../data/match/outcomeConfig.js";
import { PICK_TEMPERATURE } from "../../../data/match3/driveAndKickConfig.js";

// The one decision rule (decided with Ola, 26 Dec; see docs/planned/basketball-logic.md section 1). Every choice a player makes goes through chooseOption.
//
// An option has `value` (what it is really worth in this situation, points) and, where the situation changes it, `own` (what it is worth from his own strengths
// alone, the situation left out: a shot with nobody near him, a drive if he gets past). The player always sees `own` in full. The rest, value - own (a blitz, a
// cut-off drive, a defender on his hip), he sees in the share getReadShare(iq): one minus his misread chance, which falls with IQ but never reaches zero
// (nobody is perfect, not even a 99; the same curve as the old engine's read, data/match/readConfig.js). An option with no `own` is seen as it is.
// Between options that look alike to him, a softmax decides, with a temperature that falls with the same IQ: a clear best option wins whatever the IQ.

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

// The share of the situation a player sees (0 to 1).
export function getReadShare(iq) {
  const misread = clamp(READ_ERROR_FLOOR + (READ_ERROR_AT_REFERENCE - READ_ERROR_FLOOR) * Math.pow(2, -(iq - READ_IQ_REFERENCE_RATING) / READ_ERROR_HALF_RATINGS), READ_ERROR_FLOOR, READ_ERROR_MAX);
  return 1 - misread;
}

export function getPerceivedValue(option, share) {
  return option.own === undefined ? option.value : option.own + (option.value - option.own) * share;
}

// Picks one option of the list. who: { seed, possession, actorId, step, iq, rollName (default the pick) }.
export function chooseOption(list, who) {
  const share = getReadShare(who.iq);
  const factor = clamp(Math.exp(-(who.iq - ON_BALL_IQ_REFERENCE_RATING) * PICK_TEMPERATURE_PER_ON_BALL_IQ), PICK_TEMPERATURE_MIN_FACTOR, PICK_TEMPERATURE_MAX_FACTOR);
  const temperature = PICK_TEMPERATURE * factor;
  const seen = list.map(function (option) { return getPerceivedValue(option, share); });
  const best = Math.max(...seen);
  const weights = seen.map(function (value) { return Math.exp((value - best) / temperature); });
  const total = weights.reduce(function (sum, w) { return sum + w; }, 0);
  let draw = roll(who.seed, who.possession, who.rollName === undefined ? ROLL_NAMES.PICK_OPTION : who.rollName, who.actorId, who.step) * total;
  for (let i = 0; i < list.length; i++) {
    draw -= weights[i];
    if (draw <= 0) {
      return list[i];
    }
  }
  return list[list.length - 1];
}
