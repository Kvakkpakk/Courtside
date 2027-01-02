import * as config from "../../../data/match3/waitConfig.js";
import { spend } from "../core/clock.js";
import { snapshotFloor } from "../movers/moverModel.js";
import { addFrame, pushEvent } from "../events/eventWriter.js";
import { getPlayers } from "../drive/drivePlan.js";
import { getBeatPotential, runOffBeat } from "./offBeat.js";
import { getHexKey, pointToHex } from "../hex/hexGrid.js";
import { playtypes } from "../../../data/player/playtypes.js";
import { zoneOf } from "../movers/geometry.js";
import { getPlaymakingSession } from "./postSession.js";
import { getBallLossChance, loseBall, followUp } from "./dribbleAction.js";

export const WAIT_ID = "wait";
export const PLAYMAKING_ID = "highPost:playmaking";

// The wait is not a play of the registry: its value is the best option now plus what the off-ball men could add in the beat that follows (getBeatPotential), so it is built from
// the other options' values in pickAndResolve. Returns the option, or null when the clock does not allow it or no man has a move worth waiting for.
export function getWaitOption(context, helpers, best) {
  if (helpers.clock.shotClock < config.WAIT_UNITS) {
    return null;
  }
  const potential = getBeatPotential(context, helpers.clock.shotClock - config.WAIT_UNITS, best);
  if (potential <= 0) {
    return null;
  }
  const { handler, defender } = getPlayers(context);
  const lossChance = getBallLossChance(handler, defender, config.WAIT_TURNOVER_BASE, context.ratingContext);
  const value = best + potential - config.WAIT_COST - lossChance * best;
  return { id: WAIT_ID, playId: WAIT_ID, value, own: value, cost: config.WAIT_UNITS, detail: { potential, lossChance } };
}

// He stands on the ball for the units; the off-ball beat of the next pick lets the men move. The pick after it is written on the event as `then`.
export function resolveWait(context, helpers, option) {
  const { handler, defender } = getPlayers(context);
  const frameBefore = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
  spend(helpers.clock, config.WAIT_UNITS);
  const event = pushEvent(helpers.log, WAIT_ID, handler.id, { units: config.WAIT_UNITS, potential: Math.round(option.detail.potential * 1000) / 1000 });
  event.fromFrameId = frameBefore;
  const lost = loseBall(context, helpers, handler, defender, option.detail.lossChance);
  if (lost !== null) {
    event.result = "lost";
    event.frameId = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
    return lost;
  }
  event.result = "waited";
  event.frameId = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
  return followUp(context, helpers, event);
}

// The high post playmaking: the handler needs the high post card, a zone of the card (the high post and the elbows) and not to have used it since he came to this tile. It costs what a wait
// costs and gives the off-ball men two beats, so it is worth the wait's potential times PLAYMAKING_POTENTIAL_FACTOR. Returns the option, or null.
export function getPlaymakingOption(context, helpers, best) {
  const handler = context.offense.byId[context.handlerId];
  if (handler.loadout === undefined || !handler.loadout.includes("highPost") || !playtypes.highPost.zones.includes(zoneOf(context.floor.byId[handler.id])) || getPlaymakingSession(context) !== null) {
    return null;
  }
  const wait = getWaitOption(context, helpers, best);
  if (wait === null) {
    return null;
  }
  const potential = wait.detail.potential * config.PLAYMAKING_POTENTIAL_FACTOR;
  const value = best + potential - config.WAIT_COST - wait.detail.lossChance * best;
  return { ...wait, id: PLAYMAKING_ID, playId: PLAYMAKING_ID, value, own: value, detail: { potential, lossChance: wait.detail.lossChance } };
}

// He stands on the ball for the wait's units and the men get a beat now and the next pick's beat after it. Once for each stay on the tile.
export function resolvePlaymaking(context, helpers, option) {
  const { handler, defender } = getPlayers(context);
  const frameBefore = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
  spend(helpers.clock, config.WAIT_UNITS);
  const event = pushEvent(helpers.log, WAIT_ID, handler.id, { playmaking: true, units: config.WAIT_UNITS, potential: Math.round(option.detail.potential * 1000) / 1000 });
  event.fromFrameId = frameBefore;
  context.highPost = { id: handler.id, key: getHexKey(pointToHex(context.floor.byId[handler.id])) };
  const lost = loseBall(context, helpers, handler, defender, option.detail.lossChance);
  if (lost !== null) {
    event.result = "lost";
    event.frameId = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
    return lost;
  }
  const beat = runOffBeat(context, helpers);
  event.result = "waited";
  event.frameId = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
  return beat.end !== null ? beat.end : followUp(context, helpers, event);
}
