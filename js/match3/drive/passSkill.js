import { getRating } from "../core/ratings.js";
import { getStatValue } from "../../generation/size.js";
import * as config from "../../../data/match3/driveAndKickConfig.js";
import { RATING_REFERENCE, LANE_WINGSPAN_SHARE } from "../../../data/match3/defensePressureConfig.js";

// How much of a pass's trouble (a bad pass, a steal on the lane) a passer lets through: 1 at passing 55, less for a better passer, more for a worse one.
function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

// How well a defender reads a lane: his passingLanes (the Interception stat) with LANE_WINGSPAN_SHARE of wingspan, over the reference, 1 for an average defender. It scales what he does
// to a pass through his lane (drive/passing.js).
export function getLaneReadFactor(defender, ratingContext) {
  const skill = getRating(defender, "passingLanes", ratingContext);
  const span = getStatValue(defender, "wingspan");
  return (span === undefined ? skill : skill * (1 - LANE_WINGSPAN_SHARE) + span * LANE_WINGSPAN_SHARE) / RATING_REFERENCE;
}

export function getPassSkillFactor(passer, ratingContext) {
  return clamp(1 - config.PASS_FAIL_SCALE_PER_RATING * (getRating(passer, "passing", ratingContext) - 55), config.PASS_FAIL_SCALE_MIN, config.PASS_FAIL_SCALE_MAX);
}
