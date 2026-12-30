import { markOut } from "../fouls/foulState.js";
import { chooseReplacement, swapOnFloor } from "./substitutions.js";
import { putIn } from "./lineups.js";
import { pushGameEvent } from "./gameLog.js";

// Injuries in the game loop (GAME-18; docs/planned/flow-plan.md): the possession wrote the `injury` event and the loss (fouls/injuries.js); here the loss goes into the rating stack for the
// rest of the game and a man who is too hurt leaves at the next stop, which an injury makes of a live ball too (a live start becomes an inbound). The replacement is the forced-change rule's.

export function noteInjuries(state, run) {
  for (const hurt of run.injuries) {
    state.injury[hurt.id] = Math.max(state.injury[hurt.id] || 0, hurt.share);
    if (hurt.leaves && !state.leavers.includes(hurt.id)) {
      state.leavers.push(hurt.id);
    }
  }
}

// Before the possession `next` ({ team, start, floor }): the men too hurt to go on are replaced where they stand. Returns the next start.
export function runInjuryStop(game, state, log, next) {
  if (state.leavers.length === 0) {
    return next;
  }
  let current = next;
  for (const id of state.leavers.splice(0)) {
    const side = state.teams.home.players.some(function (player) { return player.id === id; }) ? "home" : "away";
    const leaver = state.teams[side].players.find(function (player) { return player.id === id; });
    const replacement = leaver === undefined ? null : chooseReplacement(state.benches[side], leaver, state.fouls);
    if (replacement === null) {
      continue;
    }
    markOut(state.fouls, id, "injured");
    swapOnFloor(current.floor, id, replacement.id);
    putIn(state, side, id, replacement.id, true);
    pushGameEvent(log, "substitution", next.team, { actor: id, side, outId: id, inId: replacement.id, reason: "injury" });
    if (["defensiveRebound", "steal", "offensiveRebound"].includes(current.start.how)) {
      current = { team: current.team, start: { how: "deadBall" }, floor: current.floor };
    }
  }
  return current;
}
