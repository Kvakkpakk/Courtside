import { getShotKindAt } from "./shotOdds.js";
import { getShotValue } from "./shotWorth.js";
import { getContestFeet } from "../movers/contestFeet.js";
import { getDefendersNow } from "../movers/defendersNow.js";
import { getPlayers } from "../drive/drivePlan.js";
import { zoneOf } from "../movers/geometry.js";

// The screen as the handler's next pick sees it.
// `context.liveScreen = { handlerId, key, screen }` is set when a screen has been played: the drive on its side is planned with the screen (the on-ball defender's lost feet and the
// roll). A shot from where he stands is judged from where the defender really is. It lasts while the same man has
// the ball and ends when he does anything but a shot or a drive (plays/pickPlay.js).

export function getLiveScreen(context) {
  const live = context.liveScreen;
  return live !== undefined && live.handlerId === context.handlerId ? live : undefined;
}

// What a shot from where the handler stands is worth after a screen, in points (0 from a zone with no jump shot): valued from where he and his defender stand now.
export function getShootAfterValue(context) {
  const { handler, defender } = getPlayers(context);
  const mover = context.floor.byId[handler.id];
  const kind = getShotKindAt(mover);
  if (kind !== "three" && kind !== "mid") {
    return 0;
  }
  const open = getContestFeet(context.floor.byId[defender.id], mover);
  return getShotValue(handler, kind, { defenderDistance: open, defender, defenders: getDefendersNow(context), caught: false, place: mover, zone: zoneOf(mover) }, context);
}
