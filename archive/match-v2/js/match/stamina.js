import { getDefEffect } from "../match3/rules/defCards.js";
import { basketballAttributes, MIN_RATING } from "../../data/player/playerConfig.js";
import { clamp } from "../shared/utils.js";
import * as config from "../../data/match/staminaConfig.js";
import * as weightConfig from "../../data/match/weightConfig.js";
import { FOUL_LEVELS, getResilienceFactor } from "../../data/match/foulHardnessConfig.js";

// Energy over a game: who is tired, how it hurts and how the bench recovers.

// 1 for a player at the reference rating, more for a player with more stamina.
function getStaminaFactor(player) {
  const rating = player.stamina === undefined ? config.STAMINA_REFERENCE_RATING : player.stamina;
  const base = clamp(1 + (rating - config.STAMINA_REFERENCE_RATING) * config.STAMINA_FACTOR_PER_RATING, config.STAMINA_FACTOR_MIN, config.STAMINA_FACTOR_MAX);
  // A heavier body tires faster (weightConfig.js).
  const weightFactor = player.weight === undefined ? 1 : clamp(1 - (player.weight - weightConfig.STAMINA_REFERENCE_KG) * weightConfig.STAMINA_FACTOR_PER_KG, weightConfig.STAMINA_WEIGHT_FACTOR_MIN, weightConfig.STAMINA_WEIGHT_FACTOR_MAX);
  return base * weightFactor;
}

// How much energy a player loses for an amount of work: less for a player with high stamina.
export function getDrain(player, amount) {
  return amount * (1 + getDefEffect(player, "stopper", "drain")) / getStaminaFactor(player);
}

// How much energy a resting player gets back: more for a player with high stamina.
export function getRecovery(player, amount) {
  return amount * getStaminaFactor(player);
}

// The player as he plays at this energy: a copy with his ratings lowered. Above FATIGUE_START_ENERGY it is the same player.
export function getTiredPlayer(player, energy) {
  if (energy >= config.FATIGUE_START_ENERGY) {
    return player;
  }
  const tired = (config.FATIGUE_START_ENERGY - energy) / config.FATIGUE_START_ENERGY;
  const copy = { ...player };
  for (const attribute of basketballAttributes) {
    if (attribute.name === "stamina" || player[attribute.name] === undefined) {
      continue;
    }
    // Resilience counters tiredness: physical for athletic and skill stats, mental for IQ stats (Ola).
    const resilience = getResilienceFactor(attribute.agingType === "iq" ? player.resilienceMental : player.resiliencePhysical);
    const loss = config.FATIGUE_MAX_LOSS * tired * config.FATIGUE_BY_AGING_TYPE[attribute.agingType] * resilience;
    copy[attribute.name] = Math.max(MIN_RATING, player[attribute.name] * (1 - loss));
  }
  return copy;
}

// Energy for a new game: everybody is fresh.
export function createEnergy(players) {
  const energy = {};
  for (const player of players) {
    energy[player.id] = 100;
  }
  return energy;
}

// After a possession: the players on the court lose energy (the actions in the possession's events cost more),
// and the bench recovers. onCourt: ids of the ten players. events: the possession's events. Changes the energy object.
export function updateEnergy(energy, playersById, onCourtIds, events) {
  const work = {};
  for (const id of onCourtIds) {
    work[id] = config.DRAIN_PER_POSSESSION;
  }
  for (const event of events) {
    // A hard foul tires the player who was fouled.
    const level = event.type === "foul" ? event.level : event.type === "shot" && event.fouled ? event.foulLevel : 0;
    if (level > 0 && work[event.playerId] !== undefined) {
      work[event.playerId] += FOUL_LEVELS[level].drain;
    }
    // The defenders who press on an inbound (see inboundConfig.js) pay for it.
    if (event.pressIds !== undefined) {
      for (const id of event.pressIds) {
        if (work[id] !== undefined) {
          work[id] += event.pressDrain;
        }
      }
    }
    const cost = config.DRAIN_PER_ACTION[event.type];
    if (cost === undefined) {
      continue;
    }
    if (work[event.playerId] !== undefined) {
      work[event.playerId] += cost.offense;
      // A shot costs more by its kind (a three more than a layup).
      if (event.type === "shot" && config.SHOT_DRAIN_BY_KIND[event.kind] !== undefined) {
        work[event.playerId] += config.SHOT_DRAIN_BY_KIND[event.kind];
      }
    }
    if (event.defenderId !== undefined && work[event.defenderId] !== undefined) {
      work[event.defenderId] += cost.defense;
    }
    // The second man of a play (the roller or popper of a pick and roll, the cutter) pays too: a play is tiring for both of them (Ola).
    if (cost.partner !== undefined) {
      const partnerId = event.screenerId !== undefined ? event.screenerId : event.cutterId;
      if (partnerId !== undefined && partnerId !== null && work[partnerId] !== undefined) {
        work[partnerId] += cost.partner;
      }
    }
  }
  for (const id of Object.keys(energy)) {
    const player = playersById[id];
    if (work[id] !== undefined) {
      energy[id] = Math.max(0, energy[id] - getDrain(player, work[id]));
    } else {
      energy[id] = Math.min(100, energy[id] + getRecovery(player, config.RECOVERY_PER_POSSESSION));
    }
  }
}

// A break: everybody recovers some energy.
export function recoverAtBreak(energy, playersById, amount) {
  for (const id of Object.keys(energy)) {
    energy[id] = Math.min(100, energy[id] + getRecovery(playersById[id], amount));
  }
}
