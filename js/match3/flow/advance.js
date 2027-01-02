import * as quickConfig from "../../../data/match3/inboundOptionsConfig.js";
import { getDefenderStance, getRunStart, snapshotFloor } from "../movers/moverModel.js";
import { planChoreography, applyChoreography, writeChoreography } from "../movers/choreography.js";
import { getReachInSeconds, getSecondsToRun } from "../movers/moverSpeed.js";
import { distanceBetween, nearestOnSegment } from "../movers/geometry.js";
import { spend, toSeconds, toUnits } from "../core/clock.js";
import { rollChance } from "../core/rolls.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { getDefendersNow, getStanceShell } from "./floorReaders.js";
import { pushEvent, addFrame } from "../events/eventWriter.js";
import { getPassChances, resolvePass } from "../drive/passing.js";
import { runTransition } from "./transition.js";
import { getLateCauses } from "./lateCause.js";
import { getBringUpId, getCarryTurnoverChance, getEntryPoint, getPassPosition, pickStarter } from "./entryRoles.js";
import * as breakConfig from "../../../data/match3/breakConfig.js";
import * as timeConfig from "../../../data/match3/timeConfig.js";

// Rules (rule-inventory): POS-41, ENT-02, ENT-03.
// The way from a change of possession to the first action (docs/planned/flow-plan.md; the rules are the decided ones in docs/planned/match.md "getting into the set"). The
// floor of the possession before has been turned (turnFloor): everyone stands where he stood, now in the new attacker's frame, and the ball is with `context.handlerId`
// (the rebounder). In order:
//   1. the outlet: if he is not the bring-up man (the coach's pick, else the best ball handler) he passes to him; the pass can be taken or go bad;
//   2. the carry: the bring-up man carries it up to where he passes from (or to his own zone when he is the starter), the other four go to their zones, the defenders to
//      their stance against their men as far as their speed takes them in that time (a late defender is a real state); the carry costs whole units and can be lost;
//   3. the entry pass: into the starter's zone, by the one pass of the engine (drive/passing.js); failing is a turnover;
//   4. the bring-up man walks to his own slot (alongside the next action, no units).
// The starter is picked by value (entryRoles.js) and becomes the handler of the possession. Returns undefined, or { end: "turnover", points: 0 } when the ball was lost on the
// way (then the possession ends there). Every step spends its units from the clock, so the shot clock runs.

// Where the defenders will stand: each in his stance against the zone his man goes to ([{ id, x, y, player }]).
function getDefendersAt(context, targetOf, onBallId) {
  return Object.keys(context.matchup).map(function (key) {
    const manId = Number(key);
    const id = context.matchup[manId];
    const stance = getDefenderStance(targetOf[manId], manId === onBallId, getStanceShell(context, manId));
    return { id, x: stance.x, y: stance.y, player: context.defense.byId[id] };
  });
}


// The seconds the step lasts on the floor: the longest run of the offence (each man runs to his zone at his own speed, however many units the clock is charged: the picture is
// stretched to the slowest runner), at least `units`. The defenders get the same seconds (the offence was set after up to 6 s of running while the
// defence had only the clock's 2).
export function getCarrySeconds(context, setup, roles, targetOf, carryTo, units) {
  const floor = context.floor;
  let seconds = units;
  for (const id of setup.offense.assignment) {
    const to = id === roles.bringUpId ? carryTo : targetOf[id];
    seconds = Math.max(seconds, getSecondsToRun(context.offense.byId[id], distanceBetween(floor.byId[id], to), false, context.ratingContext, getRunStart(floor.byId[id], to), id === roles.bringUpId));
  }
  return seconds;
}

// The moves of the carry: the bring-up man to `carryTo`, the others to their zones, the defenders toward their stance as far as the step's seconds of running take them.
function planCarry(context, setup, roles, targetOf, carryTo, units) {
  const seconds = getCarrySeconds(context, setup, roles, targetOf, carryTo, units);
  const floor = context.floor;
  const intentions = [{ id: roles.bringUpId, kind: "relocate", to: carryTo, minSeconds: units }];
  for (const id of setup.offense.assignment) {
    if (id !== roles.bringUpId) {
      intentions.push({ id, kind: "relocate", to: targetOf[id] });
    }
  }
  for (const id of setup.offense.assignment) {
    const defenderId = context.matchup[id];
    // He does not know where his man is going: he stands between his man and the rim (getDefenderStance) and aims again at that place as his man moves (hex/hexPaths.js, `follow`). The man
    // with the ball ends where he carries it (carryTo), the others at their zones; a defender who lost the ball on a steal is late in setting off.
    const shell = getStanceShell(context, id);
    const aim = function (point) { return getDefenderStance(point, id === roles.bringUpId, shell); };
    const surprised = context.surprised.includes(defenderId);
    intentions.push({ id: defenderId, kind: "relocate", to: aim(floor.byId[id]), delay: surprised ? breakConfig.STEAL_REACTION_SECONDS : 0, minSeconds: seconds, follow: { manId: id, manTo: id === roles.bringUpId ? carryTo : targetOf[id], aim } });
  }
  return planChoreography(context, intentions);
}

// The carry lost: his defender takes the ball if he can reach it, else it goes loose where the carry ended.
function loseCarry(context, roles) {
  const floor = context.floor;
  const carrier = floor.byId[roles.bringUpId];
  const thiefId = context.matchup[roles.bringUpId];
  const thief = floor.byId[thiefId];
  const reach = getReachInSeconds(context.defense.byId[thiefId], toSeconds(timeConfig.LOST_CARRY_UNITS), false, context.ratingContext);
  const reached = reach >= distanceBetween(thief, carrier);
  const lost = pushEvent(context.log, "turnover", roles.bringUpId, { cause: "carryLost", stealerId: reached ? thiefId : null });
  if (reached) {
    const run = planChoreography(context, [{ id: thiefId, kind: "intercept", to: nearestOnSegment(thief, carrier, carrier), minSeconds: toSeconds(timeConfig.LOST_CARRY_UNITS) }]);
    lost.moves = writeChoreography(context.log, run);
    applyChoreography(floor, run);
    floor.ball.holder = thiefId;
  } else {
    floor.ball.holder = null;
    floor.ball.point = { x: carrier.x, y: carrier.y };
  }
  lost.frameId = addFrame(context.log, snapshotFloor(floor, context.log.attackDir));
  return { end: "turnover", points: 0 };
}

function walkToSlot(context, roles, targetOf) {
  const plan = planChoreography(context, [{ id: roles.bringUpId, kind: "relocate", to: targetOf[roles.bringUpId] }]);
  applyChoreography(context.floor, plan);
  const event = pushEvent(context.log, "advance", roles.bringUpId, { how: "settle", units: 0 });
  event.moves = writeChoreography(context.log, plan);
  event.frameId = addFrame(context.log, snapshotFloor(context.floor, context.log.attackDir));
}

export function runBringUp(context, setup) {
  const floor = context.floor;
  const rc = context.ratingContext;
  const targetOf = {};
  for (const id of setup.offense.assignment) {
    targetOf[id] = getEntryPoint(setup.offense.zoneOf[id]);
  }
  const helpers = { log: context.log, clock: context.clock };
  // The ball carrier looks up the floor first: a break (pass to a runner ahead of his man, or run) or, if none is worth it, the way into the set.
  if (setup.how === "steal") {
    floor.byId[context.handlerId].headStart = breakConfig.STEAL_HEAD_START;
  }
  // Only a live ball breaks (a defensive rebound or a steal): after a jump ball the ten stand round the circle, and after a dead ball (a made basket, a turnover nobody took, a stop) the defence
  // has all the time it needs to get back, so the offence goes straight for its places in the set.
  const early = setup.how === "defensiveRebound" || setup.how === "steal" ? runTransition(context, helpers) : undefined;
  if (setup.how === "steal") {
    delete floor.byId[context.handlerId].headStart;
  }
  if (early !== undefined) {
    return early;
  }
  // After a steal the stealer is the bring-up man and the starter (POS-03): no outlet, no entry pass.
  const stolen = setup.how === "steal";
  const bringUpId = stolen ? context.handlerId : getBringUpId(setup, rc);
  const roles = { bringUpId, starterId: stolen ? bringUpId : pickStarter(context, setup, bringUpId, getDefendersAt(context, targetOf, undefined)) };

  if (context.handlerId !== bringUpId) {
    const from = { x: floor.byId[context.handlerId].x, y: floor.byId[context.handlerId].y };
    const to = { x: floor.byId[bringUpId].x, y: floor.byId[bringUpId].y };
    const chances = getPassChances(context, context.offense.byId[context.handlerId], from, to, getDefendersNow(context));
    const outlet = resolvePass(context, helpers, { passerId: context.handlerId, receiverId: bringUpId, from, to, chances });
    if (!outlet.completed) {
      return { end: "turnover", points: 0 };
    }
    floor.ball.holder = bringUpId;
  }

  const starterZone = setup.offense.zoneOf[roles.starterId];
  const position = getPassPosition(starterZone, roles.starterId === bringUpId);
  const carryTo = getEntryPoint(position);
  // The quick advance (flow/inbound.js): he caught it on the move, so the carry takes less clock.
  const saved = setup.quick === true ? quickConfig.QUICK_SAVED_UNITS : 0;
  const units = Math.max(timeConfig.MIN_ACTION_UNITS, toUnits(getSecondsToRun(context.offense.byId[bringUpId], distanceBetween(floor.byId[bringUpId], carryTo), false, rc, getRunStart(floor.byId[bringUpId], carryTo), true)) - saved);
  const plan = planCarry(context, setup, roles, targetOf, carryTo, toSeconds(units));
  const because = getLateCauses(context, setup, targetOf, getCarrySeconds(context, setup, roles, targetOf, carryTo, toSeconds(units)));
  applyChoreography(floor, plan);
  spend(context.clock, units);
  const carry = pushEvent(context.log, "advance", bringUpId, { how: "bringUp", units, starterId: roles.starterId });
  carry.moves = writeChoreography(context.log, plan);
  carry.because = because;
  carry.frameId = addFrame(context.log, snapshotFloor(floor, context.log.attackDir));
  context.step += 1;
  if (rollChance(context.seed, context.possession, ROLL_NAMES.CARRY_TURNOVER, bringUpId, getCarryTurnoverChance(context.offense.byId[bringUpId], context.defense.byId[context.matchup[bringUpId]], position, rc), context.step)) {
    return loseCarry(context, roles);
  }

  if (roles.starterId !== bringUpId) {
    const from = { x: floor.byId[bringUpId].x, y: floor.byId[bringUpId].y };
    const to = { x: floor.byId[roles.starterId].x, y: floor.byId[roles.starterId].y };
    const chances = getPassChances(context, context.offense.byId[bringUpId], from, to, getDefendersNow(context));
    const entry = resolvePass(context, helpers, { passerId: bringUpId, receiverId: roles.starterId, from, to, chances });
    if (!entry.completed) {
      return { end: "turnover", points: 0 };
    }
    walkToSlot(context, roles, targetOf);
  }
  floor.ball.holder = roles.starterId;
  context.handlerId = roles.starterId;
  return undefined;
}
