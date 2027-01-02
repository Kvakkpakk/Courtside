// Rules (rule-inventory): RNG-01.
import { isRollName } from "./rollNames.js";
import { ROLL_ACTOR_SPREAD } from "../../../data/match3/rollConfig.js";

// A roll is a pure function of the match seed, the possession number, the rule's name and the actor, so the same call always gives the same number
// however many other rolls happened, and prompts and undone answers never disturb the stream.

// Turns a piece of text into a 32-bit number.
function hashText(text) {
  let hash = 1779033703 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 3432918353);
    hash = (hash << 13) | (hash >>> 19);
  }
  hash = Math.imul(hash ^ (hash >>> 16), 2246822507);
  hash = Math.imul(hash ^ (hash >>> 13), 3266489909);
  return (hash ^ (hash >>> 16)) >>> 0;
}

// A number from 0 up to (not including) 1. actorId may be null for a roll nobody owns. step tells apart two rolls of the same rule in one possession.
export function roll(seed, possession, ruleName, actorId, step) {
  if (!isRollName(ruleName)) {
    throw new Error("Unknown roll name: " + ruleName);
  }
  return hashRoll(seed, possession, ruleName, actorId, step);
}

function hashRoll(seed, possession, key, actorId, step) {
  let t = hashText([seed, possession, key, actorId === undefined || actorId === null ? "-" : actorId, step === undefined ? 0 : step].join("|")) + 0x6d2b79f5;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// True with the given chance. With a spread above zero the chance is moved by up to the spread, from a second roll; with zero there is no second roll.
export function rollChance(seed, possession, ruleName, actorId, chance, step) {
  let adjusted = chance;
  if (ROLL_ACTOR_SPREAD !== 0) {
    adjusted += (hashRoll(seed, possession, ruleName + ".spread", actorId, step) - 0.5) * 2 * ROLL_ACTOR_SPREAD;
  }
  return roll(seed, possession, ruleName, actorId, step) < adjusted;
}
