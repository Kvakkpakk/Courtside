import { roll } from "../core/rolls.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { pushEvent } from "../events/eventWriter.js";
import { FOUL_LEVELS } from "../../../data/match/foulHardnessConfig.js";
import * as config from "../../../data/match3/injuryConfig.js";
import { RESILIENCE_AT_ZERO, RESILIENCE_USUAL, INJURY_MAX_LOSS } from "../../../data/match3/ratingModifierConfig.js";

// In-game injuries (CALL-04, GAME-18; data/match3/injuryConfig.js): a called foul of a hard or worse level may hurt the fouled man. The hurt man's loss goes into the rating stack (`state.injury`,
// core/ratings.js) from the next possession; one who is too hurt to go on leaves at the next stop (flow/injuryStop.js). Nothing is changed on the floor here: the possession writes the event and the
// loss, the game loop does the rest (context.injuries).

function getResilienceFactor(player) {
  return RESILIENCE_AT_ZERO - (player.resiliencePhysical === undefined ? RESILIENCE_USUAL : player.resiliencePhysical) / 100;
}

// The chance the foul of this level hurts the man (0 for an ordinary foul).
export function getInjuryChance(level, victim) {
  const base = FOUL_LEVELS[level].injury;
  const stamina = victim.stamina === undefined ? config.HURT_STAMINA_REFERENCE : victim.stamina;
  const factor = Math.min(config.HURT_STAMINA_MAX_FACTOR, Math.max(1 / config.HURT_STAMINA_MAX_FACTOR, 1 + (config.HURT_STAMINA_REFERENCE - stamina) * config.HURT_STAMINA_PER_POINT));
  return base * factor * getResilienceFactor(victim);
}

// The share of the stack's injury loss for a severity: the loss times his resilience factor, over the stack's maximum (0 to 1).
export function getInjuryShare(severity, victim) {
  return Math.min(1, config.HURT_LOSS[severity] * getResilienceFactor(victim) / INJURY_MAX_LOSS);
}

// Whether a man with this injury is too hurt to play on: a physical stat under the floor after the loss.
export function isTooHurt(player, share) {
  return config.HURT_PHYSICAL_STATS.some(function (stat) { return player[stat] !== undefined && player[stat] * (1 - INJURY_MAX_LOSS * share) < config.HURT_LEAVE_FLOOR; });
}

// After a called foul of `level` on `victimId`: maybe an `injury` event. Records { id, share, leaves } in context.injuries.
export function maybeInjure(context, helpers, victimId, level) {
  if (FOUL_LEVELS[level].injury === 0) {
    return null;
  }
  const victim = (context.offense.byId[victimId] || context.defense.byId[victimId]);
  const step = context.injuries.length;
  if (roll(context.seed, context.possession, ROLL_NAMES.INJURY_CHANCE, victimId, step) >= getInjuryChance(level, victim)) {
    return null;
  }
  const severity = roll(context.seed, context.possession, ROLL_NAMES.INJURY_SEVERITY, victimId, step) < config.HURT_SEVERE_SHARE ? "severe" : "minor";
  const share = getInjuryShare(severity, victim);
  const leaves = isTooHurt(victim, share);
  context.injuries.push({ id: victimId, share, leaves });
  return pushEvent(helpers.log, "injury", victimId, { severity, share, leaves, level });
}
