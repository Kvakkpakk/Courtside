import { getRating } from "../core/ratings.js";
import { getBestHandler } from "../core/handlerScore.js";
import { getShotKindAt, getShotKindOfZone } from "../plays/shotOdds.js";
import { getZoneTiles } from "../hex/zoneTiles.js";
import { getThreatOfKind } from "../drive/matchupTable.js";
import { getPassChances } from "../drive/passing.js";
import { distanceBetween } from "../movers/geometry.js";
import { zones } from "../../../data/match/zones.js";
import { HALF_COURT_POINT, ENTRY_PASS_POSITIONS, CARRY_FEET_WEIGHT, CARRY_INSIDE_PENALTY, CARRY_INSIDE_ZONES, CARRY_TURNOVER_PER_DIFFICULTY } from "../../../data/match/entryConfig.js";
import * as flowConfig from "../../../data/match3/flowConfig.js";

// Who does what when a team gets into the set (docs/planned/match.md, "getting into the set"; rule-inventory POS-02, POS-03, ENT-01 to ENT-04): the bring-up man, the
// first-touch player (the starter, picked by the value of his first action counting the chance that the carry and the entry pass succeed), where the bring-up man stands
// when he passes, and the chance the carry is lost.

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

// The point of a zone id, or the half-court point. A zone is a cell that can hold tiles of two shot kinds (the top's centre sits on the three-point line, and the hex it snaps to may fall just inside
// it), so the point is the tile of the zone nearest its centre that gives the zone's own kind of shot (a three for a three-point zone).
const entryPoints = {};
export function getEntryPoint(zoneId) {
  if (zoneId === "halfCourt") {
    return HALF_COURT_POINT;
  }
  if (entryPoints[zoneId] === undefined) {
    const centre = { x: zones[zoneId].x, y: zones[zoneId].y };
    const kind = getShotKindOfZone(zoneId);
    const tiles = getZoneTiles(zoneId).filter(function (tile) { return getShotKindAt(tile.point) === kind; });
    entryPoints[zoneId] = tiles.length === 0 ? centre : tiles.reduce(function (best, tile) { return distanceBetween(tile.point, centre) < distanceBetween(best.point, centre) ? tile : best; }).point;
  }
  return entryPoints[zoneId];
}

// The bring-up man: the one the coach set if he is on the floor (setup.offense.bringUpId), else the best ball handler of the five.
export function getBringUpId(setup, ratingContext) {
  if (setup.offense.bringUpId !== undefined && setup.offense.assignment.includes(setup.offense.bringUpId)) {
    return setup.offense.bringUpId;
  }
  return getBestHandler(setup.offense.players, ratingContext).id;
}

// Where the bring-up man is when the ball leaves him for the starter: his own zone if he is the starter, else the entry-pass position of the starter's zone.
export function getPassPosition(starterZone, isBringUp) {
  return isBringUp ? starterZone : ENTRY_PASS_POSITIONS[starterZone];
}

// The chance a carry to `position` (a zone id or "halfCourt") is lost: a rate per difficulty (feet from half court, and a penalty for the zones inside the arc) times the
// carrier's handling and the defender's hands.
export function getCarryTurnoverChance(carrier, defender, position, ratingContext) {
  const difficulty = distanceBetween(HALF_COURT_POINT, getEntryPoint(position)) * CARRY_FEET_WEIGHT + (CARRY_INSIDE_ZONES.includes(position) ? CARRY_INSIDE_PENALTY : 0);
  const handling = clamp((getRating(carrier, "ballHandling", ratingContext) - 25) / (99 - 25), 0, 1);
  const hands = clamp(1 + (getRating(defender, "hands", ratingContext) - flowConfig.TURNOVER_HANDS_REFERENCE) * flowConfig.TURNOVER_HANDS_PER_RATING, flowConfig.TURNOVER_HANDS_MIN, flowConfig.TURNOVER_HANDS_MAX);
  return Math.min(flowConfig.CARRY_TURNOVER_MAX, CARRY_TURNOVER_PER_DIFFICULTY * difficulty * (1.5 - handling) * hands);
}

// The starter: the player whose first action is worth the most, counting the chance the carry and the entry pass succeed. His first action is valued by the open shot at
// his zone against his own defender (the matchup table's ceiling). `defendersAt` is where the defenders will stand ([{ id, x, y, player }]).
export function pickStarter(context, setup, bringUpId, defendersAt) {
  const rc = context.ratingContext;
  const bringUp = context.offense.byId[bringUpId];
  let best = null;
  for (const id of setup.offense.assignment) {
    const zone = setup.offense.zoneOf[id];
    const isBringUp = id === bringUpId;
    const position = getPassPosition(zone, isBringUp);
    const carried = 1 - getCarryTurnoverChance(bringUp, context.defense.byId[context.matchup[bringUpId]], position, rc);
    const entry = isBringUp ? 1 : getPassChances(context, bringUp, getEntryPoint(position), getEntryPoint(zone), defendersAt).complete;
    const value = carried * entry * getThreatOfKind(context.offense.byId[id], context.defense.byId[context.matchup[id]], getShotKindOfZone(zone), rc);
    if (best === null || value > best.value) {
      best = { id, value };
    }
  }
  return best.id;
}
