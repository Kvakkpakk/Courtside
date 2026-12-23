import { zones } from "../../data/match/zones.js";
import { LANE_WIDTH_FEET } from "../../data/match/laneConfig.js";
import { LANE_DIFFICULTY_WEIGHT, PASSER_PRESSURE_WEIGHT, PASSER_PRESSURE_RADIUS_FEET } from "../../data/match/passConfig.js";
import { distanceToSegment } from "./lane.js";
import { convertFeetToDistance } from "./zoneMap.js";
import { getPassChance, getStealFactor, normalizeRating } from "./outcomes.js";
import {
  HALF_COURT_POINT,
  ENTRY_PASS_POSITIONS,
  CARRY_FEET_WEIGHT,
  CARRY_INSIDE_PENALTY,
  CARRY_INSIDE_ZONES,
  CARRY_TURNOVER_PER_DIFFICULTY,
  CARRY_SPEED_FEET,
  ENTRY_TRAVEL_SPEED_FEET,
  ENTRY_MIN_ACTIONS_LEFT,
  ENTRY_DEFENDER_DISTANCE_FEET,
} from "../../data/match/entryConfig.js";

// Getting into the set. One player brings the ball up and carries it to the entry pass position of the entry zone (the zone of the
// player who gets the first touch). If he is the first-touch player he is already there. Otherwise he passes into the entry zone and
// walks to his own slot, which costs clock. The carry and the pass can both lose the ball.

function getPoint(position) {
  return position === "halfCourt" ? HALF_COURT_POINT : zones[position];
}

function getFeet(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// How hard the carry from half court to a position is.
function getCarryDifficulty(position) {
  const feet = getFeet(HALF_COURT_POINT, getPoint(position));
  return feet * CARRY_FEET_WEIGHT + (CARRY_INSIDE_ZONES.includes(position) ? CARRY_INSIDE_PENALTY : 0);
}

// How hard the entry pass is: distance, the defenders in the lane (the receiver's defender counts) and ball pressure.
function getEntryPassDifficulty(fromPosition, toZone, defenders, passerId) {
  const start = getPoint(fromPosition);
  const end = zones[toZone];
  let lane = 0;
  for (const defender of defenders) {
    if (defender.manId === passerId) {
      continue;
    }
    lane += Math.max(0, 1 - distanceToSegment(defender, start, end) / LANE_WIDTH_FEET);
  }
  const pressure = Math.max(0, 1 - ENTRY_DEFENDER_DISTANCE_FEET / PASSER_PRESSURE_RADIUS_FEET);
  return convertFeetToDistance(getFeet(start, end)) + lane * LANE_DIFFICULTY_WEIGHT + pressure * PASSER_PRESSURE_WEIGHT;
}

// The entry for a first-touch player: who carries, where, the chances and the clock it costs.
// context: a possession context (offense, matchup, defenders for the first-touch player, scheme, zoneOf, actionsLeft).
export function getEntryPlan(context, starterId, bringUpId, carrySaved = 0) {
  const entryZone = context.zoneOf[starterId];
  const bringUp = context.offense.playersById[bringUpId];
  const position = bringUpId === starterId ? entryZone : ENTRY_PASS_POSITIONS[entryZone];

  // An inbound that saves part of the carry (a quick advance, a long pass) makes the carry shorter in clock.
  const carryFeet = getFeet(HALF_COURT_POINT, getPoint(position)) * (1 - carrySaved);
  const multiplier = (1.5 - normalizeRating(bringUp.ballHandling)) * getStealFactor(context.matchup[bringUpId], "hands") * context.scheme.turnoverScale;
  const carryTurnover = Math.min(0.5, CARRY_TURNOVER_PER_DIFFICULTY * getCarryDifficulty(position) * multiplier);

  let passChance = 1;
  let travelFeet = 0;
  if (bringUpId !== starterId) {
    const difficulty = getEntryPassDifficulty(position, entryZone, context.defenders, bringUpId);
    const stealFactor = Math.max(getStealFactor(context.matchup[bringUpId], "passingLanes"), getStealFactor(context.matchup[starterId], "passingLanes"));
    passChance = getPassChance(bringUp, difficulty, stealFactor);
    travelFeet = getFeet(getPoint(position), zones[context.zoneOf[bringUpId]]);
  }

  const actionsLeft = Math.max(ENTRY_MIN_ACTIONS_LEFT, context.actionsLeft - carryFeet / CARRY_SPEED_FEET - travelFeet / ENTRY_TRAVEL_SPEED_FEET);
  return { bringUpId, starterId, position, carryTurnover, passChance, actionsLeft, successChance: (1 - carryTurnover) * passChance };
}
