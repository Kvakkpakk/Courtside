import { getDefEffect } from "./defCards.js";
import * as config from "../../../data/match/foulHardnessConfig.js";
import { clamp } from "../../shared/utils.js";

// Foul calls: who makes contact, whether the referee sees it, how hard it is (data/match/foulHardnessConfig.js).

function skillOf(player, weights) {
  let sum = 0;
  let total = 0;
  for (const [name, weight] of Object.entries(weights)) {
    sum += (player[name] === undefined ? 50 : player[name]) * weight;
    total += weight;
  }
  return sum / total;
}

// How much more or less often than the usual this player makes contact in this situation (1 is the usual): his proneness and his skills for the situation.
export function getContactScale(player, cause) {
  const prone = config.CONTACT_PRONENESS_RANGE[0] + (config.CONTACT_PRONENESS_RANGE[1] - config.CONTACT_PRONENESS_RANGE[0]) * (player.foulProneness === undefined ? 50 : player.foulProneness) / 100;
  const skill = skillOf(player, config.CAUSE_SKILLS[cause] || config.CAUSE_SKILLS.mid);
  const bySkill = config.CONTACT_SKILL_RANGE[0] + (config.CONTACT_SKILL_RANGE[1] - config.CONTACT_SKILL_RANGE[0]) * skill / 100;
  const hawk = cause === "reach" ? 1 + getDefEffect(player, "ballHawk", "reachFoulMultiplier") : 1;
  return prone * bySkill * hawk;
}

// The chance the referee misses a contact by this player. referee: { ruleIQ, positionIQ, strictness } (the crew's average) or undefined (a usual referee).
export function getMissChance(player, cause, referee) {
  const ref = referee === undefined ? { ruleIQ: 55, positionIQ: 55, strictness: 50 } : referee;
  const refIQ = (ref.ruleIQ + ref.positionIQ) / 2;
  const skill = skillOf(player, config.CAUSE_SKILLS[cause] || config.CAUSE_SKILLS.mid);
  const base = config.MISS_BASE + config.MISS_PER_POINT * (skill - refIQ);
  const strict = 1 - config.STRICTNESS_SHARE * (ref.strictness - 50) / 50;
  return clamp(base * strict, config.MISS_MIN, config.MISS_MAX);
}

// The crew of a game: the average stats of three referees picked by the seed (a game without referees has a usual crew).
export function getCrew(referees, seed) {
  if (referees === undefined || referees.length === 0) {
    return undefined;
  }
  const picked = [];
  let n = Math.abs(Math.floor(seed)) + 7;
  while (picked.length < Math.min(3, referees.length)) {
    const ref = referees[n % referees.length];
    if (!picked.includes(ref)) {
      picked.push(ref);
    }
    n = (n * 31 + 17) % 100003;
  }
  const average = function (name) { return picked.reduce(function (sum, ref) { return sum + (ref[name] === undefined ? 55 : ref[name]); }, 0) / picked.length; };
  return { ruleIQ: average("ruleIQ"), positionIQ: average("positionIQ"), strictness: average("strictness"), ids: picked.map(function (ref) { return ref.id; }) };
}

export function getDrawScale(player) {
  const draw = player.foulDrawing === undefined ? 50 : player.foulDrawing;
  const magnet = player.loadout !== undefined && player.loadout.includes("foulMagnet") ? 1 + config.FOUL_MAGNET_BONUS : 1;
  return (config.DRAW_RANGE[0] + (config.DRAW_RANGE[1] - config.DRAW_RANGE[0]) * draw / 100) * magnet;
}

// A flop (selling contact that was not there): returns true when the referee is fooled and calls a foul.
export function rollFlop(shooter, kind, referee, rng) {
  if (!config.FLOP_KINDS.includes(kind)) {
    return false;
  }
  const flop = (shooter.flopping === undefined ? 40 : shooter.flopping) / 50;
  if (rng() >= config.FLOP_CHANCE * flop) {
    return false;
  }
  const ref = referee === undefined ? { ruleIQ: 55, positionIQ: 55 } : referee;
  const refIQ = (ref.ruleIQ + ref.positionIQ) / 2;
  const fooled = clamp(config.FOOLED_BASE + config.FOOLED_PER_POINT * ((shooter.flopping === undefined ? 40 : shooter.flopping) - refIQ), 0.03, 0.8);
  return rng() < fooled;
}

// The level the referee calls: a hard foul can look lighter (the defender's skill and IQ against the referee's IQ). Returns { level, trueLevel }.
export function judgeLevel(level, defender, cause, referee, rng) {
  if (level === 0) {
    return { level, trueLevel: 0 };
  }
  const ref = referee === undefined ? { ruleIQ: 55, positionIQ: 55 } : referee;
  const refIQ = (ref.ruleIQ + ref.positionIQ) / 2;
  const skill = skillOf(defender, config.CAUSE_SKILLS[cause] || config.CAUSE_SKILLS.mid);
  const chance = clamp(config.LEVEL_DOWN_BASE + config.LEVEL_DOWN_PER_POINT * (skill - refIQ), 0.02, 0.5);
  return { level: rng() < chance ? level - 1 : level, trueLevel: level };
}

// Is a foul of this judged level and cause called under the foul floor (see INCIDENTAL_CAUSES in foulHardnessConfig.js)?
export function isCalled(level, cause, floor) {
  if (floor === undefined || floor <= 0) {
    return true;
  }
  if (floor === 1) {
    return !(level === 0 && config.INCIDENTAL_CAUSES.includes(cause));
  }
  return level >= floor - 1;
}
