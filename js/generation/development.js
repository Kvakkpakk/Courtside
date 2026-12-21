import { clamp } from "../shared/utils.js";
import { MIN_RATING, MAX_RATING } from "../../data/player/playerConfig.js";
import {
  EARLY_PEAKER_MAX_AGE,
  LATE_BLOOMER_MIN_AGE,
  GROWTH_START_AGE,
  GROWTH_CURVE_POWER,
  decline,
  POTENTIAL_BANDS,
  NORMAL_TOP_CEILING,
  SHIFT_FULL_BELOW,
} from "../../data/player/developmentConfig.js";

// The potential grade ("A" to "F") for a ceiling.
export function getPotentialGrade(ceiling) {
  for (const band of POTENTIAL_BANDS) {
    if (ceiling >= band.min) {
      return band.grade;
    }
  }
  return POTENTIAL_BANDS[POTENTIAL_BANDS.length - 1].grade;
}

// The label for a peak age, shown on the player card.
export function getPeakLabel(peakAge) {
  if (peakAge <= EARLY_PEAKER_MAX_AGE) {
    return "Early peaker";
  }
  if (peakAge >= LATE_BLOOMER_MIN_AGE) {
    return "Late bloomer";
  }
  return "Standard";
}

// How much of his growth a player has made by a given age, from 0 (none) to 1 (all of it).
export function getGrowthProgress(age, peakAge) {
  const timeToPeak = Math.max(1, peakAge - GROWTH_START_AGE);
  const time = clamp((age - GROWTH_START_AGE) / timeToPeak, 0, 1);
  return 1 - Math.pow(1 - time, GROWTH_CURVE_POWER);
}

// How many rating points a stat has lost to age. agingType is "athletic", "skill" or "iq".
export function getDeclineLoss(age, peakAge, agingType) {
  const profile = decline[agingType];
  const yearsDeclining = age - (peakAge + profile.delay);
  return yearsDeclining > 0 ? yearsDeclining * profile.perYear : 0;
}

// The rating a stat has at a given age.
// growthShare is this stat's share of the distance from MIN_RATING to the ceiling that is still to grow at the start.
export function getRatingAtAge(ceiling, growthShare, age, peakAge, agingType) {
  const startGap = (ceiling - MIN_RATING) * growthShare;
  const gapLeft = startGap * (1 - getGrowthProgress(age, peakAge));
  const loss = getDeclineLoss(age, peakAge, agingType);
  return clamp(Math.round(ceiling - gapLeft - loss), MIN_RATING, MAX_RATING);
}

// Moves a ceiling up or down by a shift. A downward shift is applied in full. An upward shift gets smaller
// the closer the ceiling is to the normal top, so strong teams and stars don't push stats past it.
export function applyCeilingShift(ceiling, shift) {
  if (shift <= 0) {
    return clamp(Math.round(ceiling + shift), MIN_RATING, MAX_RATING);
  }
  const room = clamp((NORMAL_TOP_CEILING - ceiling) / (NORMAL_TOP_CEILING - SHIFT_FULL_BELOW), 0, 1);
  return clamp(Math.round(ceiling + shift * room), MIN_RATING, MAX_RATING);
}
