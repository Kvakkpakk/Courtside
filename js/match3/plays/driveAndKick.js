import { chooseOption, getOptionChances } from "../core/decide.js";
import { getRating } from "../core/ratings.js";
import { DRIVE_TARGETS } from "../../../data/match/driveConfig.js";
import * as config from "../../../data/match3/driveAndKickConfig.js";
import * as timeConfig from "../../../data/match3/timeConfig.js";
import { distanceBetween, zoneOf } from "../movers/geometry.js";
import { getShotOdds, getShotKindAt, SHOT_POINTS } from "./shotOdds.js";
import { getPlayers } from "../drive/drivePlan.js";
import { planExpectedDrive } from "../drive/helpChain.js";
import { getContestedOpen } from "./double.js";
import { getLiveScreen, getScreenRoom } from "./afterScreen.js";
import { resolveDrive } from "../drive/driveResolve.js";
import { takeShot, finishShot } from "../drive/finish.js";
import { followUp } from "./dribbleAction.js";
import { getPlay } from "./playRegistry.js";
import { getDefendersNow } from "../movers/defendersNow.js";

// Rules (rule-inventory): DRV-01.
// The slice's first play (slice 2): the handler shoots from where he is or drives, and on a drive he finishes or kicks out to the man the help left open. The plan, the
// value and the playing of a drive live in js/match3/drive/ (shared with the ball screen); this file is only the play: its options, its pick and the shot from where he stands.
// Left out of the slice on purpose: blocks, fouls and free throws, passive cards, the leap term, the late-clock feet and the real rebound (a stub stands in).

function getShootOption(context, caught = context.caught) {
  const { handler, defender } = getPlayers(context);
  const mover = context.floor.byId[handler.id];
  const kind = getShotKindAt(mover);
  const defenders = getDefendersNow(context);
  const open = getContestedOpen(context, handler.id, distanceBetween(context.floor.byId[defender.id], mover) + getScreenRoom(context));
  const chance = getShotOdds(handler, kind, { defenderDistance: open, defender, defenders, caught }, context.ratingContext);
  // What the shot is worth from his own strengths, with nobody on him; the contest is the situation part (core/decide.js).
  const ownChance = getShotOdds(handler, kind, { defenderDistance: config.SHOOT_OWN_OPEN_FEET, defender, defenders: [], caught }, context.ratingContext);
  return { id: "shoot", value: chance * SHOT_POINTS[kind], own: Math.max(chance, ownChance) * SHOT_POINTS[kind], cost: timeConfig.SHOT_UNITS, detail: { kind, chance, open } };
}

// The screen just played, for a drive on its side (plays/afterScreen.js).
function getScreenOf(context, side) {
  const live = getLiveScreen(context);
  return live !== undefined && live.key === side ? live.screen : undefined;
}

// What a cut-off drive is worth (Ola, 27 Dec 22:44): he picks up the ball and chooses between his shot (off the dribble, the defender on him) and his passes. The stop leaves both men
// where they began, so the floor as it is now is the floor he picks from.
// He does not pick the best of them: the value is what his pick gives on average (the same softmax as the real pick, core/decide.js getOptionChances).
function getPickedUpValue(context) {
  // Priced as he will be: with the ball picked up, which makes his passes worse (drive/passing.js).
  const before = context.pickedUp;
  context.pickedUp = true;
  const list = [getShootOption(context, false)].concat(getPlay("pass").options(context));
  context.pickedUp = before;
  const chances = getOptionChances(list, getRating(context.offense.byId[context.handlerId], "onBallIQ", context.ratingContext));
  return list.reduce(function (sum, option, index) { return sum + chances[index] * option.value; }, 0);
}

function getDriveOption(context, side) {
  // The handler values the drive as he expects the defence to answer it, not by the defence's rolled decision (planExpectedDrive).
  const screen = getScreenOf(context, side);
  const plan = planExpectedDrive(context, side, screen);
  const value = plan.stopped ? getPickedUpValue(context) : plan.value;
  // What the drive is worth if he gets past is the part he always sees; the defender stopping it is the situation (core/decide.js).
  const own = plan.stopped ? Math.max(value, planExpectedDrive(context, side, screen, true).value) : plan.value;
  return {
    id: "drive:" + side, value, own, cost: Math.max(timeConfig.MIN_ACTION_UNITS, Math.round(plan.seconds)),
    detail: { side, stopped: plan.stopped, separation: plan.separation, helper: plan.helperId, finish: plan.finish, kick: plan.kick },
  };
}

function options(context) {
  const list = [getShootOption(context)];
  const targets = DRIVE_TARGETS[zoneOf(context.floor.byId[context.handlerId])];
  if (targets === undefined) {
    return list;
  }
  for (const side of Object.keys(targets)) {
    const taken = context.floor.movers.some(function (mover) { return mover.side === "offense" && mover.id !== context.handlerId && zoneOf(mover) === targets[side]; });
    if (!taken) {
      list.push(getDriveOption(context, side));
    }
  }
  return list;
}

// The pick goes through the one decision rule (core/decide.js): the handler sees his own strengths in full and the situation in proportion to his onBallIQ.
export function pickOption(context, list) {
  const handler = context.offense.byId[context.handlerId];
  return chooseOption(list, { seed: context.seed, door: context.door, possession: context.possession, actorId: context.handlerId, step: context.step, iq: getRating(handler, "onBallIQ", context.ratingContext) });
}

function resolve(context, optionId, helpers) {
  if (optionId !== "shoot") {
    const side = optionId.split(":")[1];
    const driven = resolveDrive(context, side, helpers, getScreenOf(context, side));
    if (driven.pickedUp !== true) {
      return driven;
    }
    // A drive that was cut off: the handler has picked up the ball (no more dribble: no drive, no isolation, no screen) and picks again from his shot and his passes.
    context.pickedUp = true;
    return followUp(context, helpers, driven.driveEvent);
  }
  const { handler, defender } = getPlayers(context);
  const handlerMover = context.floor.byId[handler.id];
  const kind = getShotKindAt(handlerMover);
  const open = getContestedOpen(context, handler.id, distanceBetween(context.floor.byId[defender.id], handlerMover) + getScreenRoom(context));
  // A catch-and-shoot after a pass is the passer's assist (POS-31).
  const assistId = context.caught && context.assistId !== undefined ? context.assistId : null;
  const shot = takeShot(context, handler.id, kind, open, defender, getDefendersNow(context), context.caught, assistId, helpers);
  return finishShot(context, helpers, shot);
}

export const driveAndKick = {
  id: "driveAndKick",
  // Always available: the handler can shoot from wherever he stands (a rebounder at the rim shoots his put-back); the drives are offered only from zones that have targets.
  requires: function () {
    return true;
  },
  options,
  resolve,
  moves: function (result) {
    return result.moves || [];
  },
  events: ["drive", "pass", "turnover", "shot", "rebound"],
};
