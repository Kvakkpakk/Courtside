import { roll } from "../core/rolls.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { getRating } from "../core/ratings.js";
import { getStatNames } from "../core/statRegistry.js";
import { getWinChance } from "../rules/winChance.js";
import * as coachConfig from "../../../data/match/coachConfig.js";
import * as config from "../../../data/match3/energyConfig.js";

// Rules (rule-inventory): CCH-01, CCH-02, CCH-03.
// The coach's energy changes (GAME-22; docs/planned/flow-plan.md "Stamina and the coach's energy changes"): at a stop a tired man comes off when a rested bench man is worth more
// over the horizon than he is, by more than the cost of a change. Pure choice: it returns the changes and writes nothing.

// How far off a coach's idea of a man's energy is, in energy points: it shrinks with his Fatigue management.
export function getFatigueNoise(rating) {
  return Math.max(coachConfig.FATIGUE_NOISE_MIN, coachConfig.FATIGUE_NOISE_BASE - (rating - coachConfig.COACH_NOISE_RATING_REFERENCE) * coachConfig.FATIGUE_NOISE_PER_RATING);
}

// The coach's read of one man's energy at this stop: the energy plus a roughly normal noise (the sum of three named rolls), the same for the same stop.
export function getSeenEnergy(game, possession, id, energy, fatigueManagement) {
  let sum = 0;
  for (let step = 0; step < 3; step++) {
    sum += roll(game.seed, possession, ROLL_NAMES.COACH_ENERGY_READ, id, step);
  }
  return energy + (sum - 1.5) * 2 * getFatigueNoise(fatigueManagement);
}

// His strength at an energy: the mean of his best stats through the rating accessor (so tiredness lowers it as it does in play).
export function getStrengthAtEnergy(player, energy) {
  const context = { states: { [player.id]: { energy } } };
  const ratings = getStatNames().filter(function (name) { return player[name] !== undefined; }).map(function (name) { return getRating(player, name, context); });
  ratings.sort(function (a, b) { return b - a; });
  const best = ratings.slice(0, config.BEST_STATS_FOR_STRENGTH);
  return best.reduce(function (sum, value) { return sum + value; }, 0) / best.length;
}

// The units left in the game (regulation) or in the overtime.
export function getUnitsLeft(clock) {
  const later = clock.periodIndex < clock.rules.quarters ? (clock.rules.quarters - 1 - clock.periodIndex) * clock.rules.quarterUnits : 0;
  return clock.unitsLeft + later;
}

// side: { lineup (players), bench (players), energy { id: number }, stint { id: units on the floor now }, seen { id: the coach's idea of his energy }, winChance (0 to 1),
//         fatigueManagement }. Returns [{ outId, inId }], at most one change per man on the floor.
export function chooseEnergyChanges(side) {
  const leverage = 4 * side.winChance * (1 - side.winChance);
  const strengthScale = config.LEVERAGE_FLOOR + (1 - config.LEVERAGE_FLOOR) * leverage;
  const restPoints = config.REST_POINTS * (1 - leverage) * (0.6 + side.fatigueManagement / 100 * 0.8);
  const roster = side.lineup.concat(side.bench);
  const stars = new Set(roster.slice().sort(function (a, b) { return getStrengthAtEnergy(b, 100) - getStrengthAtEnergy(a, 100) || a.id - b.id; }).slice(0, config.STARS_RESTED).map(function (p) { return p.id; }));
  // What he is worth per possession over the horizon: his strength at the energy he will have halfway through it (a man who stays on keeps draining).
  const worth = function (player, onFloor) {
    const energy = Math.max(0, Math.min(100, side.seen[player.id] - (onFloor ? config.DRAIN_PER_UNIT * config.SUB_HORIZON_UNITS * 0.5 : 0)));
    return getStrengthAtEnergy(player, energy) * config.SUB_POINTS_PER_STRENGTH * strengthScale - (stars.has(player.id) ? restPoints : 0);
  };
  const candidates = side.lineup.filter(function (player) { return side.stint[player.id] >= config.MIN_STINT_UNITS; })
    .map(function (player) { return { player, worth: worth(player, true) }; })
    .sort(function (a, b) { return a.worth - b.worth || a.player.id - b.player.id; });
  const used = new Set();
  const changes = [];
  for (const entry of candidates) {
    let best = null;
    for (const player of side.bench) {
      if (used.has(player.id) || side.seen[player.id] < config.SUB_IN_MIN_ENERGY) {
        continue;
      }
      const gain = worth(player, false) - entry.worth - (player.positions[0] === entry.player.positions[0] ? 0 : config.SUB_POSITION_POINTS) - config.SUB_COST_POINTS;
      if (best === null || gain > best.gain) {
        best = { id: player.id, gain };
      }
    }
    if (best !== null && best.gain > 0) {
      used.add(best.id);
      changes.push({ outId: entry.player.id, inId: best.id, gain: best.gain });
    }
  }
  return changes;
}

// The win chance of a side now, from the margin and the possessions left.
export function getSideWinChance(margin, unitsLeft) {
  return getWinChance(margin, unitsLeft / config.UNITS_PER_POSSESSION);
}
