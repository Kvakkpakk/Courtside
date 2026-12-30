import { createGameMachine, stepGame, getGameResult } from "./runGame.js";
import { checkpointGame, restoreGame } from "./gameCheckpoint.js";
import { createDoor, PromptNeeded } from "../core/decideDoor.js";
import { getPeriod } from "../core/clock.js";

// The human-answer interface (docs/planned/engine-interface.md): a game played with one side's decisions asked of a human. setup is the game record of runGame plus
// `control` ({ side, mode: "lock" | "team", playerId } or none). The game is stepped one possession at a time; a possession that reaches a decision the human controls and has
// not answered stops with a PromptNeeded, the machine goes back to the possession's checkpoint, and the prompt is handed out. An answer is an option id (null or undefined:
// the engine's own pick); the possession is then played again from its checkpoint with the answer in. An undo puts the last answer away and goes back to the checkpoint of the
// possession it belonged to: no replay from the seed, and the same named rolls give the same game. Only the last answer can be undone (Ola, 27 Dec): after an undo there is
// nothing to undo until the next answer.
const MAX_POSSESSIONS = 2000;

function makeSideOf(setup) {
  const sideOf = {};
  for (const side of ["home", "away"]) {
    for (const player of setup.teams[side].players.concat((setup.benches || {})[side] || [])) {
      sideOf[player.id] = side;
    }
    // The coach of a side is an actor of the door too (flow/coachDoor.js), asked in team mode.
    sideOf["coach:" + side] = side;
  }
  return sideOf;
}

function finishPrompt(h, prompt) {
  const clock = h.m.clock;
  return { ...prompt, period: getPeriod(clock), score: { ...h.m.log.score }, shotClock: clock.shotClock };
}

// Plays on until the next prompt (returned) or the end of the game (null).
function advance(h) {
  while (!h.m.done && h.m.state.possession < MAX_POSSESSIONS) {
    if (h.checkpoint === null && h.door.control !== null) {
      h.checkpoint = checkpointGame(h.m);
    }
    try {
      stepGame(h.m);
      h.checkpoint = null;
    } catch (error) {
      if (!(error instanceof PromptNeeded)) {
        throw error;
      }
      restoreGame(h.m, h.checkpoint);
      h.pending = finishPrompt(h, error.prompt);
      return h.pending;
    }
  }
  h.pending = null;
  return null;
}

export function createHumanGame(setup) {
  const door = createDoor(setup.control === undefined ? null : setup.control, makeSideOf(setup));
  const h = { m: createGameMachine(setup, door), door, checkpoint: null, last: null, count: 0, pending: null };
  advance(h);
  return h;
}

export function answerHuman(h, id) {
  h.door.answers.set(h.pending.key, id === undefined ? null : id);
  h.last = { key: h.pending.key, checkpoint: h.checkpoint };
  h.count += 1;
  return advance(h);
}

export function undoHuman(h) {
  const last = h.last;
  if (last === null) {
    return h.pending;
  }
  h.last = null;
  h.count -= 1;
  h.door.answers.delete(last.key);
  h.checkpoint = last.checkpoint;
  restoreGame(h.m, last.checkpoint);
  return advance(h);
}

// The generator form (for tools and scripted answerers): yields each prompt, takes the answer id, returns the result.
export function* createGame(setup) {
  const h = createHumanGame(setup);
  while (h.pending !== null) {
    const id = yield h.pending;
    answerHuman(h, id);
  }
  return getGameResult(h.m);
}

// The game screen's wrapper: getStep() is the prompt now (null at the end), answer(id), undo(), getAnswerCount(), getResult() (once the game is over).
export function createSession(setup) {
  const h = createHumanGame(setup);
  return {
    getStep: function () { return h.pending; },
    answer: function (id) { return answerHuman(h, id); },
    undo: function () { return undoHuman(h); },
    getAnswerCount: function () { return h.count; },
    canUndo: function () { return h.last !== null; },
    getFallbacks: function () { return h.door.fallbacks.slice(); },
    getResult: function () { return h.m.done ? getGameResult(h.m) : null; },
    // The log so far (the possessions played, not the one waiting at a prompt): the page draws the court and the lines from it while the game is live.
    getLog: function () { return h.m.log; },
  };
}
