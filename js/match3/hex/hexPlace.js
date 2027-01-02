import { pointToHex, hexToPoint, getHexKey, getHexRing } from "./hexGrid.js";

// Puts a figure on the floor at the middle of the hex that holds a point. When another figure stands on that hex he is put on
// the nearest free hex instead (by feet from the point). Used where a position is set outside a plan: the start floor, the tip-off, a man put clear.
//   placeOnHex(floor, mover, point) sets mover.x and mover.y.
const MAX_RING = 6;

export function placeOnHex(floor, mover, point) {
  const taken = new Set(floor.movers.filter(function (other) { return other !== mover; }).map(function (other) { return getHexKey(pointToHex({ x: other.x, y: other.y })); }));
  const home = pointToHex(point);
  let best = null;
  for (let ring = 0; ring <= MAX_RING && best === null; ring++) {
    let most = Infinity;
    for (const hex of getHexRing(home, ring)) {
      const middle = hexToPoint(hex);
      const feet = Math.hypot(middle.x - point.x, middle.y - point.y);
      if (!taken.has(getHexKey(hex)) && feet < most) { most = feet; best = middle; }
    }
  }
  mover.x = best.x;
  mover.y = best.y;
}
