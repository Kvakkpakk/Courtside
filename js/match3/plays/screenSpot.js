import { getHexDistance, getHexKey, getHexLine, getHexNeighbour, hexToPoint, pointToHex } from "../hex/hexGrid.js";
import { COURT_KEEP_IN_FEET } from "../../../data/match3/courtGeometryConfig.js";
import { distanceBetween, getRim, isInBounds } from "../movers/geometry.js";

// Rules (rule-inventory): POS-27.
// The one place a screen is set, for the off-ball screen (plays/offBeat.js) and the ball screen (plays/ballScreen.js).
// Where a teammate stands to screen for a man: the free tile on the line his defender has to run (from where he is to his stance against the place `wanted`; the two ends left out) that is nearest to the
// screener, within `walkHexes` hexes of him. null when there is none. The screener's own tile counts as free (he may already stand on the line).
export function getSetPlace(context, screenerMover, defenderMover, wanted, walkHexes) {
  const taken = new Set(context.floor.movers.filter(function (m) { return m.id !== screenerMover.id; }).map(function (m) { return getHexKey(pointToHex(m)); }));
  const screenerHex = pointToHex(screenerMover);
  let best = null;
  let nearest = Infinity;
  for (const hex of getHexLine(pointToHex(defenderMover), pointToHex(wanted)).slice(1, -1)) {
    const distance = getHexDistance(screenerHex, hex);
    const point = hexToPoint(hex);
    if (distance <= walkHexes && distance < nearest && !taken.has(getHexKey(hex)) && isInBounds(point, COURT_KEEP_IN_FEET)) {
      nearest = distance;
      best = point;
    }
  }
  return best;
}

// The tile beside the screener where the cutter's defender runs first: the free neighbour of the screener's tile nearest the ball (over the top) or nearest the basket (under), null when none.
export function getSideTile(context, screenerTile, side) {
  const occupied = new Set(context.floor.movers.map(function (m) { return getHexKey(pointToHex(m)); }));
  const target = side === "over" ? context.floor.byId[context.handlerId] : getRim();
  let best = null;
  for (let direction = 0; direction < 6; direction++) {
    const point = hexToPoint(getHexNeighbour(pointToHex(screenerTile), direction));
    if (!occupied.has(getHexKey(pointToHex(point))) && isInBounds(point, COURT_KEEP_IN_FEET) && (best === null || distanceBetween(point, target) < distanceBetween(best, target))) {
      best = point;
    }
  }
  return best;
}

// The tile beside the screener where the handler runs round him: the free neighbour of the screener's tile farthest from the handler's defender, null when none.
export function getFarSideTile(context, screenerTile, defenderMover) {
  const occupied = new Set(context.floor.movers.map(function (m) { return getHexKey(pointToHex(m)); }));
  let best = null;
  for (let direction = 0; direction < 6; direction++) {
    const point = hexToPoint(getHexNeighbour(pointToHex(screenerTile), direction));
    if (!occupied.has(getHexKey(pointToHex(point))) && isInBounds(point, COURT_KEEP_IN_FEET) && (best === null || distanceBetween(point, defenderMover) > distanceBetween(best, defenderMover))) {
      best = point;
    }
  }
  return best;
}

