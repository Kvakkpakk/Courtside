import { getStatDefinition, hasStat, RATING_MIN, RATING_MAX } from "./statRegistry.js";
import * as config from "../../../data/match3/ratingModifierConfig.js";

// Rules (rule-inventory): OUT-01, MOR-01, STA-03, CALL-05, GAME-02, GAME-03.
// The one place a rating is read. getRating(player, stat, context) is the base stat from the registry run through the modifier stack, in this order:
// fatigue, morale (game and general), injury, shaken, clutch. A rule never reads player[stat] directly.
//
// context: { leverage?: number (0 to 1+), states?: { [playerId]: { energy?, gameMorale?, injury?, shaken? } } }. A player or a state that is missing
// is a fresh, calm, healthy player, so the accessor works before the flow layer exists.

export function getState(player, context) {
  if (context === undefined || context.states === undefined) {
    return {};
  }
  return context.states[player.id] || {};
}

function fatigueFactor(player, definition, state) {
  if (state.energy === undefined || state.energy >= config.FATIGUE_FIRST_STEP_BELOW) {
    return 1;
  }
  // The steps of ten: below 90 one, below 80 two, and so on; the last one (under 10) is the whole loss.
  const tired = Math.ceil((config.FATIGUE_FIRST_STEP_BELOW - state.energy) / config.FATIGUE_STEP_ENERGY) / (config.FATIGUE_FIRST_STEP_BELOW / config.FATIGUE_STEP_ENERGY);
  const aging = config.FATIGUE_BY_AGING_TYPE[definition.agingType];
  // Resilience counters tiredness: physical for athletic and skill stats, mental for IQ stats.
  const resilience = getResilience(player, definition.agingType === "iq" ? "resilienceMental" : "resiliencePhysical");
  return 1 - config.FATIGUE_MAX_LOSS * tired * aging * resilience;
}

// Resilience (0 to 100, 50 usual) turns a drop into a smaller or bigger one: factor 1.5 at 0, 1 at 50, 0.5 at 100 (same curve as the old engine's getResilienceFactor).
function getResilience(player, statName) {
  const rating = player[statName] === undefined ? config.RESILIENCE_USUAL : player[statName];
  return config.RESILIENCE_AT_ZERO - rating / 100;
}

function moraleFactor(player, state) {
  const general = player.morale === undefined ? 0 : (player.morale - 50) / 50;
  let game = state.gameMorale === undefined ? 0 : state.gameMorale / config.GAME_MORALE_LIMIT;
  if (game < 0) {
    game *= getResilience(player, "resilienceMental");
  }
  return 1 + general * config.GENERAL_MAX_EFFECT + game * config.GAME_MAX_EFFECT;
}

function clutchFactor(player, context) {
  const leverage = context === undefined || context.leverage === undefined ? 0 : context.leverage;
  const rating = player[config.CLUTCH_STAT];
  if (leverage === 0 || rating === undefined) {
    return 1;
  }
  return 1 + config.CLUTCH_MAX_EFFECT * leverage * ((rating - config.CLUTCH_REFERENCE_RATING) / config.CLUTCH_RATING_SPAN);
}

export function getRating(player, stat, context) {
  const definition = getStatDefinition(stat);
  const base = player[stat];
  if (base === undefined) {
    throw new Error("Player " + player.id + " has no " + stat);
  }
  if (config.UNMODIFIED_STATS.includes(stat)) {
    return base;
  }
  const state = getState(player, context);
  let value = base;
  value *= fatigueFactor(player, definition, state);
  value *= moraleFactor(player, state);
  if (definition.agingType === "athletic") {
    value *= 1 - config.INJURY_MAX_LOSS * (state.injury || 0);
  }
  if (state.shaken > 0 && config.SHAKEN_STATS.includes(stat)) {
    value -= config.SHAKEN_MAX_POINTS * state.shaken * getResilience(player, "resilienceMental");
  }
  value *= clutchFactor(player, context);
  return Math.max(RATING_MIN, value);
}

// True when the accessor can read this stat for this player (a rule with an optional stat asks first).
export function canRead(player, stat) {
  return hasStat(stat) && player[stat] !== undefined;
}
