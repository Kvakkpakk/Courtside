import { stepToward, getRim, nearestOnSegment } from "./geometry.js";
import * as config from "../../../data/match3/denyConfig.js";

// Where a defender stands to deny the pass to his man: DENY_FEET from the man on the line to the passer, then DENY_RIM_SIDE_FEET toward the line from the man to the rim (beside the lane, on the
// rim side, so the back door is covered). One rule for the deny on the floor (plays/deny.js) and the deny of the inbound press (flow/press.js).
export function getDenySpot(man, passer) {
  const onLane = stepToward(man, passer, config.DENY_FEET);
  return stepToward(onLane, nearestOnSegment(onLane, man, getRim()), config.DENY_RIM_SIDE_FEET);
}
