import { getPlay } from "./playRegistry.js";
import { zoneOf } from "../movers/geometry.js";
import { getShotKindAt } from "./shotOdds.js";
import { getHexKey, getHexNeighbours, hexToPoint, pointToHex } from "../hex/hexGrid.js";
import { getZoneTiles } from "../hex/zoneTiles.js";
import { zones } from "../../../data/match/zones.js";
import { TABLE_PLAYS } from "../../../data/match3/zoneValueConfig.js";

// Rules (rule-inventory): POS-28.
// What a man is worth from a zone by the plays his card opens there (the iso, the low post, the high post, the step-back): the table. Keyed by man, zone and shot kind (a corner, a wing and the
// top hold both a 2p and a 3p tile), worked out once per possession by running the real options (the play's own `requires` and `options`) with the man standing on the zone's tile nearest its
// reference point and his own defender on the tile next to him on the basket side. The live catch shot and catch drive are not in it (they depend on the closeout and are read live).
//   getZoneCardValue(context, receiverId, place) -> { value, own, cost, playId } for the best card play from `place`'s zone, or null when his card opens nothing there

const BASKET = zones.rim;

// The tiles men other than `ids` stand on.
function getTakenKeys(context, ids) {
  return new Set(context.floor.movers.filter(function (mover) { return !ids.includes(mover.id); }).map(function (mover) { return getHexKey(pointToHex(mover)); }));
}

// The free tile of `zone` of this shot kind that lies nearest the zone's reference point, as a point (null when none is free): the valuation plans moves on the floor as it puts the man
// there, so he never stands on another man.
function getZoneTile(zone, kind, taken) {
  let best = null;
  let bestGap = Infinity;
  for (const tile of getZoneTiles(zone)) {
    if (getShotKindAt(tile.point) === kind && !taken.has(tile.key)) {
      const gap = Math.hypot(tile.point.x - zones[zone].x, tile.point.y - zones[zone].y);
      if (gap < bestGap) {
        best = tile.point;
        bestGap = gap;
      }
    }
  }
  return best;
}

// The free neighbour of the man's tile nearest the basket (null when none is free).
function getGuardPoint(point, taken) {
  let best = null;
  let bestGap = Infinity;
  for (const hex of getHexNeighbours(pointToHex(point))) {
    const neighbour = hexToPoint(hex);
    const gap = Math.hypot(neighbour.x - BASKET.x, neighbour.y - BASKET.y);
    if (!taken.has(getHexKey(hex)) && gap < bestGap) {
      best = neighbour;
      bestGap = gap;
    }
  }
  return best;
}

// The card plays' best option with the man as the handler on `point`. The handler, the man, his defender and the catch flag are moved for the valuation only and put back; nothing is rolled.
function makeCardValue(context, receiverId, point, guard) {
  const handlerId = context.handlerId;
  const caught = context.caught;
  const receiverMover = context.floor.byId[receiverId];
  const defenderMover = context.floor.byId[context.matchup[receiverId]];
  const receiverWas = { x: receiverMover.x, y: receiverMover.y };
  const defenderWas = { x: defenderMover.x, y: defenderMover.y };
  let best = null;
  context.handlerId = receiverId;
  context.caught = true;
  receiverMover.x = point.x;
  receiverMover.y = point.y;
  defenderMover.x = guard.x;
  defenderMover.y = guard.y;
  try {
    for (const playId of TABLE_PLAYS) {
      const play = getPlay(playId);
      for (const option of play.requires(context) ? play.options(context) : []) {
        if (best === null || option.value > best.value) {
          best = { value: option.value, own: option.own, cost: option.cost, playId };
        }
      }
    }
  } finally {
    context.handlerId = handlerId;
    context.caught = caught;
    receiverMover.x = receiverWas.x;
    receiverMover.y = receiverWas.y;
    defenderMover.x = defenderWas.x;
    defenderMover.y = defenderWas.y;
  }
  return best;
}

export function getZoneCardValue(context, receiverId, place) {
  const zone = zoneOf(place);
  const kind = getShotKindAt(place);
  if (context.zoneValueMemo === undefined || context.zoneValueMemo.possession !== context.possession) {
    context.zoneValueMemo = { possession: context.possession, values: new Map() };
  }
  const key = receiverId + ":" + zone + ":" + kind;
  if (!context.zoneValueMemo.values.has(key)) {
    // Set before it is worked out: a card play's own valuation that asks for the same entry gets nothing back instead of looping.
    context.zoneValueMemo.values.set(key, null);
    const taken = getTakenKeys(context, [receiverId, context.matchup[receiverId]]);
    const point = getZoneTile(zone, kind, taken);
    const guard = point === null ? null : getGuardPoint(point, taken);
    context.zoneValueMemo.values.set(key, guard === null ? null : makeCardValue(context, receiverId, point, guard));
  }
  return context.zoneValueMemo.values.get(key);
}
