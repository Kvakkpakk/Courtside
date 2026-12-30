import { getRating } from "../core/ratings.js";
import { spend } from "../core/clock.js";
import { zones } from "../../../../../data/match/zones.js";
import { DRIVE_TARGETS } from "../../../../../data/match/driveConfig.js";
import { ROLL_STEPS } from "../../../../../data/match/pnrMoves.js";
import { playtypes } from "../../../../../data/player/playtypes.js";
import * as pickConfig from "../../../../../data/match/outcomeConfig.js";
import * as config from "../../../data/match3/ballScreenConfig.js";
import * as driveConfig from "../../../data/match3/driveAndKickConfig.js";
import * as timeConfig from "../../../data/match3/timeConfig.js";
import { distanceBetween, isInBounds, keepInBounds, stepToward, zoneOf } from "../movers/geometry.js";
import { GUARD_FEET } from "../../../data/match3/moverConfig.js";
import { planPaths } from "../movers/pathPlanner.js";
import { getReachInSeconds, getSecondsToRun } from "../movers/moverSpeed.js";
import { snapshotFloor } from "../movers/moverModel.js";
import { addFrame, pushEvent } from "../events/eventWriter.js";
import * as courtGeometry from "../../../data/match3/courtGeometryConfig.js";
import { getFarSidePoint, planDrive, resolveDrive, getPlayers, getPlanValue, clearOfOthers, moveLine } from "./driveAndKick.js";

// The ball screen (slice, 26 Dec; decided with Ola). Basketball rules and what is left out: docs/planned/basketball-logic.md sections 2 to 5. A teammate walks to the on-ball defender and sets a screen on the side the handler goes; the handler drives past
// it, the defender runs round the screener and loses the feet the screen costs him (more with a strong screener, less with good screen navigation), and the
// screener rolls to the rim. After that it is the drive of drive-and-kick: the same race, the same finish and kick-out. Left out of the slice: the pop and the
// slip, the pull-up off the screen, the coverage of the screener's man (he stays where he stands: a drop), switches, hedges and the screener's own choice.

function normalize(rating) {
  return Math.min(1, Math.max(0, (rating - 25) / (99 - 25)));
}

// The screener card's stats (data/player/playtypes.js) as 0 to 1.
function getScreenerStrength(player, context) {
  let total = 0;
  let weights = 0;
  for (const [stat, weight] of Object.entries(playtypes.screener.stats)) {
    total += weight * normalize(getRating(player, stat, context));
    weights += weight;
  }
  return total / weights;
}

// The feet the screen costs the on-ball defender.
function getScreenGapFeet(screener, defender, context) {
  const navigation = (getRating(defender, "screenNavigation", context) - config.SCREEN_NAVIGATION_REFERENCE) * config.SCREEN_NAVIGATION_FEET_PER_RATING;
  return Math.max(0, config.SCREEN_BASE_FEET + config.SCREEN_SCREENER_FEET * getScreenerStrength(screener, context) - navigation);
}

// Where the screen would be set and where the screener goes after it, or null when this screener cannot screen for this handler.
function getScreen(context, screenerId) {
  const floor = context.floor;
  const { handler, defender } = getPlayers(context);
  const handlerMover = floor.byId[handler.id];
  const defenderMover = floor.byId[defender.id];
  const screenerMover = floor.byId[screenerId];
  if (distanceBetween(handlerMover, screenerMover) > config.BALL_SCREEN_MAX_SCREENER_DISTANCE_FEET) {
    return null;
  }
  const targets = DRIVE_TARGETS[zoneOf(handlerMover)];
  if (targets === undefined) {
    return null;
  }
  const wanted = screenerMover.x < handlerMover.x ? "left" : "right";
  const key = targets[wanted] !== undefined ? wanted : targets.center !== undefined ? "center" : null;
  if (key === null) {
    return null;
  }
  const targetZone = targets[key];
  const occupied = floor.movers.some(function (mover) {
    return mover.side === "offense" && mover.id !== handler.id && mover.id !== screenerId && zoneOf(mover) === targetZone;
  });
  if (occupied) {
    return null;
  }
  const target = zones[targetZone];
  // The screener stands beside the defender, on the side of the screener's own approach, across the handler's path.
  const length = distanceBetween(handlerMover, target) || 1;
  const ux = (target.x - handlerMover.x) / length;
  const uy = (target.y - handlerMover.y) / length;
  let px = -uy;
  let py = ux;
  if ((wanted === "left") !== (px < 0)) {
    px = -px;
    py = -py;
  }
  const point = clearOfOthers({ x: defenderMover.x + px * config.SCREEN_OFFSET_FEET, y: defenderMover.y + py * config.SCREEN_OFFSET_FEET }, floor, [defender.id, screenerId, handler.id]);
  // A screen near a line (Ola, 26 Dec: it is set, but with less room): the handler has less room on the far side of the screener, so the defender fears the screen less and
  // loses fewer feet. The room is the share of the usual detour that still fits inside the lines; the gap shrinks with it, down to SCREEN_MIN_ROOM_SHARE.
  const awayX = point.x - defenderMover.x;
  const awayY = point.y - defenderMover.y;
  const awayLength = Math.hypot(awayX, awayY) || 1;
  const farSide = { x: point.x + (awayX / awayLength) * driveConfig.DRIVE_DETOUR_FEET, y: point.y + (awayY / awayLength) * driveConfig.DRIVE_DETOUR_FEET };
  if (!isInBounds(point, courtGeometry.COURT_KEEP_IN_FEET)) {
    return null;
  }
  const room = Math.min(1, distanceBetween(point, keepInBounds(farSide, courtGeometry.COURT_KEEP_IN_FEET)) / driveConfig.DRIVE_DETOUR_FEET);
  const roomShare = Math.max(config.SCREEN_MIN_ROOM_SHARE, room);
  // After the screen he rolls one step toward the rim, to the side away from the handler's finish; without a roll he stays at the screen.
  const rollZone = (ROLL_STEPS[zoneOf(screenerMover)] || []).find(function (zone) {
    return !floor.movers.some(function (mover) {
      return mover.side === "offense" && mover.id !== screenerId && zoneOf(mover) === zone;
    });
  });
  let rollSpot = point;
  if (rollZone !== undefined) {
    const shift = rollZone === targetZone ? (screenerMover.x >= target.x ? 3.5 : -3.5) : 0;
    rollSpot = clearOfOthers({ x: zones[rollZone].x + shift, y: zones[rollZone].y }, floor, [screenerId]);
  }
  const screener = context.offense.byId[screenerId];
  const setSeconds = getSecondsToRun(screener, distanceBetween(screenerMover, point), true, context.ratingContext) + config.SCREEN_SET_SECONDS;
  return { key, screenerId, screener: point, point, rollSpot, gapFeet: getScreenGapFeet(screener, defender, context.ratingContext) * roomShare, setSeconds, setUnits: Math.max(timeConfig.MIN_ACTION_UNITS, Math.round(setSeconds)) };
}

function options(context) {
  const list = [];
  const floor = context.floor;
  for (const mover of floor.movers) {
    if (mover.side !== "offense" || mover.id === context.handlerId) {
      continue;
    }
    const screen = getScreen(context, mover.id);
    if (screen === null) {
      continue;
    }
    // The drive is planned with the screener at his roll spot (as when it is played); his own place is put back after.
    const own = { x: mover.x, y: mover.y };
    mover.x = screen.rollSpot.x; mover.y = screen.rollSpot.y;
    const plan = planDrive(context, screen.key, screen);
    const planned = getPlanValue(context, plan);
    // What the drive is worth if he gets past, the part he always sees; the defender stopping it is the situation (core/decide.js).
    const beaten = plan.stopped ? getPlanValue(context, planDrive(context, screen.key, screen, true)).value : planned.value;
    mover.x = own.x; mover.y = own.y;
    const value = planned.value;
    const entry = { id: "screen:" + mover.id + ":" + screen.key, value, own: Math.max(value, beaten), cost: screen.setUnits + Math.max(timeConfig.MIN_ACTION_UNITS, Math.round(Math.max(plan.seconds, getSecondsToRun(context.offense.byId[mover.id], distanceBetween(screen.point, screen.rollSpot), false, context.ratingContext)))), detail: { screenerId: mover.id, side: screen.key, stopped: plan.stopped, gapFeet: Math.round(screen.gapFeet * 10) / 10, separation: plan.separation } };
    // The handler takes the best screener for each side (as the old engine did), so many screeners are not many options in the pick.
    const same = list.findIndex(function (o) { return o.detail.side === screen.key; });
    if (same === -1) {
      list.push(entry);
    } else if (entry.value > list[same].value) {
      list[same] = entry;
    }
  }
  return list;
}

function resolve(context, optionId, helpers) {
  const { log, clock } = helpers;
  const [, screenerText, key] = optionId.split(":");
  const screenerId = Number(screenerText);
  const floor = context.floor;
  const { handler } = getPlayers(context);
  const screen = getScreen(context, screenerId);
  const screenerMover = floor.byId[screenerId];
  const frameBefore = addFrame(log, snapshotFloor(floor, log.attackDir));
  spend(clock, screen.setUnits);
  // He walks to the screen round the bodies in his way; he ends in contact with the on-ball defender.
  const { defender } = getPlayers(context);
  const inTheWay = floor.movers.filter(function (m) { return m.id !== screenerId; }).map(function (m) { return { id: m.id, x: m.x, y: m.y }; });
  const walk = planPaths([{ id: screenerId, from: { x: screenerMover.x, y: screenerMover.y }, to: screen.point, via: null }], inTheWay, [[screenerId, defender.id]])[0];
  const move = moveLine(log, screenerMover, screen.point, screen.setSeconds, "screen", walk.via);
  screenerMover.x = screen.point.x; screenerMover.y = screen.point.y;
  const event = pushEvent(log, "screen", screenerId, { handlerId: handler.id, side: key, gapFeet: Math.round(screen.gapFeet * 10) / 10, contactWithId: defender.id });
  // His defender goes with him (Ola, 26 Dec: he stood still while the screener went to set the screen): he steps toward the spot between the screener and the rim, as far as his
  // own speed takes him in the time the screen takes to set.
  const moves = [move];
  const sDefenderId = context.matchup[screenerId];
  const sDefenderMover = floor.byId[sDefenderId];
  const sWanted = stepToward(screen.point, zones.rim, GUARD_FEET);
  const sReach = getReachInSeconds(context.defense.byId[sDefenderId], Math.max(0, screen.setSeconds - driveConfig.HELP_REACTION_SECONDS), false, context.ratingContext);
  const sEnd = clearOfOthers(stepToward(sDefenderMover, sWanted, sReach), floor, [sDefenderId, screenerId], [screen.point]);
  const sFrom = { x: sDefenderMover.x, y: sDefenderMover.y };
  const sWalk = planPaths([{ id: sDefenderId, from: sFrom, to: sEnd, via: null }], inTheWay.filter(function (m) { return m.id !== sDefenderId; }).concat([{ id: screenerId, x: screen.point.x, y: screen.point.y }]), [])[0];
  moves.push(moveLine(log, sDefenderMover, sEnd, Math.max(screen.setSeconds, getSecondsToRun(context.defense.byId[sDefenderId], distanceBetween(sFrom, sEnd), false, context.ratingContext)), "rotate", sWalk.via));
  sDefenderMover.x = sEnd.x; sDefenderMover.y = sEnd.y;
  event.moves = moves;
  event.fromFrameId = frameBefore;
  event.frameId = addFrame(log, snapshotFloor(floor, log.attackDir));
  return resolveDrive(context, key, helpers, screen);
}

export const ballScreen = {
  id: "ballScreen",
  requires: function (context) {
    return DRIVE_TARGETS[zoneOf(context.floor.byId[context.handlerId])] !== undefined && context.floor.movers.some(function (mover) {
      return mover.side === "offense" && mover.id !== context.handlerId;
    });
  },
  options,
  resolve,
  moves: function (result) {
    return result.moves || [];
  },
  events: ["screen", "drive", "pass", "turnover", "shot", "rebound"],
};
