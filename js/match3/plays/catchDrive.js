import { DRIVE_TARGETS } from "../../../data/match/driveConfig.js";
import * as passConfig from "../../../data/match3/passConfig.js";
import { distanceBetween, zoneOf } from "../movers/geometry.js";
import { getSideFeet } from "../movers/contestFeet.js";
import { getGeometry } from "../drive/drivePlan.js";
import { isPostMoveZone } from "./postSession.js";
import { getShotKindAt } from "./shotOdds.js";
import { getShotValue } from "./shotWorth.js";

// Rules (rule-inventory): POS-28.
// What a drive off the catch is worth to the receiver, in points: the drive's own race (drive/drivePlan.js getGeometry) run as if he had the ball and his man were where his closeout
// leaves him. For each drive his zone offers that no teammate stands in the target of, the race says whether the defender cuts it off (then it is worth nothing here: he would pick up
// the ball and pick again) or, when he is beaten, how far the defender trails at the finish; the shot there is priced against that man, the crowd included. The best drive counts,
// times CATCH_DRIVE_SHARE (the help and the ball lost on the way, which this leaves out). The floor is changed for the race and put back.
export function getCatchDriveValue(context, receiver, closeout, defendersNow) {
  const mover = context.floor.byId[receiver.id];
  const targets = DRIVE_TARGETS[zoneOf(mover)];
  // A drop step or a spin is a post move: a receiver on a block has none off the catch (the post-up opens them, plays/postSession.js).
  if (targets === undefined || isPostMoveZone(mover)) {
    return 0;
  }
  const defenderId = context.matchup[receiver.id];
  const defenderMover = context.floor.byId[defenderId];
  const defender = context.defense.byId[defenderId];
  const was = { x: defenderMover.x, y: defenderMover.y };
  const handlerWas = context.handlerId;
  defenderMover.x = closeout.x;
  defenderMover.y = closeout.y;
  context.handlerId = receiver.id;
  try {
    let best = 0;
    for (const side of Object.keys(targets)) {
      const taken = context.floor.movers.some(function (other) { return other.side === "offense" && other.id !== receiver.id && zoneOf(other) === targets[side]; });
      const geometry = taken ? null : getGeometry(context, side, undefined);
      if (geometry === null || geometry.stopped) {
        continue;
      }
      const separation = distanceBetween(geometry.defenderWish, geometry.target) + getSideFeet(geometry.defenderWish, geometry.target);
      const kind = getShotKindAt(geometry.target);
      best = Math.max(best, getShotValue(receiver, kind, { defenderDistance: separation, defender, defenders: defendersNow, caught: false, place: geometry.target }, context));
    }
    return passConfig.CATCH_DRIVE_SHARE * best;
  } finally {
    defenderMover.x = was.x;
    defenderMover.y = was.y;
    context.handlerId = handlerWas;
  }
}
