// Rules (rule-inventory): SES-01.
import { createGameMachine, stepGame, getGameResult, markGame, rewindGame } from "./runGame.js";
import { copyLogWith } from "./gameLog.js";
import { createDoor, PromptNeeded } from "../core/decideDoor.js";
import { getPeriod } from "../core/clock.js";

// The human-answer interface (docs/planned/engine-interface.md): a game played with one side's decisions asked of a human. setup is the game record of runGame plus
// `control` ({ side, mode: "lock" | "team", playerId } or none). The game is stepped one step at a time (runGame.js stepGame: all or nothing); a step that reaches a decision the human
// controls and has not answered stops with a PromptNeeded and has changed nothing, and the prompt is handed out. An answer is an option id (null or undefined: the engine's own pick);
// the step is then played again with the answer in. An undo puts the last answer away and rewinds the machine to the place it had at that prompt (`markGame`): no replay from the seed,
// and the same named rolls give the same game. Only the last answer can be undone: after an undo there is nothing to undo until the next answer.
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
    try {
      stepGame(h.m);
    } catch (error) {
      if (!(error instanceof PromptNeeded)) {
        throw error;
      }
      // A step that stops at a prompt has changed nothing (runGame.js stepGame), so the machine is as it was when the step began: that is the place an undo comes back to. What the possession
      // had played before the prompt is kept for the page.
      h.mark = markGame(h.m);
      h.partial = copyLogWith(h.m.log, error.possessionLog);
      h.pending = finishPrompt(h, error.prompt);
      return h.pending;
    }
  }
  h.mark = null;
  h.pending = null;
  h.partial = null;
  return null;
}

export function createHumanGame(setup) {
  const door = createDoor(setup.control === undefined ? null : setup.control, makeSideOf(setup));
  const h = { m: createGameMachine(setup, door), door, mark: null, last: null, count: 0, pending: null, partial: null };
  advance(h);
  return h;
}

export function answerHuman(h, id) {
  h.door.answers.set(h.pending.key, id === undefined ? null : id);
  h.last = { key: h.pending.key, mark: h.mark };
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
  rewindGame(h.m, last.mark);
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

// The game screen's wrapper: getStep is the prompt now (null at the end), answer(id), undo, getAnswerCount, getResult (once the game is over).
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
    // The log so far: the possessions played and, at a prompt, the part of the possession that has been played up to it (the same events the replay after the answer starts with).
    getLog: function () { return h.partial === null ? h.m.log : h.partial; },
    // The log of the possessions played only (as the page had it before the partial log).
    getPlayedLog: function () { return h.m.log; },
  };
}
