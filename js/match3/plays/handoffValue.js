import { OFF_BALL_NEIGHBOURS } from "../../../data/match/offBallConfig.js";
import { PASS_VALUE_FACTOR } from "../../../data/match/outcomeConfig.js";
import { SHOOT_OWN_OPEN_FEET } from "../../../data/match3/driveAndKickConfig.js";
import { COURT_KEEP_IN_FEET } from "../../../data/match3/courtGeometryConfig.js";
import * as config from "../../../data/match3/handoffConfig.js";
import { distanceBetween, keepInBounds, stepToward, zoneOf } from "../movers/geometry.js";
import { getSecondsToRun } from "../movers/moverSpeed.js";
import { clearOfOthers } from "../movers/choreography.js";
import { getFollowIntention } from "../drive/drivePlan.js";
import { getShotOdds, getShotKindAt, SHOT_POINTS } from "./shotOdds.js";
import { getScreenGapFeet } from "./ballScreen.js";
import { getBallLossChance } from "./dribbleAction.js";

// What a handoff is and what it is worth (shared by the handoff play and the off-ball beat, which values the step into a handoff spot).

// Whether the man `receiverId` standing at `at`, who came from zone `fromZone`, is in a handoff spot of the handler: both zones next to the handler's, and his at the handler's
// level or further out (Ola, 27 Dec).
export function isHandoffSpot(context, receiverId, at, fromZone) {
  if (fromZone === undefined || receiverId === context.handlerId) {
    return false;
  }
  const handlerZone = zoneOf(context.floor.byId[context.handlerId]);
  const toZone = zoneOf(at);
  const next = OFF_BALL_NEIGHBOURS[handlerZone];
  return toZone !== fromZone && next.includes(toZone) && next.includes(fromZone) && config.ZONE_LEVEL[toZone] >= config.ZONE_LEVEL[handlerZone];
}

// The handoff to a man at `at`: where he runs to with the ball, where his defender ends (held back by the handler's screen), the chance the exchange loses the ball, and what it
// is worth (his shot after it, caught, as the pass play values a pass: the best of what the handler sees and what the shot is worth with nobody near him).
export function getHandoff(context, receiverId, at, defendersNow) {
  const rc = context.ratingContext;
  const handlerId = context.handlerId;
  const handlerMover = context.floor.byId[handlerId];
  const receiver = context.offense.byId[receiverId];
  const defenderId = context.matchup[receiverId];
  const defender = context.defense.byId[defenderId];
  const defenderMover = context.floor.byId[defenderId];
  const dx = at.x - handlerMover.x;
  const dy = at.y - handlerMover.y;
  const length = Math.hypot(dx, dy) || 1;
  const place = clearOfOthers(keepInBounds({ x: at.x + (dx / length) * config.HANDOFF_RUN_FEET, y: at.y + (dy / length) * config.HANDOFF_RUN_FEET }, COURT_KEEP_IN_FEET), context.floor, [receiverId]);
  const seconds = getSecondsToRun(receiver, distanceBetween(at, place), true, rc);
  const follow = getFollowIntention(context, receiverId, place, seconds);
  const gap = getScreenGapFeet(context.offense.byId[handlerId], defender, rc);
  const heldEnd = stepToward(follow.to, defenderMover, gap);
  const kind = getShotKindAt(place);
  const open = distanceBetween(heldEnd, place);
  const chance = getShotOdds(receiver, kind, { defenderDistance: open, defender, defenders: defendersNow, caught: true }, rc);
  const ownChance = getShotOdds(receiver, kind, { defenderDistance: SHOOT_OWN_OPEN_FEET, defender, defenders: [], caught: true }, rc);
  const handlerDefender = context.defense.byId[context.matchup[handlerId]];
  const keep = 1 - getBallLossChance(context.offense.byId[handlerId], handlerDefender, config.HANDOFF_TURNOVER_BASE, rc);
  const factor = keep * PASS_VALUE_FACTOR * SHOT_POINTS[kind];
  return { receiverId, defenderId, place, seconds, follow, heldEnd, gap, open, kind, chance, lossChance: 1 - keep, value: factor * chance, own: factor * Math.max(chance, ownChance) };
}
