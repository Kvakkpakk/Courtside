import { spend, isShotClockOn } from "../core/clock.js";
import { applyChoreography, writeChoreography } from "../movers/choreography.js";
import { snapshotFloor } from "../movers/moverModel.js";
import { addFrame, pushEvent } from "../events/eventWriter.js";
import * as config from "../../../data/match3/driveAndKickConfig.js";
import * as timeConfig from "../../../data/match3/timeConfig.js";
import { getPlayers, getDriveUnits } from "./drivePlan.js";
import { planDrive } from "./helpChain.js";
import { chooseDriveTile } from "./driveTile.js";
import { runChargeFoul, runHandCheckFoul } from "../fouls/playFouls.js";
import { getBallLossChance, loseBall } from "./ballLoss.js";

// Rules (rule-inventory): DRV-06.
// Playing a drive (slice 2): the plan's moves are written and applied, then the handler finishes or kicks out. A screen (plays/ballScreen.js) is already set when given.

// The drive event: the moves of the plan, the frames before and after, the time the slowest move takes.
function writeDrive(context, helpers, plan, side) {
  const { log, clock } = helpers;
  const handler = context.offense.byId[context.handlerId];
  const frameBefore = addFrame(log, snapshotFloor(context.floor, log.attackDir));
  const moves = writeChoreography(log, plan.choreography);
  spend(clock, getDriveUnits(plan));
  applyChoreography(context.floor, plan.choreography);
  const helperId = plan.helper !== null && plan.helper.gap <= config.HELP_CONTEST_FEET ? plan.helper.id : null;
  const event = pushEvent(log, "drive", handler.id, { side, stopped: plan.stopped, separationFeet: Math.round(plan.separation * 10) / 10, helperId, chain: plan.links.map(function (link) { return link.id; }) });
  event.frameId = addFrame(log, snapshotFloor(context.floor, log.attackDir));
  event.moves = moves;
  event.fromFrameId = frameBefore;
}

// A drive: the plan and the moves, the fouls and the ball lost on the way. Returns the result when it ended there, else { driveEvent, pickedUp } for the pick at the tile.
export function resolveDrive(context, side, helpers, screen) {
  const { handler, defender } = getPlayers(context);
  const plan = planDrive(context, side, screen, undefined, chooseDriveTile(context, side, screen));
  // The plan made now (with the tile he chooses) can take longer than the option was priced at: if the drive and the shot no longer fit in the shot clock,
  // he does not drive; he has picked up the ball and picks again from his shot and his passes (plays/pickPlay.js).
  if (isShotClockOn(helpers.clock) && getDriveUnits(plan) + timeConfig.SHOT_RESERVE_UNITS > helpers.clock.shotClock) {
    return { pickedUp: true, driveEvent: helpers.log.events[helpers.log.events.length - 1] };
  }
  writeDrive(context, helpers, plan, side);
  // A drive stopped by the man in front of him may be a charge (an offensive foul: a dead-ball turnover).
  const charged = plan.stopped ? runChargeFoul(context, helpers, handler, defender) : null;
  if (charged !== null) {
    return charged;
  }
  const checked = runHandCheckFoul(context, helpers, defender, handler.id);
  if (checked !== null) {
    return checked;
  }
  // The ball lost on the dribble.
  const lost = loseBall(context, helpers, handler, defender, getBallLossChance(handler, defender, config.DRIVE_TURNOVER_BASE, context.ratingContext));
  if (lost !== null) {
    return lost;
  }
  // Beaten or not, he is at the tile with the ball in hand: the play lets him pick again from there (plays/driveAndKick.js).
  return { pickedUp: plan.stopped, driveEvent: helpers.log.events.filter(function (event) { return event.type === "drive"; }).slice(-1)[0] };
}
