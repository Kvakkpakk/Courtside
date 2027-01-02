import { roll } from "../core/rolls.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { getRating } from "../core/ratings.js";
import { zones, DISTANCE_CUTOFFS_FEET } from "../../../data/match/zones.js";
import { MIN_IQ_BY_DISTANCE, ROLL_BONUS_MAX, LANE_VISION_PENALTY } from "../../../data/match/visionConfig.js";
import { LANE_WIDTH_HEXES } from "../../../data/match3/defensePressureConfig.js";
import { zoneOf } from "../movers/geometry.js";
import { getLaneTiles, getLaneGap, isLaneDefender } from "../movers/laneGap.js";

// Rules (rule-inventory): POS-21, VIS-01, VIS-02, ZM-01.
// Who the passer sees (docs/planned/match.md: pass IQ is seeing, a teammate he does not see is hidden completely, the filter is soft). One seeded roll per pass decision lifts his
// pass IQ by 0 to ROLL_BONUS_MAX; a teammate is seen when that reaches what his distance asks (data/match/visionConfig.js), and far men ask for more for every defender in the lane.
// The roll is named by (seed, possession, passer, step), and the step does not change while a decision is read, so the same decision is seen the same way every time.

// The distance between two zones, 0 to 4, from the straight-line feet between their reference points and the cutoffs in data/match/zones.js.
export function getZoneDistance(zoneA, zoneB) {
  const feet = Math.hypot(zones[zoneA].x - zones[zoneB].x, zones[zoneA].y - zones[zoneB].y);
  for (let i = 0; i < DISTANCE_CUTOFFS_FEET.length; i++) {
    if (feet <= DISTANCE_CUTOFFS_FEET[i]) {
      return i;
    }
  }
  return DISTANCE_CUTOFFS_FEET.length;
}

// The defenders in the lane from the passer to a teammate, weighted by how near the line they stand (1 on it, 0 at the lane's edge). The men who guard the two are not counted, unless the receiver's man denies (movers/laneGap.js).
function getLaneDefenders(context, from, to, passerId, mateId) {
  let weight = 0;
  const lane = getLaneTiles(from, to);
  for (const mover of context.floor.movers) {
    if (mover.side === "defense" && isLaneDefender(context, mover.id, passerId, mateId)) {
      weight += Math.min(1, Math.max(0, 1 - getLaneGap(mover, lane).hexes / LANE_WIDTH_HEXES));
    }
  }
  return weight;
}

// The teammates the passer sees, as the ids of the movers. Returns [] when he has nobody to pass to.
export function getSeenTeammates(context, passerId) {
  const passer = context.floor.byId[passerId];
  const effective = getRating(context.offense.byId[passerId], "passIQ", context.ratingContext) + roll(context.seed, context.possession, ROLL_NAMES.VISION, passerId, context.step) * ROLL_BONUS_MAX;
  const seen = [];
  for (const mover of context.floor.movers) {
    if (mover.side !== "offense" || mover.id === passerId) {
      continue;
    }
    const distance = getZoneDistance(zoneOf(passer), zoneOf(mover));
    const needed = MIN_IQ_BY_DISTANCE[distance] + (distance >= 2 ? getLaneDefenders(context, passer, mover, passerId, mover.id) * LANE_VISION_PENALTY : 0);
    if (effective >= needed) {
      seen.push(mover.id);
    }
  }
  return seen;
}
