import { askOrDefault } from "../core/decideDoor.js";
import { PROMPT_KINDS_BY_MODE } from "../../../data/match3/promptConfig.js";

// Rules (rule-inventory): GAME-25, CCH-01.
// The coach's decisions through the one door (docs/planned/engine-interface.md, "Prompts"; Ola 25 Dec: the coach prompt and the timeout request are typed prompt kinds). The coach of a side is
// the actor "coach:home" or "coach:away", asked in team mode only. A coach decision has the engine's own choice as its default answer, so a game answered with the defaults is the game
// the engine plays alone. state.coachStep counts the coach prompts so that two asks at one possession (a stop's changes, then a timeout's) have different keys.

export function isCoachAsked(game, side) {
  const control = game.door === undefined ? null : game.door.control;
  return control !== null && control.side === side && PROMPT_KINDS_BY_MODE[control.mode].includes("coach");
}

// Asks the human coach of `side` which of `list` (options { id, detail }) he wants, `engineId` being what the engine would do. Returns the id (the engine's when he answered with the
// default or an id not on the list, which is noted as a fallback). Throws PromptNeeded when he has not answered.
export function askCoach(game, state, side, rollName, list, engineId) {
  const who = { rollName, actorId: "coach:" + side, possession: state.possession, step: state.coachStep };
  state.coachStep += 1;
  return askOrDefault(game.door, list, who, engineId);
}
