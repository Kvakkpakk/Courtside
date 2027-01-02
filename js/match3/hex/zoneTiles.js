import { getCourtHexes, getHexDistance, getHexKey, hexToPoint } from "./hexGrid.js";
import { zoneOf } from "../movers/geometry.js";
import { zones } from "../../../data/match/zones.js";
import { COURT_WIDTH_FEET, COURT_LENGTH_FEET, COURT_KEEP_IN_FEET } from "../../../data/match3/courtGeometryConfig.js";

// The tiles of each zone and the zones a man can reach from each zone: fixed for the court, built once. A man at any tile of a zone reaches a tile of another zone when they are
// within `reachHexes` of each other, so `getZonesInReach(zone, reachHexes)` is the list to look through; the exact distance from where he stands is then a hex distance.
//   getZoneTiles(zone) -> [{ hex, point }]
//   getZonesInReach(zone, reachHexes) -> [zone id]

let tilesOf;
const reachCache = {};

function build() {
  tilesOf = {};
  for (const zone of Object.keys(zones)) {
    tilesOf[zone] = [];
  }
  const half = COURT_WIDTH_FEET / 2 - COURT_KEEP_IN_FEET;
  for (const hex of getCourtHexes({ minX: -half, maxX: half, minY: COURT_KEEP_IN_FEET, maxY: COURT_LENGTH_FEET - COURT_KEEP_IN_FEET })) {
    const point = hexToPoint(hex);
    const zone = zoneOf(point);
    if (tilesOf[zone] !== undefined) {
      tilesOf[zone].push({ hex, point, key: getHexKey(hex) });
    }
  }
}

export function getZoneTiles(zone) {
  if (tilesOf === undefined) {
    build();
  }
  return tilesOf[zone];
}

export function getZonesInReach(zone, reachHexes) {
  const cacheKey = zone + ":" + reachHexes;
  if (reachCache[cacheKey] === undefined) {
    reachCache[cacheKey] = Object.keys(zones).filter(function (other) {
      return other !== zone && getZoneTiles(other).some(function (to) { return getZoneTiles(zone).some(function (from) { return getHexDistance(from.hex, to.hex) <= reachHexes; }); });
    });
  }
  return reachCache[cacheKey];
}
