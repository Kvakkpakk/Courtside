import { roll } from "./rolls.js";
import { ROLL_NAMES } from "./rollNames.js";
import { askDoor, getDecisionKey } from "./decideDoor.js";
import { READ_IQ_REFERENCE_RATING, READ_ERROR_AT_REFERENCE, READ_ERROR_FLOOR, READ_ERROR_HALF_RATINGS, READ_ERROR_MAX } from "../../../data/match/readConfig.js";
import { ON_BALL_IQ_REFERENCE_RATING, PICK_TEMPERATURE_PER_ON_BALL_IQ, PICK_TEMPERATURE_MIN_FACTOR, PICK_TEMPERATURE_MAX_FACTOR } from "../../../data/match/outcomeConfig.js";
import { PICK_TEMPERATURE } from "../../../data/match3/driveAndKickConfig.js";

// Rules (rule-inventory): POS-20, DRV-07.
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

// How likely each option is to be picked (the softmax of the perceived values, in the order of the list). Valuing a choice somebody else makes, without rolling it
// (slice 2: the handler does not know the defence's rolled decision, only how likely it is), uses this; chooseOption rolls on the same numbers.
// `fixedTemperature` (optional) replaces the temperature the on-ball IQ would give: a choice whose values are on another scale (the rebound call, in hundredths of a
// point) brings its own, still falling with the IQ of whoever decides.
export function getOptionChances(list, iq, fixedTemperature) {
  const share = getReadShare(iq);
  const factor = clamp(Math.exp(-(iq - ON_BALL_IQ_REFERENCE_RATING) * PICK_TEMPERATURE_PER_ON_BALL_IQ), PICK_TEMPERATURE_MIN_FACTOR, PICK_TEMPERATURE_MAX_FACTOR);
  const temperature = fixedTemperature === undefined ? PICK_TEMPERATURE * factor : fixedTemperature;
  // An option may carry its own `iq` (the pass is read with the passer's passIQ, the rest with the on-ball IQ).
  const seen = list.map(function (option) { return getPerceivedValue(option, option.iq === undefined ? share : getReadShare(option.iq)); });
  const best = Math.max(...seen);
  const weights = seen.map(function (value) { return Math.exp((value - best) / temperature); });
  const total = weights.reduce(function (sum, w) { return sum + w; }, 0);
  return weights.map(function (w) { return w / total; });
}

// Picks one option of the list. who: { seed, possession, actorId, step, iq, rollName (default the pick), temperature (optional, see getOptionChances) }.
export function chooseOption(list, who) {
  const chances = getOptionChances(list, who.iq, who.temperature);
  let draw = roll(who.seed, who.possession, who.rollName === undefined ? ROLL_NAMES.PICK_OPTION : who.rollName, who.actorId, who.step);
  let picked = list[list.length - 1];
  for (let i = 0; i < list.length; i++) {
    draw -= chances[i];
    if (draw <= 0) {
      picked = list[i];
      break;
    }
  }
  return who.door === undefined ? picked : getAnswered(list, who, picked);
}

// A human answer (core/decideDoor.js) replaces the engine's pick; an id that is not on the list falls back to the engine's pick and is noted.
function getAnswered(list, who, picked) {
  const id = askDoor(who.door, list, who, picked.id);
  if (id === null) {
    return picked;
  }
  const answered = list.find(function (option) { return option.id === id; });
  if (answered === undefined) {
    const key = getDecisionKey(who);
    if (!who.door.fallbacks.includes(key)) {
      who.door.fallbacks.push(key);
    }
    return picked;
  }
  return answered;
}
