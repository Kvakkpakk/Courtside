import { getCloseoutReach } from "../movers/closeoutTime.js";
import { zoneOf, distanceBetween } from "../movers/geometry.js";
import { planChoreography, getClearEnd } from "../movers/choreography.js";
import { getShotOdds, getShotKindAt, getAfterScreenBonus, getLobBonus, getZoneCardBonus, SHOT_POINTS } from "../plays/shotOdds.js";
import * as pickConfig from "../../../data/match/outcomeConfig.js";
import * as config from "../../../data/match3/driveAndKickConfig.js";
import * as timeConfig from "../../../data/match3/timeConfig.js";
import { stepToward } from "../movers/geometry.js";
import { getFullyOpenThreatOfKind } from "./matchupTable.js";
import { getPassChances, canLob } from "./passing.js";

// Rules (rule-inventory): POS-14.
// What a drive plan is worth (slice 2): the finish, or the best kick-out if that is worth more. Reads the plan's own moves (drive/drivePlan.js), so the value is of what
// is drawn. No rolls, no changes to the floor.

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

function getPlayers(context) {
  return { handler: context.offense.byId[context.handlerId], defender: context.defense.byId[context.matchup[context.handlerId]] };
}

function getOpenFeetAtFinish(plan) {
  if (plan.stopped) {
    return plan.separation;
  }
  return plan.helper !== null && plan.helper.gap <= config.HELP_CONTEST_FEET ? Math.min(plan.separation, plan.helper.gap) : plan.separation;
}

// Everyone stands where the drive left him: the on-ball defender, the helper and the screener's defender at the ends of their moves, the rest where they are.
export function floorDefendersAfter(context, plan) {
  return context.floor.movers.filter(function (mover) {
    return mover.side === "defense";
  }).map(function (mover) {
    const place = plan.after(mover.id) || mover;
    return { x: place.x, y: place.y, player: context.defense.byId[mover.id], id: mover.id };
  });
}

export function getFinishValue(context, plan, caught) {
  const { handler, defender } = getPlayers(context);
  const kind = getShotKindAt(plan.end);
  const open = getOpenFeetAtFinish(plan);
  const chance = getShotOdds(handler, kind, { defenderDistance: open, defender, defenders: floorDefendersAfter(context, plan), caught }, context.ratingContext);
  return { kind, open, chance, value: chance * SHOT_POINTS[kind] };
}

// The receiver's defender closes out on his man as far as his speed takes him in the time of the pass, not into the handler's finish or into anyone else. Made by the
// mover layer, so the end and the seconds are the ones that are drawn.
// Where the receiver's defender ends his closeout: as far toward his man as his speed takes him in the time of the pass, not into the handler's finish or into anyone else.
// Only the end is worked out (the same end the mover layer gives him, getClearEnd), not the way to it. The ends of one drive's evaluation are kept on the plan
// (`plan.closeouts`, shared by the plans of one tree of the help chain): they read the floor as it is now and the handler's end, which no link of the chain changes, so the
// same defender from the same place to the same man gives the same end whichever links the plan has.
export function getCloseoutEnd(context, plan, defenderId, place, defenderPlace) {
  const key = `${defenderId}|${defenderPlace.x}|${defenderPlace.y}|${place.x}|${place.y}|${plan.end.x}|${plan.end.y}`;
  const known = plan.closeouts.get(key);
  if (known !== undefined) {
    return known;
  }
  const reach = getCloseoutReach(context.defense.byId[defenderId], plan.end, place, context.ratingContext);
  const end = getClearEnd(context, defenderId, stepToward(defenderPlace, place, reach), [context.handlerId], [{ id: context.handlerId, x: plan.end.x, y: plan.end.y }]);
  plan.closeouts.set(key, end);
  return end;
}

// The closeout as a move, for the one that is played (the floor then is where the drive left everyone).
export function getCloseout(context, plan, defenderId, place, defenderPlace) {
  const to = getCloseoutEnd(context, plan, defenderId, place, defenderPlace);
  const moved = planChoreography({ ...context, floor: context.floor }, [{ id: defenderId, kind: "closeout", to, minSeconds: timeConfig.PASS_UNITS }], [], { ignore: [context.handlerId], bodies: [{ id: context.handlerId, x: plan.end.x, y: plan.end.y }] });
  return moved.moves[0];
}

// The best pass from the end of the drive to a teammate: the closeout is a race against the pass, and the lane is checked for a defender who can reach it. Only the kicks that
// can beat `beat` (the finish) are worked out: the receivers go in the order of the most their shot could be worth (the matchup table's open shot against the defender who
// covers him, times the pass value), and when that is not more than the best so far, nor is any of the rest. The options returned are the ones worked out.
const BOTH = [false, true];
const PLAIN = [false];
export function getKickOptions(context, plan, beat) {
  const { handler } = getPlayers(context);
  const defendersNow = floorDefendersAfter(context, plan);
  const rc = context.ratingContext;
  const receivers = [];
  for (const mover of context.floor.movers) {
    if (mover.side !== "offense" || mover.id === handler.id) {
      continue;
    }
    const place = plan.after(mover.id) || mover;
    const kind = getShotKindAt(place);
    // Who can close out on him: the defender who covers him at the end of the chain and his own defender (the one who left him; an X-out is the other one taking the pass).
    const covering = plan.covering[mover.id];
    const own = context.matchup[mover.id];
    const closers = covering === own ? [own] : [covering, own];
    // The roller and popper cards add to the screener's catch (not in the matchup table, so they are added to the ceiling here).
    const lobs = canLob(context, mover.id, place);
    const screenBonus = (plan.screen !== undefined && plan.screen.screenerId === mover.id ? getAfterScreenBonus(context.offense.byId[mover.id], kind, { caught: true, afterPickAndRoll: true }, rc) : 0) * SHOT_POINTS[kind]
      + (lobs ? getLobBonus(context.offense.byId[mover.id], kind, { caught: true, lob: true }, rc) * SHOT_POINTS[kind] : 0)
      + getZoneCardBonus(context.offense.byId[mover.id], kind, zoneOf(place)) * SHOT_POINTS[kind];
    let worst = -Infinity;
    for (const id of closers) {
      worst = Math.max(worst, getFullyOpenThreatOfKind(context.offense.byId[mover.id], context.defense.byId[id], kind, rc));
    }
    const ceiling = (worst + screenBonus) * pickConfig.PASS_VALUE_FACTOR;
    // A man whose ceiling cannot beat the finish is never looked at: he is left out here (the sorted loop below would stop at him anyway).
    if (beat !== undefined && ceiling <= beat) {
      continue;
    }
    receivers.push({ mover, place, kind, ceiling, closers, lobs });
  }
  receivers.sort(function (a, b) { return b.ceiling - a.ceiling; });
  const options = [];
  let best = beat === undefined ? -Infinity : beat;
  for (const { mover, place, kind, ceiling, closers, lobs } of receivers) {
    if (ceiling <= best) {
      break;
    }
    const receiver = context.offense.byId[mover.id];
    const afterScreen = plan.screen !== undefined && plan.screen.screenerId === mover.id;
    // The driver throws the better of the regular pass and, to a man at the rim with the lob finisher card, a lob (27 Dec, Ola: the passer has the option).
    let kick = null;
    for (const asLob of lobs ? BOTH : PLAIN) {
      // The defence takes the closeout that leaves him the worse shot (by the shot's own value; the first of the two on a tie).
      let chosen = null;
      for (const id of closers) {
        const defender = context.defense.byId[id];
        let defenderNow = null;
        for (const entry of defendersNow) {
          if (entry.id === id) {
            defenderNow = entry;
            break;
          }
        }
        const open = distanceBetween(getCloseoutEnd(context, plan, id, place, defenderNow), place);
        const chance = getShotOdds(receiver, kind, { defenderDistance: open, defender, defenders: defendersNow, caught: true, zone: zoneOf(place), afterPickAndRoll: afterScreen, lob: asLob }, rc);
        if (chosen === null || chance < chosen.chance) {
          chosen = { defenderId: id, open, chance };
        }
      }
      const { failChance, complete, lob } = getPassChances(context, handler, plan.end, place, defendersNow, mover.id, asLob);
      const asValue = complete * chosen.chance * SHOT_POINTS[kind] * pickConfig.PASS_VALUE_FACTOR;
      if (kick === null || asValue > kick.value) {
        kick = { receiverId: mover.id, place, kind, open: chosen.open, chance: chosen.chance, defenderId: chosen.defenderId, failChance, complete, lob, value: asValue };
      }
    }
    const value = kick.value;
    options.push(kick);
    best = Math.max(best, value);
  }
  return options;
}

// The value of a drive plan: the finish, or the best kick-out if that is worth more.
export function getPlanValue(context, plan) {
  const finish = getFinishValue(context, plan, false);
  const kicks = plan.stopped ? [] : getKickOptions(context, plan, finish.value);
  const bestKick = kicks.reduce(function (best, kick) { return best === null || kick.value > best.value ? kick : best; }, null);
  return { finish, bestKick, value: bestKick !== null && bestKick.value > finish.value ? bestKick.value : finish.value };
}
