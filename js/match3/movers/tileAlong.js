import { getHexKey, getHexNeighbours, hexToPoint, pointToHex } from "../hex/hexGrid.js";
import { isInBounds } from "./geometry.js";
import { COURT_KEEP_IN_FEET } from "../../../data/match3/courtGeometryConfig.js";

// Rules (rule-inventory): DEF-05.
// The tile a man ends on when he is pushed `hexes` tiles in a direction ({ x, y }, any length): a tile at a time, to the free neighbour that points most along the direction, inside the
// lines. He stops short when no free neighbour points ahead. `mover` is anything with id, x and y; `others` is as in tileToward.js ({ ignore, bodies }).
export function getTileAlong(context, mover, direction, hexes, others = {}) {
  const ignore = others.ignore || [];
  const taken = new Set(context.floor.movers.filter(function (other) { return other.id !== mover.id && !ignore.includes(other.id); }).concat(others.bodies || []).map(function (other) { return getHexKey(pointToHex(other)); }));
  let tile = pointToHex(mover);
  for (let step = 0; step < hexes; step++) {
    const here = hexToPoint(tile);
    let best = null;
    let bestAlong = 0;
    for (const next of getHexNeighbours(tile)) {
      const point = hexToPoint(next);
      const along = (point.x - here.x) * direction.x + (point.y - here.y) * direction.y;
      if (along > bestAlong && !taken.has(getHexKey(next)) && isInBounds(point, COURT_KEEP_IN_FEET)) {
        best = next;
        bestAlong = along;
      }
    }
    if (best === null) {
      break;
    }
    tile = best;
  }
  return hexToPoint(tile);
}
