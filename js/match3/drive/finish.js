import { rollChance } from "../core/rolls.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { isShotClockOn, spend } from "../core/clock.js";
import { getRim, zoneOf } from "../movers/geometry.js";
import { snapshotFloor } from "../movers/moverModel.js";
import { getShotOdds, SHOT_POINTS } from "../plays/shotOdds.js";
import { getBlockers, pickBlocker } from "../plays/block.js";
import { getRating } from "../core/ratings.js";
import { POSTERIZER_MIN_DUNK, POSTERIZER_MAX_DISTANCE_FEET } from "../../../data/match3/posterizerConfig.js";
import { addFrame, pushEvent } from "../events/eventWriter.js";
import { runRebound } from "../rebound/runRebound.js";
import { rollShootingFoul, writeFoul, settleShootingFoul } from "../fouls/shootingFoul.js";
import * as timeConfig from "../../../data/match3/timeConfig.js";
import { FOULED_SHOT_MAKE_FACTOR } from "../../../data/match3/shootingFoulConfig.js";

// The end of a possession that starts with a drive or a screen: the shot, and after a miss the rebound (js/match3/rebound).

// Returns the shot: { made, kind, shooterId, defenderId, foul (the called foul or null), foulId }.
export function takeShot(context, shooterId, kind, open, defenderPlayer, defenders, caught, assistId, helpers, move) {
  const { log, clock } = helpers;
  const shooter = context.offense.byId[shooterId];
  // The shot leaves his hand before the shot clock runs out: with less clock left than a shot takes, it takes what is left (at least one unit).
  spend(clock, isShotClockOn(clock) ? Math.min(timeConfig.SHOT_UNITS, Math.max(timeConfig.SHOT_RESERVE_UNITS, clock.shotClock)) : timeConfig.SHOT_UNITS);
  const chance = getShotOdds(shooter, kind, { defenderDistance: open, defender: defenderPlayer, defenders, caught, move, place: context.floor.byId[shooterId], zone: zoneOf(context.floor.byId[shooterId]), transition: context.transition === true, afterPickAndRoll: context.afterScreenerId === shooterId, lob: context.lobReceiverId === shooterId, passer: assistId === null || assistId === undefined ? null : context.offense.byId[assistId] }, context.ratingContext);
  context.step += 1;
  // A defender in reach may block it (plays/block.js); a blocked shot is a miss and has no foul on the shot.
  const blocking = getBlockers(context, shooterId, kind, open, defenderPlayer, defenders);
  const blocked = blocking.chance > 0 && rollChance(context.seed, context.possession, ROLL_NAMES.SHOT_BLOCK, shooterId, blocking.chance, context.step);
  const blockerId = blocked ? pickBlocker(context, shooterId, blocking.blockers) : null;
  // The foul is rolled first: contact on the shot (a called foul or one the crew missed, not a flop) spoils it, so it goes in less often.
  const foul = blocked ? null : rollShootingFoul(context, shooter, kind, open, defenderPlayer);
  const spoiled = foul !== null && foul.flopped !== true;
  context.step += 1;
  const made = !blocked && rollChance(context.seed, context.possession, ROLL_NAMES.SHOT_MAKE, shooterId, spoiled ? chance * FOULED_SHOT_MAKE_FACTOR : chance, context.step);
  const frameId = addFrame(log, snapshotFloor(context.floor, log.attackDir));
  const calledFoul = foul !== null && foul.missed !== true ? foul : null;
  const event = pushEvent(log, "shot", shooterId, { kind, move, made, points: made ? SHOT_POINTS[kind] : 0, defenderId: defenderPlayer.id, openFeet: Math.round(open * 10) / 10, chance: Math.round(chance * 1000) / 1000, assistId: made ? assistId : null, fouled: calledFoul !== null, blocked, blockerId, dunk: kind === "rim" && getRating(shooter, "dunk", context.ratingContext) >= POSTERIZER_MIN_DUNK, posterizerId: made && kind === "rim" && getRating(shooter, "dunk", context.ratingContext) >= POSTERIZER_MIN_DUNK && open < POSTERIZER_MAX_DISTANCE_FEET ? shooterId : null });
  event.frameId = frameId;
  const shot = { made, kind, shooterId, defenderId: defenderPlayer.id, foul: calledFoul, foulId: null };
  // The ball goes to the rim: a frame with the ball there, so the court shows the shot in the air and the make or the miss.
  context.floor.ball.holder = null;
  // A blocked ball ends where the blocker met it; any other shot goes to the rim.
  context.floor.ball.point = blocked ? { x: context.floor.byId[blockerId].x, y: context.floor.byId[blockerId].y } : { x: getRim().x, y: getRim().y };
  addFrame(log, snapshotFloor(context.floor, log.attackDir));
  if (foul !== null) {
    shot.foulId = writeFoul(context, helpers, shot, foul);
  }
  return shot;
}

// The shot and what follows: a called foul gives the free throws (fouls/shootingFoul.js); a made shot ends the possession; a miss is the rebound.
export function finishShot(context, helpers, shot) {
  if (shot.foul !== null) {
    return settleShootingFoul(context, helpers, shot);
  }
  if (shot.made) {
    return { end: "made", points: SHOT_POINTS[shot.kind] };
  }
  const rebound = runRebound(context, helpers, shot.kind);
  if (rebound.ended !== undefined) {
    return rebound.ended;
  }
  return { end: rebound.offensive ? "offensiveRebound" : "defensiveRebound", points: 0 };
}
