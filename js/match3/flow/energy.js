import { clamp } from "../../shared/utils.js";
import { getDefenseEffect } from "../core/defenseCards.js";
import { FOUL_LEVELS } from "../../../data/match/foulHardnessConfig.js";
import * as weightConfig from "../../../data/match/weightConfig.js";
import * as config from "../../../data/match3/energyConfig.js";
import { SHAKEN_POSSESSIONS } from "../../../data/match3/posterizerConfig.js";

// Rules (rule-inventory): STA-02, STA-04, STA-05, GAME-21.
// Energy over a game (STA-01 to STA-06; docs/planned/flow-plan.md "Stamina and the coach's energy changes"). Energy is state of the game, 0 to 100; it reaches the ratings only
// through the rating context (`states[id].energy`), where the accessor lowers them. The work of a possession is read from its events.

export function createEnergy(ids) {
  const energy = {};
  for (const id of ids) {
    energy[id] = 100;
  }
  return energy;
}

// 1 at the reference stamina; a heavier body tires faster.
export function getStaminaFactor(player) {
  const rating = player.stamina === undefined ? config.STAMINA_REFERENCE_RATING : player.stamina;
  const base = clamp(1 + (rating - config.STAMINA_REFERENCE_RATING) * config.STAMINA_FACTOR_PER_RATING, config.STAMINA_FACTOR_MIN, config.STAMINA_FACTOR_MAX);
  const weight = player.weight === undefined ? 1
    : clamp(1 - (player.weight - weightConfig.STAMINA_REFERENCE_KG) * weightConfig.STAMINA_FACTOR_PER_KG, weightConfig.STAMINA_WEIGHT_FACTOR_MIN, weightConfig.STAMINA_WEIGHT_FACTOR_MAX);
  return base * weight;
}

function add(work, id, amount) {
  if (id !== null && id !== undefined && work[id] !== undefined) {
    work[id] += amount;
  }
}

// The extra work the events of a possession show, for the men in `work` (the ten on the floor): { id: amount }.
export function addEventWork(work, events) {
  const start = events.find(function (event) { return event.type === "possessionStart"; });
  const matchup = start === undefined || start.matchup === undefined ? {} : start.matchup;
  for (const event of events) {
    const cost = config.ACTION_DRAIN[event.type];
    if (event.type === "foul" && event.level > 0) {
      add(work, event.victimId, FOUL_LEVELS[event.level].drain);
    } else if (event.type === "screen") {
      add(work, event.handlerId, cost.handler);
      add(work, event.actor, cost.screener);
      add(work, event.contactWithId, cost.handlerDefender);
    } else if (event.type === "shot") {
      add(work, event.actor, cost.actor + config.SHOT_DRAIN_BY_KIND[event.kind]);
      add(work, event.defenderId, cost.defender);
    } else if (cost !== undefined) {
      add(work, event.actor, cost.actor);
      add(work, matchup[event.actor], cost.defender);
    }
  }
  return work;
}

// After a possession of `units` live units: the ten on the floor lose the base drain and the work, the rest recover. Changes `energy`.
export function updateEnergy(energy, playersById, onFloor, events, units) {
  const work = {};
  for (const id of onFloor) {
    work[id] = config.DRAIN_PER_UNIT * units;
  }
  addEventWork(work, events);
  for (const id of Object.keys(energy)) {
    const factor = getStaminaFactor(playersById[id]);
    if (work[id] !== undefined) {
      energy[id] = Math.max(0, energy[id] - work[id] * (1 + getDefenseEffect(playersById[id], "stopper", "drain")) / factor);
    } else {
      energy[id] = Math.min(100, energy[id] + config.RECOVERY_PER_UNIT * units * factor);
    }
  }
}

// A break: everybody recovers.
export function recoverAtBreak(energy, playersById, amount) {
  for (const id of Object.keys(energy)) {
    energy[id] = Math.min(100, energy[id] + amount * getStaminaFactor(playersById[id]));
  }
}

// A timeout: these men (the five on the floor of each side) get `amount`, before their own stamina factor.
export function recoverMen(energy, playersById, ids, amount) {
  for (const id of ids) {
    energy[id] = Math.min(100, energy[id] + amount * getStaminaFactor(playersById[id]));
  }
}

// A new rating context for the next possession: the accessor reads the energy of every man from it (a new object each time, so no profile of an older one is used).
export function makeRatingContext(energy, injury, gameMorale, shaken) {
  const states = {};
  for (const id of Object.keys(energy)) {
    states[id] = { energy: energy[id], injury: injury === undefined ? 0 : injury[id] || 0, gameMorale: gameMorale === undefined ? 0 : gameMorale[id] || 0, shaken: shaken === undefined ? 0 : Math.min(1, (shaken[id] || 0) / (SHAKEN_POSSESSIONS * config.UNITS_PER_POSSESSION)) };
  }
  return { states };
}
