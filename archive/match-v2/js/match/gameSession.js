import { playGame } from "./game.js";

// A game with a human in it, for the game screen. The game is deterministic from its seed and the answers, so the session keeps
// the answers and undoes a call by playing the game again from the start with one answer fewer (no copy of any state is needed).
// teams and options are the same as in playGame (options.seed, options.control).

export function createSession(teams, options) {
  const answers = [];
  let generator;
  let step;

  function rebuild() {
    generator = playGame(teams, options);
    step = generator.next();
    for (const answer of answers) {
      step = generator.next(answer);
    }
  }
  rebuild();

  return {
    // { done: false, value: { prompt, side, possession, period, score, offenseKey, game } } while a call waits, or { done: true, value: game }.
    getStep() {
      return step;
    },
    // Answers the waiting call with the index of an option (undefined leaves it to the engine).
    answer(index) {
      answers.push(index);
      step = generator.next(index);
      return step;
    },
    // Takes back the last answer. Returns false when there is none.
    undo() {
      if (answers.length === 0) {
        return false;
      }
      answers.pop();
      rebuild();
      return true;
    },
    getAnswerCount() {
      return answers.length;
    },
  };
}
