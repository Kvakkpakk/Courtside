import { getHexKey, getHexRing, hexToPoint, pointToHex, getHexDistance } from "../hex/hexGrid.js";
import { distanceBetween, isInBounds } from "../movers/geometry.js";
import { getReachInSeconds } from "../movers/moverSpeed.js";
import { getFollowIntention } from "../drive/drivePlan.js";
import { COURT_KEEP_IN_FEET } from "../../../data/match3/courtGeometryConfig.js";
import { CLEAR_OUT_HEXES } from "../../../data/match3/isolationConfig.js";

// Rules (rule-inventory): POS-26.
// The clear-out of an isolation: every teammate of the handler who stands within CLEAR_OUT_HEXES tiles of him steps to the nearest free tile at that distance or more, as far as he can run in
// `seconds`, and his own defender goes with him (the follow of a man who relocates). The handler's own defender and everyone already outside stay put.

// The free tile nearest the man on the first ring at or beyond the clear-out distance that holds one he can reach, or null (he stays).
function getClearTile(man, handlerTile, reachFeet, taken) {
  for (let distance = CLEAR_OUT_HEXES; distance <= CLEAR_OUT_HEXES + 2; distance++) {
    let best = null;
    for (const hex of getHexRing(handlerTile, distance)) {
      const point = hexToPoint(hex);
      const feet = distanceBetween(man, point);
      if (!taken.has(getHexKey(hex)) && isInBounds(point, COURT_KEEP_IN_FEET) && feet <= reachFeet && (best === null || feet < best.feet)) {
        best = { point, key: getHexKey(hex), feet };
      }
    }
    if (best !== null) {
      return best;
    }
  }
  return null;
}

// The intentions of the clear-out: for each teammate inside the distance, his step out and then his defender's follow. Men nearest the handler go first.
export function getClearOutIntentions(context, handlerId, seconds) {
  const handlerTile = pointToHex(context.floor.byId[handlerId]);
  const taken = new Set(context.floor.movers.map(function (mover) { return getHexKey(pointToHex(mover)); }));
  const inside = context.floor.movers.filter(function (mover) {
    return mover.side === "offense" && mover.id !== handlerId && getHexDistance(handlerTile, pointToHex(mover)) < CLEAR_OUT_HEXES;
  }).sort(function (a, b) { return getHexDistance(handlerTile, pointToHex(a)) - getHexDistance(handlerTile, pointToHex(b)); });
  const intentions = [];
  for (const man of inside) {
    const reachFeet = getReachInSeconds(context.offense.byId[man.id], seconds, false, context.ratingContext);
    const tile = getClearTile(man, handlerTile, reachFeet, taken);
    if (tile !== null) {
      taken.add(tile.key);
      intentions.push({ id: man.id, kind: "relocate", to: tile.point, minSeconds: seconds });
      intentions.push(getFollowIntention(context, man.id, tile.point, seconds, 0));
    }
  }
  return intentions;
}
