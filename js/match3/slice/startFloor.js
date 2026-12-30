import { getRating } from "../core/ratings.js";
import { getBestHandler } from "../core/handlerScore.js";
import { roll } from "../core/rolls.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { createFloor, addAttacker, addDefender, separate } from "../movers/moverModel.js";
import { SLICE_HANDLER_ZONES } from "../../../data/match3/driveAndKickConfig.js";

// How a possession's floor starts (split out of runSlicePossession, 26 Dec). A set possession builds a fresh floor from the set's zones; a continued one (an offensive
// rebound) is handed in by the possession before and is not built here.

// The handler: given, or the best ball handler of the five.
export function getHandlerId(setup, ratingContext) {
  if (setup.handlerId !== undefined) {
    return setup.handlerId;
  }
  return getBestHandler(setup.offense.players, ratingContext).id;
}

// The slice has one decision per possession, so where the handler stands decides what he can reach. The set puts the best handler at the top every time, which would
// never show a drive to the rim; so the handler stands in a rolled zone from SLICE_HANDLER_ZONES and the man who held that zone takes the handler's place.
export function getSetZones(setup, handlerId) {
  const zoneOf = Object.assign({}, setup.offense.zoneOf);
  const pick = Math.min(SLICE_HANDLER_ZONES.length - 1, Math.floor(roll(setup.seed, setup.possession, ROLL_NAMES.START_ZONE, handlerId, 0) * SLICE_HANDLER_ZONES.length));
  const wanted = SLICE_HANDLER_ZONES[pick];
  const holder = Object.keys(zoneOf).find(function (id) { return zoneOf[id] === wanted; });
  if (holder !== undefined && Number(holder) !== handlerId) {
    zoneOf[holder] = zoneOf[handlerId];
  }
  zoneOf[handlerId] = wanted;
  return zoneOf;
}

export function makeSetFloor(setup, handlerId) {
  const zoneOf = getSetZones(setup, handlerId);
  const floor = createFloor();
  for (const id of setup.offense.assignment) {
    addAttacker(floor, id, zoneOf[id]);
  }
  for (const id of setup.offense.assignment) {
    addDefender(floor, setup.matchup[id], id, id === handlerId);
  }
  separate(floor);
  return floor;
}
