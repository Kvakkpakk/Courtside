import { getShotOdds, getShotKindAt, SHOT_POINTS } from "./shotOdds.js";
import { getDefendersNow } from "../movers/defendersNow.js";
import { getPlayers } from "../drive/drivePlan.js";
import { distanceBetween, zoneOf } from "../movers/geometry.js";
import { getUnderFeet } from "../coverage/coverageChoice.js";

// The screen as the handler's next pick sees it (27 Dec, Ola: a screen is an action that changes the floor, then the handler picks again from every play, no cap on screens in a row).
// `context.liveScreen = { handlerId, key, screen, room }` is set when a screen has been played: the drive on its side is planned with the screen (the on-ball defender's lost feet and the
// roll), and a shot from where he stands has `room` extra feet (what the defender is behind: his gap round the screener, or the feet he gave by going under). It lasts while the same man has
// the ball and ends when he does anything but a shot or a drive (plays/pickPlay.js).

export function getLiveScreen(context) {
  const live = context.liveScreen;
  return live !== undefined && live.handlerId === context.handlerId ? live : undefined;
}

// The extra open feet a shot has from the live screen (0 with none).
export function getScreenRoom(context) {
  const live = getLiveScreen(context);
  return live === undefined ? 0 : live.room;
}

// The room a coverage leaves the handler for a shot: an under gives the defender's feet behind (by his fit), a switch or a slip none, the rest the gap round the screener.
export function getRoomOf(context, screen) {
  if (screen.under === true) {
    return getUnderFeet(context, screen);
  }
  return screen.switched === true || screen.slip === true ? 0 : Math.max(0, screen.gapFeet);
}

// What a shot from where the handler stands is worth after this screen, in points (0 from a zone with no jump shot). Valued before the screen is played, from where he stands.
export function getShootAfterValue(context, screen) {
  const { handler, defender } = getPlayers(context);
  const mover = context.floor.byId[handler.id];
  const kind = getShotKindAt(mover);
  if (kind !== "three" && kind !== "mid") {
    return 0;
  }
  const open = distanceBetween(context.floor.byId[defender.id], mover) + getRoomOf(context, screen);
  return getShotOdds(handler, kind, { defenderDistance: open, defender, defenders: getDefendersNow(context), caught: false, zone: zoneOf(mover) }, context.ratingContext) * SHOT_POINTS[kind];
}
