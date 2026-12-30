import { clamp } from "../../shared/utils.js";
import { getDefenseEffect } from "../core/defenseCards.js";
import { getRating } from "../core/ratings.js";
import * as hardness from "../../../data/match/foulHardnessConfig.js";
import * as config from "../../../data/match3/shootingFoulConfig.js";

// Who makes contact, and how often (CALL-01, CALL-07; docs/planned/flow-plan.md "Fouls, step A"). The foul stats (foulProneness, roughness, foulDrawing) are outside values on the
// player (js/generation/physical.js), not rated stats, so they are read as they are, 50 when a player has none.

export function getOutsideValue(player, name) {
  return player[name] === undefined ? 50 : player[name];
}

// The defender's skill for this kind of situation, 0 to 100, as the weighted mean of the stats the config names.
export function getCauseSkill(player, cause, ratingContext) {
  const weights = hardness.CAUSE_SKILLS[cause];
  let sum = 0;
  let total = 0;
  for (const [name, weight] of Object.entries(weights)) {
    sum += getRating(player, name, ratingContext) * weight;
    total += weight;
  }
  return sum / total;
}

function lerp(range, share) {
  return range[0] + (range[1] - range[0]) * share;
}

// How much more or less often than the usual this man makes contact here: his proneness times his skill for the kind (1 is the usual).
export function getContactScale(defender, cause, ratingContext) {
  const hawk = cause === "reach" ? 1 + getDefenseEffect(defender, "ballHawk", "reachFoulMultiplier") : 1;
  return lerp(hardness.CONTACT_PRONENESS_RANGE, getOutsideValue(defender, "foulProneness") / 100) * lerp(hardness.CONTACT_SKILL_RANGE, getCauseSkill(defender, cause, ratingContext) / 100) * hawk;
}

// How much more or less often the shooter is fouled (the foul magnet loadout raises it).
export function getDrawScale(shooter) {
  const magnet = shooter.loadout !== undefined && shooter.loadout.includes("foulMagnet") ? 1 + hardness.FOUL_MAGNET_BONUS : 1;
  return lerp(hardness.DRAW_RANGE, getOutsideValue(shooter, "foulDrawing") / 100) * magnet;
}

// The chance of contact on a shot: the base by kind, up to the close multiplier by the real feet between the shooter and his contester, times the two scales.
export function getShootingFoulChance(kind, feet, shooter, defender, ratingContext) {
  const close = clamp((config.CONTACT_FAR_FEET - feet) / (config.CONTACT_FAR_FEET - config.CONTACT_CLOSE_FEET), 0, 1);
  const byDistance = 1 + (config.CLOSE_CONTACT_MULTIPLIER - 1) * close;
  return clamp(config.SHOOTING_FOUL_CHANCE[kind] * byDistance * getContactScale(defender, kind, ratingContext) * getDrawScale(shooter), 0, 0.95);
}
