import { pickNext } from "./nextPick.js";
export { getBallLossChance, loseBall } from "../drive/ballLoss.js";

// What the dribbling actions share (isolation, low post): the chance of losing the ball, the ball lost, and the handler's pick after the action. The floor after the action is
// what the pick reads, so an offset defender or a defender yielding ground is already in the options.

// After the action the handler picks again, as after a catch (27 Dec, Ola): whoever has the ball is on the ball, so the pool is every available play (his shot, his drives, a pass,
// another move), on the floor as it is now, and that is played to the end. The pick is written on the action's event as `then`. The step-back does not use this: it ends in its own shot.
export function followUp(context, helpers, event) {
  // He has dribbled (27 Dec, Ola: a shot off the dribble is a pull-up): a catch earlier in the possession no longer makes his shot a catch-and-shoot, and no assist is paid on it.
  context.caught = false;
  context.step += 1;
  const result = pickNext(context, helpers);
  event.then = result.choice;
  return result;
}
