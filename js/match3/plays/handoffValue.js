import { OFF_BALL_NEIGHBOURS } from "../../../data/match/offBallConfig.js";
import * as config from "../../../data/match3/handoffConfig.js";
import { zoneOf, distanceBetween, isInBounds } from "../movers/geometry.js";
import { getHexKey, pointToHex, getHexDistance, getHexNeighbour, hexToPoint } from "../hex/hexGrid.js";
import { COURT_KEEP_IN_FEET } from "../../../data/match3/courtGeometryConfig.js";
import { getScreen, getScreenOption } from "./ballScreen.js";
import { getBallLossChance } from "./dribbleAction.js";
import { getSecondsToRun } from "../movers/moverSpeed.js";
import { toUnits } from "../core/clock.js";
import { getRunStart } from "../movers/moverModel.js";
import * as timeConfig from "../../../data/match3/timeConfig.js";
import { getCandidatePlaces, getStepPlan } from "./offBallMove.js";

// What a handoff is and what it is worth (plays/handoff.js plays it). A handoff is an off-ball screen with the ball: the teammate runs to a new place, as the off-ball man does, off the screen the
// handler sets by walking with the ball to the tile beside the place on the defender's side; at the screen the ball is handed over and the ball screen is played (plays/ballScreen.js).

// Whether the man `receiverId`, who stands in zone `fromZone`, may run to the place `at` for a handoff: both zones next to the handler's, and `at` at the handler's level or further out.
export function isHandoffSpot(context, receiverId, at, fromZone) {
  if (fromZone === undefined || receiverId === context.handlerId) {
    return false;
  }
  const handlerZone = zoneOf(context.floor.byId[context.handlerId]);
  const toZone = zoneOf(at);
  const next = OFF_BALL_NEIGHBOURS[handlerZone];
  return toZone !== fromZone && next.includes(toZone) && next.includes(fromZone) && config.ZONE_LEVEL[toZone] >= config.ZONE_LEVEL[handlerZone];
}

function getMemo(context) {
  if (context.handoffMemo === undefined || context.handoffMemo.step !== context.step) {
    context.handoffMemo = { step: context.step, values: new Map(), best: new Map() };
  }
  return context.handoffMemo;
}

// The best handoff to the man `receiverId`: the place (of those he could run to, the beat's candidates) where the handoff is worth most. Null when there is none.
export function getBestHandoff(context, receiverId) {
  const key = context.handlerId + ":" + receiverId;
  if (!getMemo(context).best.has(key)) {
    const fromZone = zoneOf(context.floor.byId[receiverId]);
    let best = null;
    for (const place of getCandidatePlaces(context, receiverId)) {
      const handoff = isHandoffSpot(context, receiverId, place, fromZone) ? getHandoff(context, receiverId, place) : null;
      if (handoff !== null && (best === null || handoff.value > best.value)) {
        best = handoff;
      }
    }
    getMemo(context).best.set(key, best);
  }
  return getMemo(context).best.get(key);
}

// Where the giver stands for the handoff at the place `at`: the free tile next to it that is nearest where the receiver's defender ends (`defenderEnd`), so the giver's body is between them; ties go
// to the tile nearest the giver. Only a tile within HANDOFF_WALK_HEXES of the giver, not the one the defender ends on. null when there is none.
function getMeetTile(context, giverMover, at, defenderEnd) {
  const taken = new Set(context.floor.movers.filter(function (m) { return m.id !== giverMover.id; }).map(function (m) { return getHexKey(pointToHex(m)); }));
  taken.add(getHexKey(pointToHex(defenderEnd)));
  let best = null;
  for (let direction = 0; direction < 6; direction++) {
    const point = hexToPoint(getHexNeighbour(pointToHex(at), direction));
    if (taken.has(getHexKey(pointToHex(point))) || !isInBounds(point, COURT_KEEP_IN_FEET) || getHexDistance(pointToHex(giverMover), pointToHex(point)) > config.HANDOFF_WALK_HEXES) {
      continue;
    }
    const score = [distanceBetween(point, defenderEnd), distanceBetween(point, giverMover)];
    if (best === null || score[0] < best.score[0] - 1e-9 || (Math.abs(score[0] - best.score[0]) <= 1e-9 && score[1] < best.score[1])) {
      best = { point, score };
    }
  }
  return best === null ? null : best.point;
}

// The tile where the receiver's defender ends when the receiver runs to `at` after `delay` seconds (getStepPlan: as far as he gets), snapped to a hex middle; his own tile when that one is taken.
function getDefenderEnd(context, receiverId, at, delay) {
  const defenderMover = context.floor.byId[context.matchup[receiverId]];
  const tile = pointToHex(getStepPlan(context, receiverId, at, 0, delay).end);
  const taken = context.floor.movers.some(function (m) { return m.id !== defenderMover.id && getHexKey(pointToHex(m)) === getHexKey(tile); });
  return taken ? { x: defenderMover.x, y: defenderMover.y } : hexToPoint(tile);
}

// The handoff to the man `receiverId` at the place `at`. The giver walks with the ball (the carry's speed) to the free tile next to the place on his defender's side (getMeetTile), the receiver waits for the screen and runs to the place, his defender following (plays/offBallMove.js); together that takes whole units, and it is the handoff's cost
// with the ball screen's. Then it is a ball screen with the ball handed over first: the man who gets the ball is the handler and the man who handed it over is the screener. Its worth is what that
// ball screen is worth to the new handler, less the chance of losing the ball in the exchange. For the valuation the receiver is put at `at`, his defender where the run leaves him, the giver at his
// tile, and all put back. Null when there is no tile on the line, or the screen cannot be set (the place has no drive, a teammate stands in its target).
export function getHandoff(context, receiverId, at) {
  // The same handoff is asked for again and again within one decision (the handler's options, the wait): it is worked out once for each decision step.
  const key = context.handlerId + ":" + receiverId + ":" + getHexKey(pointToHex(at));
  if (!getMemo(context).values.has(key)) {
    getMemo(context).values.set(key, makeHandoff(context, receiverId, at));
  }
  return getMemo(context).values.get(key);
}

function makeHandoff(context, receiverId, at) {
  const giverId = context.handlerId;
  const floor = context.floor;
  const receiverMover = floor.byId[receiverId];
  const giverMover = floor.byId[giverId];
  const defenderMover = floor.byId[context.matchup[receiverId]];
  const rc = context.ratingContext;
  const meet = getMeetTile(context, giverMover, at, getDefenderEnd(context, receiverId, at, 0));
  if (meet === null) {
    return null;
  }
  const walkFeet = distanceBetween(giverMover, meet);
  const walkSeconds = walkFeet === 0 ? 0 : getSecondsToRun(context.offense.byId[giverId], walkFeet, true, rc, getRunStart(giverMover, meet), true);
  const runAfterWalk = getStepPlan(context, receiverId, at, 0, walkSeconds);
  const defenderEnd = getDefenderEnd(context, receiverId, at, walkSeconds);
  const units = Math.max(timeConfig.MIN_ACTION_UNITS, toUnits(walkSeconds + runAfterWalk.seconds));
  // Two exposures, each at the same base: the giver's handle against his own defender's hands, and the receiver's handle against his defender's hands as he takes the ball on the run.
  const giverLoss = getBallLossChance(context.offense.byId[giverId], context.defense.byId[context.matchup[giverId]], config.HANDOFF_TURNOVER_BASE, rc);
  const receiverLoss = getBallLossChance(context.offense.byId[receiverId], context.defense.byId[context.matchup[receiverId]], config.HANDOFF_TURNOVER_BASE, rc);
  const keep = (1 - giverLoss) * (1 - receiverLoss);
  const was = [receiverMover, giverMover, defenderMover].map(function (m) { return { x: m.x, y: m.y }; });
  let option = null;
  context.handlerId = receiverId;
  [receiverMover.x, receiverMover.y] = [at.x, at.y];
  [giverMover.x, giverMover.y] = [meet.x, meet.y];
  [defenderMover.x, defenderMover.y] = [defenderEnd.x, defenderEnd.y];
  try {
    const screen = getScreen(context, giverId);
    option = screen === null ? null : getScreenOption(context, floor.byId[giverId], screen);
  } finally {
    context.handlerId = giverId;
    [receiverMover, giverMover, defenderMover].forEach(function (m, i) { [m.x, m.y] = [was[i].x, was[i].y]; });
  }
  return option === null ? null : { receiverId, place: at, side: option.detail.side, giverLoss, receiverLoss, value: keep * option.value, own: keep * option.own, cost: option.cost + units, meet, walkSeconds, run: runAfterWalk, units };
}
