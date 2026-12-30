import { rollChance } from "../core/rolls.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { getRating } from "../core/ratings.js";
import { spend, isShotClockOn } from "../core/clock.js";
import { distanceBetween } from "../movers/geometry.js";
import { applyChoreography, writeChoreography } from "../movers/choreography.js";
import { snapshotFloor } from "../movers/moverModel.js";
import { addFrame, pushEvent } from "../events/eventWriter.js";
import * as config from "../../../data/match3/driveAndKickConfig.js";
import * as timeConfig from "../../../data/match3/timeConfig.js";
import { getPlayers } from "./drivePlan.js";
import { planDrive } from "./helpChain.js";
import { floorDefendersAfter, getCloseout, getFinishValue, getKickOptions } from "./driveValue.js";
import { resolvePass } from "./passing.js";
import { runOnBallGamble } from "./gamble.js";
import { runChargeFoul, runHandCheckFoul } from "../fouls/playFouls.js";
import { getBallLossChance, loseBall } from "./ballLoss.js";
import { takeShot, finishShot } from "./finish.js";

// Rules (rule-inventory): DRV-06.
// After the drive everyone stands on the floor where the plan left him, so the places are read from the floor.
const noPlan = { after: function () { return null; } };

// Playing a drive (slice 2): the plan's moves are written and applied, then the handler finishes or kicks out. A screen (plays/ballScreen.js) is already set when given.

// The drive event: the moves of the plan, the frames before and after, the time the slowest move takes.
function writeDrive(context, helpers, plan, side) {
  const { log, clock } = helpers;
  const handler = context.offense.byId[context.handlerId];
  const frameBefore = addFrame(log, snapshotFloor(context.floor, log.attackDir));
  const moves = writeChoreography(log, plan.choreography);
  const spent = spend(clock, Math.max(timeConfig.MIN_ACTION_UNITS, Math.round(plan.seconds)));
  applyChoreography(context.floor, plan.choreography);
  const helperId = plan.helper !== null && plan.helper.gap <= config.HELP_CONTEST_FEET ? plan.helper.id : null;
  const event = pushEvent(log, "drive", handler.id, { side, stopped: plan.stopped, separationFeet: Math.round(plan.separation * 10) / 10, helperId, chain: plan.links.map(function (link) { return link.id; }) });
  event.frameId = addFrame(log, snapshotFloor(context.floor, log.attackDir));
  event.moves = moves;
  event.fromFrameId = frameBefore;
  return spent;
}

// Does he see the kick-out? Only when it is worth more than his own finish, and then by his read (onBallIQ).
function seesKick(context, handler, finish, kick) {
  if (kick === null || kick.value <= finish.value) {
    return false;
  }
  context.step += 1;
  const read = Math.min(config.KICK_READ_MAX, Math.max(config.KICK_READ_MIN, config.KICK_READ_BASE + (getRating(handler, "onBallIQ", context.ratingContext) - 60) * config.KICK_READ_PER_RATING));
  return rollChance(context.seed, context.possession, ROLL_NAMES.PICK_PASS_TARGET, handler.id, read, context.step);
}

// The kick-out: the pass is one unit in the air; the lane may be taken, the pass may fail, and else the receiver shoots with his man closing out.
function resolveKick(context, helpers, plan, kick) {
  const { log } = helpers;
  const floor = context.floor;
  const handler = context.offense.byId[context.handlerId];
  const chances = { failChance: kick.failChance, complete: kick.complete, lob: kick.lob };
  const passed = resolvePass(context, helpers, { passerId: handler.id, receiverId: kick.receiverId, from: plan.end, to: kick.place, chances });
  if (!passed.completed) {
    return passed.end === undefined ? { end: "turnover", points: 0 } : passed.end;
  }
  const receiverDefenderId = kick.defenderId;
  // He closes out from where the drive left him (he may have been the helper), as far as his speed takes him.
  const closeout = getCloseout(context, plan, receiverDefenderId, kick.place, floor.byId[receiverDefenderId]);
  applyChoreography(floor, { moves: [closeout] });
  floor.ball.holder = kick.receiverId;
  const open = distanceBetween(closeout.to, kick.place);
  const shot = takeShot(context, kick.receiverId, kick.kind, open, context.defense.byId[receiverDefenderId], floorDefendersAfter(context, noPlan), true, handler.id, helpers);
  log.events.filter(function (event) { return event.type === "shot"; }).slice(-1)[0].moves = writeChoreography(log, { moves: [closeout] });
  return finishShot(context, helpers, shot);
}

// A drive: the plan, the moves, then the finish or the kick-out.
export function resolveDrive(context, side, helpers, screen) {
  const { handler, defender } = getPlayers(context);
  // His defender may go for the ball first (drive/gamble.js; not behind a screen, where he is busy getting round it); a miss leaves him out of place, and the plan below reads the floor as it is.
  const gambled = screen === undefined ? runOnBallGamble(context, helpers) : null;
  if (gambled !== null) {
    return gambled;
  }
  const plan = planDrive(context, side, screen);
  // The plan is made again after the gamble missed and can take longer than the option was priced at (30 Dec, Ola: A): if the drive and the shot no longer fit in the shot clock,
  // he does not drive; he has picked up the ball and picks again from his shot and his passes (plays/pickPlay.js).
  if (isShotClockOn(helpers.clock) && Math.max(timeConfig.MIN_ACTION_UNITS, Math.round(plan.seconds)) + timeConfig.SHOT_RESERVE_UNITS > helpers.clock.shotClock) {
    return { pickedUp: true, driveEvent: helpers.log.events[helpers.log.events.length - 1] };
  }
  const spent = writeDrive(context, helpers, plan, side);
  // A drive stopped by the man in front of him may be a charge (an offensive foul: a dead-ball turnover).
  const charged = plan.stopped ? runChargeFoul(context, helpers, handler, defender) : null;
  if (charged !== null) {
    return charged;
  }
  const checked = runHandCheckFoul(context, helpers, defender, handler.id);
  if (checked !== null) {
    return checked;
  }
  // The ball lost on the dribble (30 Dec, Ola: lost-ball turnovers were 0.6 a team against the NBA's 2.7; POS-17: the same chance as the other dribbling actions, by his ball handling and the defender's hands).
  const lost = loseBall(context, helpers, handler, defender, getBallLossChance(handler, defender, config.DRIVE_TURNOVER_BASE, context.ratingContext));
  if (lost !== null) {
    return lost;
  }
  // Cut off and not charged (Ola, 27 Dec 22:44): he picks up the ball with the defender on him; the play lets him pick again from his shot and his passes only (plays/pickPlay.js).
  if (plan.stopped) {
    return { pickedUp: true, driveEvent: helpers.log.events.filter(function (event) { return event.type === "drive"; }).slice(-1)[0] };
  }
  const finish = getFinishValue(context, plan, false);
  // The kick-out is a pass of PASS_UNITS and the shot after it needs SHOT_RESERVE_UNITS: with less shot clock left after the drive he finishes himself (29 Dec).
  const kickFits = !isShotClockOn(helpers.clock) || helpers.clock.shotClock >= timeConfig.PASS_UNITS + timeConfig.SHOT_RESERVE_UNITS;
  const kicks = plan.stopped || spent.cutOff || !kickFits ? [] : getKickOptions(context, plan, finish.value);
  const best = kicks.reduce(function (most, kick) { return most === null || kick.value > most.value ? kick : most; }, null);
  if (seesKick(context, handler, finish, best)) {
    return resolveKick(context, helpers, plan, best);
  }
  const helperContests = plan.helper !== null && plan.helper.gap < plan.separation && plan.helper.gap <= config.HELP_CONTEST_FEET;
  const contester = helperContests ? context.defense.byId[plan.helper.id] : defender;
  const shot = takeShot(context, handler.id, finish.kind, finish.open, contester, floorDefendersAfter(context, noPlan), false, null, helpers);
  return finishShot(context, helpers, shot);
}
