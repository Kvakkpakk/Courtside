import { clamp } from "../../shared/utils.js";
import { rollChance } from "../core/rolls.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import * as hardness from "../../../data/match/foulHardnessConfig.js";
import { getCauseSkill, getOutsideValue } from "./contact.js";
import { isCalled } from "../rules/foulCalls.js";

// The referees (CALL-02, CALL-03, CALL-06, CALL-09): who sees a contact, how hard the foul is and what level the crew calls. The crew is { ruleIQ, positionIQ, strictness }, the
// mean of three referees the season picked; no crew is a usual one.
export const USUAL_CREW = Object.freeze({ ruleIQ: 55, positionIQ: 55, strictness: 50 });

function getCrewIQ(crew) {
  return (crew.ruleIQ + crew.positionIQ) / 2;
}

// The chance the crew misses a contact by this man: a base plus a slope on how far his skill for the kind is above the crew's IQ, lowered by strictness.
export function getMissChance(defender, kind, crew, ratingContext) {
  const base = hardness.MISS_BASE + hardness.MISS_PER_POINT * (getCauseSkill(defender, kind, ratingContext) - getCrewIQ(crew));
  const strict = 1 - hardness.STRICTNESS_SHARE * (crew.strictness - 50) / 50;
  return clamp(base * strict, hardness.MISS_MIN, hardness.MISS_MAX);
}

// The true level of a foul by the fouler's roughness (an index of FOUL_LEVELS): 0 ordinary, 1 hard, 2 flagrant, 3 flagrant and ejected. Three named rolls, one per step.
export function rollFoulLevel(context, fouler) {
  const rough = getOutsideValue(fouler, "roughness") / 50;
  context.step += 1;
  if (!rollChance(context.seed, context.possession, ROLL_NAMES.FOUL_LEVEL, fouler.id, Math.min(1, hardness.HARD_CHANCE * rough * rough), context.step)) {
    return 0;
  }
  context.step += 1;
  if (!rollChance(context.seed, context.possession, ROLL_NAMES.FOUL_LEVEL, fouler.id, Math.min(1, hardness.FLAGRANT_SHARE * rough), context.step)) {
    return 1;
  }
  context.step += 1;
  return rollChance(context.seed, context.possession, ROLL_NAMES.FOUL_LEVEL, fouler.id, Math.min(1, hardness.EJECTION_SHARE * rough), context.step) ? 3 : 2;
}

// The level the crew calls: a hard foul can look one level lighter, by the defender's skill against the crew's IQ.
export function judgeLevel(context, trueLevel, defender, kind, crew) {
  if (trueLevel === 0) {
    return 0;
  }
  context.step += 1;
  const chance = clamp(hardness.LEVEL_DOWN_BASE + hardness.LEVEL_DOWN_PER_POINT * (getCauseSkill(defender, kind, context.ratingContext) - getCrewIQ(crew)), 0.02, 0.5);
  return rollChance(context.seed, context.possession, ROLL_NAMES.FOUL_JUDGED, defender.id, chance, context.step) ? trueLevel - 1 : trueLevel;
}

// The foul the crew calls once contact is seen: its true level judged, and below the league's foul floor it is not called (CALL-10; `belowFloor`, written like a missed one).
export function getCalledFoul(context, defender, kind) {
  const trueLevel = rollFoulLevel(context, defender);
  const level = judgeLevel(context, trueLevel, defender, kind, context.crew);
  return isCalled(level, kind, context.foulFloor) ? { level, trueLevel } : { missed: true, belowFloor: true };
}

// A flop (CALL-08): no contact, the shooter sells it. Only on the listed kinds; the chance rises with his flopping; the crew falls for it by his flopping against its IQ. Returns true when it is called.
export function rollFlop(context, shooter, kind, crew) {
  if (!hardness.FLOP_KINDS.includes(kind)) {
    return false;
  }
  const flopping = getOutsideValue(shooter, "flopping");
  context.step += 1;
  if (!rollChance(context.seed, context.possession, ROLL_NAMES.FLOP, shooter.id, hardness.FLOP_CHANCE * flopping / 50, context.step)) {
    return false;
  }
  context.step += 1;
  const fooled = rollChance(context.seed, context.possession, ROLL_NAMES.FLOP_FOOLED, shooter.id, clamp(hardness.FOOLED_BASE + hardness.FOOLED_PER_POINT * (flopping - getCrewIQ(crew)), 0.03, 0.8), context.step);
  return fooled && isCalled(0, kind, context.foulFloor);
}

export function rollMissed(context, defender, kind, crew) {
  context.step += 1;
  return rollChance(context.seed, context.possession, ROLL_NAMES.FOUL_MISSED, defender.id, getMissChance(defender, kind, crew, context.ratingContext), context.step);
}

