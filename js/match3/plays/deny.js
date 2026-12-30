import { chooseOption } from "../core/decide.js";
import { getRating } from "../core/ratings.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { getSchemeRow } from "../core/schemeRow.js";
import { distanceBetween, stepToward, zoneOf } from "../movers/geometry.js";
import { planChoreography, applyChoreography, writeChoreography, clearOfOthers } from "../movers/choreography.js";
import { snapshotFloor } from "../movers/moverModel.js";
import { addFrame, pushEvent } from "../events/eventWriter.js";
import { getPassiveCardOn } from "./cardRating.js";
import { getCatchValue } from "./catchValue.js";
import { getDefendersNow } from "../movers/defendersNow.js";
import { zones } from "../../../data/match/zones.js";
import * as config from "../../../data/match3/denyConfig.js";

// Denying the pass: once per possession, at the first beat, each off-ball defender whose man is a pass away picks to stay in his stance or to deny (stand in the lane, data/match3/denyConfig.js).
// Denying is worth what it takes off the man's catch (the pass is harder with a man in the lane: drive/passing.js) less the back door it risks (a cut to the rim behind him: plays/offBeat.js
// delays his reaction), plus the bonus of a scheme that presses. He decides with his defensiveIQ through the shared rule.

function getDenySpot(context, manId) {
  const man = context.floor.byId[manId];
  const ball = context.floor.byId[context.handlerId];
  const spot = stepToward(man, ball, config.DENY_FEET);
  return clearOfOthers(spot, context.floor, [context.matchup[manId]]);
}

// The defenders' list as it would be with `defenderId` at `spot`.
function withDefenderAt(list, defenderId, spot) {
  return list.map(function (entry) { return entry.id === defenderId ? { ...entry, x: spot.x, y: spot.y } : entry; });
}

function getOption(context, manId, defendersNow) {
  const man = context.floor.byId[manId];
  const defenderId = context.matchup[manId];
  const spot = getDenySpot(context, manId);
  const stay = getCatchValue(context, manId, man, distanceBetween(context.floor.byId[defenderId], man), defendersNow);
  const deny = getCatchValue(context, manId, man, distanceBetween(spot, man), withDefenderAt(defendersNow, defenderId, spot));
  const pressing = ["deny", "full"].includes(getSchemeRow(context).press) ? config.DENY_SCHEME_BONUS : 0;
  const backdoor = config.DENY_BACKDOOR_POINTS * (1 + config.DENY_BACKDOOR_CARD_SHARE * getPassiveCardOn(context.offense.byId[manId], "cutter"));
  return { id: "deny", value: stay - deny - backdoor + pressing, spot, gain: stay - deny };
}

// Who can be denied: an off-ball man in a jump-shot zone, a pass away.
function getDeniable(context) {
  const ball = context.floor.byId[context.handlerId];
  return context.floor.movers.filter(function (m) {
    const feet = distanceBetween(m, ball);
    return m.side === "offense" && m.id !== context.handlerId && feet >= config.DENY_MIN_FEET && feet <= config.DENY_MAX_FEET && zones[zoneOf(m)].shotType !== undefined && zones[zoneOf(m)].shotType !== "rim";
  });
}

// Runs the picks once per possession. Writes a `deny` event for each who denies. `context.denying[defenderId] = true` for them.
export function runDenyPicks(context, helpers) {
  if (context.denying !== undefined) {
    return;
  }
  context.denying = {};
  const defendersNow = getDefendersNow(context);
  for (const m of getDeniable(context)) {
    const defender = context.defense.byId[context.matchup[m.id]];
    const option = getOption(context, m.id, defendersNow);
    context.step += 1;
    const choice = chooseOption([{ id: "stay", value: 0 }, option], { seed: context.seed, door: context.door, possession: context.possession, actorId: defender.id, step: context.step, iq: getRating(defender, "defensiveIQ", context.ratingContext), rollName: ROLL_NAMES.DENY_PICK });
    if (choice.id !== "deny") {
      continue;
    }
    context.denying[defender.id] = true;
    const frameBefore = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
    const plan = planChoreography(context, [{ id: defender.id, kind: "relocate", to: option.spot }], []);
    const event = pushEvent(helpers.log, "deny", defender.id, { manId: m.id, gain: Math.round(option.gain * 1000) / 1000 });
    event.fromFrameId = frameBefore;
    event.moves = writeChoreography(helpers.log, plan);
    applyChoreography(context.floor, plan);
    event.frameId = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
  }
}
