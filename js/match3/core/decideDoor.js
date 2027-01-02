import { PROMPT_KINDS_BY_MODE } from "../../../data/match3/promptConfig.js";
import { ROLL_NAMES } from "./rollNames.js";

// Rules (rule-inventory): POS-43, GAME-25.
// The decision door (docs/planned/engine-interface.md, "One door"): chooseOption (core/decide.js) asks it before it uses its own pick. A decision the human controls is answered by
// an option id from `door.answers` (a Map, key -> id, or null for "the engine's pick"); a decision with no answer yet stops the possession with a PromptNeeded, which the
// human-answer interface catches (flow/humanGame.js), asks, and replays the possession with the answer in. The key is the decision's name and place (the same parts that
// key its roll: possession, roll name, actor, step), so an answer means the same decision on every replay.

export class PromptNeeded extends Error {
  constructor(prompt) {
    super("prompt needed: " + prompt.key);
    this.prompt = prompt;
  }
}

// What each decision is shown as (every decision that goes through chooseOption has a roll name).
export const PROMPT_KIND_OF_ROLL = Object.freeze({
  [ROLL_NAMES.PICK_OPTION]: "pick",
  [ROLL_NAMES.OFFBALL_PICK]: "offBall",
  [ROLL_NAMES.SCREENER_PICK]: "screener",
  [ROLL_NAMES.INBOUND_PICK]: "inbound",
  [ROLL_NAMES.DENY_PICK]: "deny",
  [ROLL_NAMES.COVERAGE_ON_BALL]: "coverage",
  [ROLL_NAMES.COVERAGE_SCREENER]: "coverage",
  [ROLL_NAMES.HELP_DECISION]: "help",
  [ROLL_NAMES.HELP_ROTATE_DECISION]: "help",
  [ROLL_NAMES.REBOUND_CALL]: "rebound",
  [ROLL_NAMES.STANCE_PICK]: "stance",
  [ROLL_NAMES.DOUBLE_CALL]: "double",
  [ROLL_NAMES.COACH_TIMEOUT]: "coach",
  [ROLL_NAMES.COACH_SUBS]: "coach",
  [ROLL_NAMES.COACH_SCHEME]: "coach",
  [ROLL_NAMES.COACH_SETTINGS]: "coach",
});

// control: { side, mode: "lock" | "team", playerId } or null (nobody asked: the door is shut). sideOf: playerId -> "home" | "away".
export function createDoor(control, sideOf, answers) {
  return { control, sideOf, answers: answers === undefined ? new Map() : answers, fallbacks: [] };
}

export function getKindOf(rollName) {
  return PROMPT_KIND_OF_ROLL[rollName === undefined ? ROLL_NAMES.PICK_OPTION : rollName];
}

function isAsked(door, kind, actorId) {
  const control = door.control;
  if (control === null || kind === undefined || door.sideOf[actorId] !== control.side || !PROMPT_KINDS_BY_MODE[control.mode].includes(kind)) {
    return false;
  }
  return control.mode === "team" || control.playerId === actorId;
}

export function getDecisionKey(who) {
  return [who.possession, who.rollName === undefined ? ROLL_NAMES.PICK_OPTION : who.rollName, who.actorId, who.step].join("|");
}

// The numbers of an option the page needs, copied (the option itself holds plans and floors).
function summarize(option) {
  return { id: option.id, value: option.value, own: option.own, cost: option.cost, detail: option.detail };
}

// Returns the id the human answered, or null (not asked, or answered "the engine's pick"); throws PromptNeeded when he is asked and has not answered. `engineId` is the pick the
// engine would make, the default of the prompt.
export function askDoor(door, list, who, engineId) {
  const kind = getKindOf(who.rollName);
  // A decision with one option is not a decision: nobody is asked, the engine's pick stands (what is left once the rules have taken every other option away).
  if (!isAsked(door, kind, who.actorId) || list.length < 2) {
    return null;
  }
  const key = getDecisionKey(who);
  if (new Set(list.map(function (option) { return option.id; })).size !== list.length) {
    throw new Error("the options of " + key + " do not have unique ids: " + list.map(function (option) { return option.id; }).join(", "));
  }
  if (door.answers.has(key)) {
    return door.answers.get(key);
  }
  throw new PromptNeeded({ kind, topic: who.rollName === undefined ? ROLL_NAMES.PICK_OPTION : who.rollName, key, side: door.sideOf[who.actorId], actorId: who.actorId, possession: who.possession, options: list.map(summarize), defaultId: engineId });
}

// For a decision that is not a softmax pick (a stance, a double, the coach's calls): the id the human answered, else `engineId` (nobody is asked, he answered with the engine's pick, or the
// id is not on the list, which is noted as a fallback). Throws PromptNeeded when he is asked and has not answered.
export function askOrDefault(door, list, who, engineId) {
  if (door === undefined) {
    return engineId;
  }
  const answered = askDoor(door, list, who, engineId);
  if (answered === null) {
    return engineId;
  }
  if (!list.some(function (option) { return option.id === answered; })) {
    const key = getDecisionKey(who);
    if (!door.fallbacks.includes(key)) {
      door.fallbacks.push(key);
    }
    return engineId;
  }
  return answered;
}
