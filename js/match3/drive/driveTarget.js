import { zones } from "../../../data/match/zones.js";
import { getZoneTiles } from "../hex/zoneTiles.js";
import { getHexDistance, getHexKey, pointToHex } from "../hex/hexGrid.js";
import { getShotKindAt, getShotKindOfZone } from "../plays/shotOdds.js";

// Rules (rule-inventory): DRV-01.
// Where a drive ends: a tile of the target zone, the tile of the zone's own kind of shot (the rim's tiles for a layup, an elbow's for a mid-range shot) nearest the zone's centre that nobody
// stands on (the handler's own tile is free: he leaves it). The zone's centre when every such tile is taken. Shared by the drive plan and the ball screen.
const nearest = {};

function getTilesNearestCentre(zoneId) {
  if (nearest[zoneId] === undefined) {
    const kind = getShotKindOfZone(zoneId);
    const centre = zones[zoneId];
    nearest[zoneId] = getZoneTiles(zoneId).filter(function (tile) { return getShotKindAt(tile.point) === kind; }).sort(function (a, b) {
      return Math.hypot(a.point.x - centre.x, a.point.y - centre.y) - Math.hypot(b.point.x - centre.x, b.point.y - centre.y);
    });
  }
  return nearest[zoneId];
}

function getTaken(context) {
  return new Set(context.floor.movers.filter(function (mover) { return mover.id !== context.handlerId; }).map(function (mover) { return getHexKey(pointToHex(mover)); }));
}

export function getDriveTarget(context, zoneId) {
  const free = getTilesNearestCentre(zoneId).find(function (tile) { return !getTaken(context).has(tile.key); });
  return free === undefined ? zones[zoneId] : free.point;
}

// The tiles the handler can choose between when the drive is played: the free tiles of the zone's kind within `hexes` of the one nearest the centre (that one first).
export function getDriveTargetChoices(context, zoneId, hexes) {
  const taken = getTaken(context);
  const free = getTilesNearestCentre(zoneId).filter(function (tile) { return !taken.has(tile.key); });
  if (free.length === 0) {
    return [zones[zoneId]];
  }
  return free.filter(function (tile) { return getHexDistance(free[0].hex, tile.hex) <= hexes; }).map(function (tile) { return tile.point; });
}
