import { addFrame, pushEvent } from "../events/eventWriter.js";
import { snapshotFloor } from "../movers/moverModel.js";
import { getPlayerValue } from "../../league/value.js";
import { isOut, isInTrouble, keepOnFloor } from "../fouls/foulState.js";

// Forced changes (FOUL-01, FOUL-03, GAME-22; docs/planned/flow-plan.md "Forced substitutions"): a man who fouls out or is ejected leaves at once and the best fitting man from the bench
// takes his place on the floor, where he stood. The coach's own changes (energy, foul trouble, the late lineup) come with stamina and the coach layer.

// The replacement: not out, not in foul trouble if anyone else will do, the same first position before another, then the strongest by value (ties to the lower id).
export function chooseReplacement(bench, leaver, foulState) {
  const free = bench.filter(function (player) { return !isOut(foulState, player.id); });
  const clean = free.filter(function (player) { return !isInTrouble(foulState, player.id); });
  const pool = clean.length > 0 ? clean : free;
  const samePosition = pool.filter(function (player) { return player.positions[0] === leaver.positions[0]; });
  const list = samePosition.length > 0 ? samePosition : pool;
  return list.slice().sort(function (a, b) { return getPlayerValue(b) - getPlayerValue(a) || a.id - b.id; })[0] || null;
}

// The man takes the leaver's place in everything the possession holds: the side's list, the matchup (a defender is a value, an offensive man a key), the mover on the floor.
function putOnFloor(context, side, outId, replacement) {
  const team = context[side];
  team.players = team.players.map(function (player) { return player.id === outId ? replacement : player; });
  delete team.byId[outId];
  team.byId[replacement.id] = replacement;
  if (side === "defense") {
    for (const manId of Object.keys(context.matchup)) {
      if (context.matchup[manId] === outId) {
        context.matchup[manId] = replacement.id;
      }
    }
  } else {
    context.matchup[replacement.id] = context.matchup[outId];
    delete context.matchup[outId];
    if (context.handlerId === outId) {
      context.handlerId = replacement.id;
    }
  }
  swapOnFloor(context.floor, outId, replacement.id);
}

// The man `inId` takes the place of `outId` on a floor: the same mover, the same spot, nobody's speed carried over, everyone who guarded or was guarded by him now has the new man.
export function swapOnFloor(floor, outId, inId) {
  const mover = floor.byId[outId];
  delete floor.byId[outId];
  mover.id = inId;
  mover.speedShare = 0;
  mover.headStart = 0;
  floor.byId[inId] = mover;
  for (const other of floor.movers) {
    if (other.assignment.kind === "man" && other.assignment.manId === outId) {
      other.assignment = { kind: "man", manId: inId };
    }
  }
}

// A man of either side leaves for `reason` ("foulOut" or "ejected"): a defender by a foul, an offensive man by an offensive foul. Writes the reason event, the `substitution` event and a frame;
// the change is kept in context.changes for the game loop. Returns the replacement, or null when nobody is left to send on.
export function makeForcedChange(context, helpers, outId, reason) {
  const side = context.offense.byId[outId] !== undefined ? "offense" : "defense";
  const leaver = context[side].byId[outId];
  const team = side === "offense" ? helpers.log.team : helpers.log.team === "home" ? "away" : "home";
  pushEvent(helpers.log, reason, outId, { side: team });
  const replacement = chooseReplacement(context[side].bench || [], leaver, context.fouls);
  if (replacement === null) {
    // Nobody to send on: a man who fouled out stays (NBA: no team below five), with a technical for each foul after it (fouls/foulState.js keepOnFloor); an ejected or hurt man cannot.
    if (reason === "foulOut") {
      keepOnFloor(context.fouls, outId);
      pushEvent(helpers.log, "stays", outId, { side: team, reason: "noPlayers" });
    }
    return null;
  }
  context[side].bench = context[side].bench.filter(function (player) { return player.id !== replacement.id; });
  putOnFloor(context, side, outId, replacement);
  const event = pushEvent(helpers.log, "substitution", outId, { side: team, outId, inId: replacement.id, reason });
  event.frameId = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
  context.changes.push({ side: team, outId, inId: replacement.id, reason });
  return replacement;
}
