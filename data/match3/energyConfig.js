import { UNITS_PER_SECOND } from "./timeConfig.js";
// Energy and the coach's changes in units (first guesses, taken from data/match/staminaConfig.js and turned from possessions into units, one possession being about 14.4 units;
// docs/planned/flow-plan.md "Stamina and the coach's energy changes"). The drains are on a scale of 0 to 100 energy. Tune with the minutes the stars play at recalibration.
export const UNITS_PER_POSSESSION = 14.4 * UNITS_PER_SECOND;

// A player's own stamina: factor 1 at the reference rating, more per point above it (drains slower and recovers faster), kept between the limits.
export const STAMINA_REFERENCE_RATING = 60;
export const STAMINA_FACTOR_PER_RATING = 0.012;
export const STAMINA_FACTOR_MIN = 0.6;
export const STAMINA_FACTOR_MAX = 1.5;

// Every man on the floor loses this per live unit; every man on the bench gains RECOVERY_PER_UNIT (before the stamina factor).
export const DRAIN_PER_UNIT = 0.9 / UNITS_PER_POSSESSION;
export const RECOVERY_PER_UNIT = 0.7 / UNITS_PER_POSSESSION;
export const RECOVERY_QUARTER_BREAK = 6;
export const RECOVERY_HALFTIME = 14;

// The cost of what the events show. A drive: the handler and the man who guards him. A screen: the handler, the screener (the partner) and the handler's man. A pass: the passer
// and his man. A shot: the shooter and his man, and the shooter pays more by the kind (SHOT_DRAIN_BY_KIND).
export const ACTION_DRAIN = {
  drive: { actor: 0.35, defender: 0.25 },
  screen: { handler: 0.7, screener: 0.7, handlerDefender: 0.4 },
  pass: { actor: 0.08, defender: 0.05 },
  shot: { actor: 0.1, defender: 0.1 },
};
export const SHOT_DRAIN_BY_KIND = { three: 1.0, mid: 0.9, rim: 1.3, post: 1.3 };

// The coach's changes: the stint a man must have played, the energy a bench man must have (as the coach sees it), the horizon he values the men over, the cost of a change in points
// per possession, the points per strength point, what another position costs, the leverage scale and the rest of the stars in a decided game.
export const MIN_STINT_UNITS = 175 * UNITS_PER_SECOND;
export const SUB_IN_MIN_ENERGY = 70;
export const SUB_HORIZON_UNITS = 375 * UNITS_PER_SECOND;
export const SUB_COST_POINTS = 0.005;
export const SUB_POINTS_PER_STRENGTH = 0.0016;
export const SUB_POSITION_POINTS = 0.03;
export const LEVERAGE_FLOOR = 0.4;
export const REST_POINTS = 0.05;
export const STARS_RESTED = 5;
export const DEFAULT_FATIGUE_MANAGEMENT = 55;
export const BEST_STATS_FOR_STRENGTH = 8;
