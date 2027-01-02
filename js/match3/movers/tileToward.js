import { getHexKey, getHexLine, hexToPoint, pointToHex } from "../hex/hexGrid.js";
import { HEX_WIDTH_FEET } from "../../../data/match3/hexConfig.js";
import { distanceBetween } from "./geometry.js";

// Rules (rule-inventory): DEF-05.
// The tile a man wants to stand on when he is sent toward a place (a defender toward his guard spot, a helper toward the finish): as far along the straight line of tiles from his tile toward
// `toPoint` as `reachFeet` takes him (one tile for every HEX_WIDTH_FEET), no nearer than `feet` to each of `apart` ({ point, feet }), and not on a tile another man stands on. He steps back along the
// line until all of that holds; with nothing free he stays on his own tile. The planner (hex/hexPaths.js) finds the way there round the men in it. `mover` is anything with id, x and y
// (a man as he will stand after a plan, not as he stands now); `others` ({ ignore: ids whose bodies on the floor are out of date, bodies: [{ x, y }] the bodies in their place}) is for a value worked
// out on a floor that is about to change (a drive's end).
export function getTileToward(context, mover, toPoint, reachFeet, apart = [], others = {}) {
  const line = getHexLine(pointToHex(mover), pointToHex(toPoint));
  const ignore = others.ignore || [];
  const taken = new Set(context.floor.movers.filter(function (other) { return other.id !== mover.id && !ignore.includes(other.id); }).concat(others.bodies || []).map(function (other) { return getHexKey(pointToHex(other)); }));
  for (let i = Math.min(line.length - 1, Math.floor(reachFeet / HEX_WIDTH_FEET)); i > 0; i--) {
    const point = hexToPoint(line[i]);
    if (!taken.has(getHexKey(line[i])) && apart.every(function (other) { return distanceBetween(point, other.point) >= other.feet; })) {
      return point;
    }
  }
  return hexToPoint(line[0]);
}
