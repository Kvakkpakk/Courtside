import { getAvailablePlays, getPlay } from "./playRegistry.js";
import { setPicker } from "./nextPick.js";
import { pickOption } from "./driveAndKick.js";
import * as timeConfig from "../../../data/match3/timeConfig.js";
import { runOffBeat } from "./offBeat.js";
import { getWaitOption, resolveWait, getPlaymakingOption, resolvePlaymaking, WAIT_ID, PLAYMAKING_ID } from "./wait.js";
import { getShootBias } from "../rules/coachSettings.js";
import { isShootOption } from "./shotOdds.js";

// Rules (rule-inventory): POS-16.
// One pick of the handler: every available play offers its options, he picks among all of them, and the play that offered the pick resolves it. Used for the first pick of a
// possession and for every pick after a catch. With less shot clock than the action
// needs, the handler shoots (the forced shot). Returns the play's result with `choice` (the option id) and `seen` (what was on offer).
export function pickAndResolve(context, helpers) {
  const beat = runOffBeat(context, helpers);
  // An illegal screen in the beat ends the possession before the handler picks.
  if (beat.end !== null) {
    return { ...beat.end, choice: "offBallFoul", seen: [] };
  }
  const list = [];
  for (const play of getAvailablePlays(context)) {
    for (const option of play.options(context)) {
      list.push({ ...option, playId: play.id });
    }
  }
  // The coach's shooting setting for this man (SET-01, POS-19): a nudge to the value of his own shots and isolations.
  const bias = getShootBias(context.offense.byId[context.handlerId], context.offense.settings);
  if (bias !== 0) {
    for (const option of list) {
      if (isShootOption(option) || option.playId === "isolation") {
        option.value += bias;
      }
    }
  }
  // The ball picked up after a cut-off drive: he cannot move with it, so only his shot and his passes are on offer (passAndCatch gives the next man his dribble back).
  const allowed = list.filter(function (option) {
    return option.cost + (isShootOption(option) ? 0 : timeConfig.SHOT_RESERVE_UNITS) <= helpers.clock.shotClock && (context.pickedUp !== true || isShootOption(option) || option.playId === "pass");
  });
  // The wait: the handler may stand on the ball so the off-ball men move; worth the best option now plus what the beat could add.
  const wait = allowed.length > 0 && context.pickedUp !== true ? getWaitOption(context, helpers, Math.max(...allowed.map(function (option) { return option.value; }))) : null;
  if (wait !== null) {
    list.push(wait);
    allowed.push(wait);
  }
  // The high post playmaking: a wait with two beats (plays/wait.js).
  const playmaking = allowed.length > 0 && context.pickedUp !== true ? getPlaymakingOption(context, helpers, Math.max(...allowed.filter(function (option) { return option.id !== WAIT_ID; }).map(function (option) { return option.value; }))) : null;
  if (playmaking !== null) {
    list.push(playmaking);
    allowed.push(playmaking);
  }
  const choice = pickOption(context, allowed.length > 0 ? allowed : list.filter(function (option) {
    return isShootOption(option);
  }));
  // A screen lasts only while he shoots or drives (plays/afterScreen.js); anything else (a pass, a new screen that sets its own, a handoff) ends it.
  if (choice.id !== WAIT_ID && choice.id !== PLAYMAKING_ID && choice.playId !== "driveAndKick") {
    context.liveScreen = undefined;
  }
  const result = choice.id === WAIT_ID ? resolveWait(context, helpers, choice) : choice.id === PLAYMAKING_ID ? resolvePlaymaking(context, helpers, choice) : getPlay(choice.playId).resolve(context, choice.id, helpers);
  result.choice = choice.id;
  result.seen = list.map(function (option) { return { id: option.id, value: option.value, stopped: option.detail === undefined ? undefined : option.detail.stopped }; });
  return result;
}

setPicker(pickAndResolve);
