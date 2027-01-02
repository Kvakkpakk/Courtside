import { getHexDistance } from "../hex/hexGrid.js";
import { getZoneTiles } from "../hex/zoneTiles.js";
import { getShotKindAt } from "./shotOdds.js";
import { zones } from "../../../data/match/zones.js";

// The tiles a man can step to, for the off-ball move (plays/offBeat.js) and the screener's step after a screen (plays/ballScreen.js).

// The free tiles of a zone within `reachHexes` of the man's tile `home`: the zone's fixed tiles (hex/zoneTiles.js) that nobody stands on (`occupied`: the set of tile keys).
export function getFreePlacesIn(zone, occupied, home, reachHexes) {
  return getZoneTiles(zone).filter(function (tile) { return !occupied.has(tile.key) && getHexDistance(home, tile.hex) <= reachHexes; }).map(function (tile) { return tile.point; });
}

// The free tile nearest the centre of the zone for each kind of shot the zone holds (a zone is a cell: the corner's cell holds a three and a two): where that kind of the zone is scored.
export function getFreePlacesByKind(zone, occupied, home, reachHexes) {
  const feet = function (place) { return Math.hypot(place.x - zones[zone].x, place.y - zones[zone].y); };
  const best = {};
  for (const place of getFreePlacesIn(zone, occupied, home, reachHexes)) {
    const kind = getShotKindAt(place);
    if (best[kind] === undefined || feet(place) < feet(best[kind])) {
      best[kind] = place;
    }
  }
  return Object.values(best);
}
