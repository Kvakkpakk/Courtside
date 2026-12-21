import { playtypes, playtypeIds } from "../../data/player/playtypes.js";
import { getStatValue } from "./size.js";
import {
  LOADOUT_SLOTS,
  FIT_EXPONENT,
  EMPTY_SLOT_CHANCES,
  LOADOUT_COVERAGE_MIN_RATING,
  LOADOUT_COVERAGE_MIN_WEIGHT,
  LOADOUT_COVERAGE_STATS,
} from "../../data/player/loadoutConfig.js";

// How well a player's stats suit a playtype: the weighted average of the stats it uses.
export function calculatePlaytypeFit(player, playtypeId) {
  let fit = 0;
  for (const [statName, weight] of Object.entries(playtypes[playtypeId].stats)) {
    fit += getStatValue(player, statName) * weight;
  }
  return fit;
}

// Picks one playtype from the list by weighted random. A better fit is more likely, but never certain.
function pickWeightedPlaytype(player, availableIds) {
  const weights = availableIds.map(function (id) {
    return Math.pow(calculatePlaytypeFit(player, id) / 100, FIT_EXPONENT);
  });

  const totalWeight = weights.reduce(function (sum, weight) {
    return sum + weight;
  }, 0);

  let roll = Math.random() * totalWeight;
  for (let i = 0; i < availableIds.length; i++) {
    roll -= weights[i];
    if (roll <= 0) {
      return availableIds[i];
    }
  }
  return availableIds[availableIds.length - 1];
}

// True if the playtype uses the stat with enough weight to count.
function playtypeUsesStat(playtypeId, statName) {
  const weight = playtypes[playtypeId].stats[statName];
  return weight !== undefined && weight >= LOADOUT_COVERAGE_MIN_WEIGHT;
}

// The stats a player is very good in, best first, that the offensive cards use.
function getCoverageStats(player) {
  return LOADOUT_COVERAGE_STATS.filter(function (statName) {
    return player[statName] >= LOADOUT_COVERAGE_MIN_RATING;
  }).sort(function (a, b) {
    return player[b] - player[a];
  });
}

// Makes sure the stat the player is best in (if it is very good) has a card that uses it.
// A missing card is a playtype that uses the stat, picked by fit. It replaces the card with the lowest fit,
// so the loadout keeps its size.
function addCoverage(player, loadout) {
  const stats = getCoverageStats(player);
  if (stats.length === 0) {
    return;
  }

  const statName = stats[0];
  const alreadyCovered = loadout.some(function (id) {
    return playtypeUsesStat(id, statName);
  });
  if (alreadyCovered) {
    return;
  }

  const candidates = playtypeIds.filter(function (id) {
    return playtypeUsesStat(id, statName) && !loadout.includes(id);
  });
  if (candidates.length === 0) {
    return;
  }
  // Weighted by fit like the first pick, so two similar players don't always get the same card.
  const best = pickWeightedPlaytype(player, candidates);

  const weakest = [...loadout].sort(function (a, b) {
    return calculatePlaytypeFit(player, a) - calculatePlaytypeFit(player, b);
  })[0];
  loadout[loadout.indexOf(weakest)] = best;
}

// Creates a loadout: up to LOADOUT_SLOTS playtypes, no duplicates.
// Then the coverage rule makes sure his best stat, if it is very good, has a card that uses it.
// The chance of stopping early grows with each filled slot, so some players have only one or two.
export function createLoadout(player) {
  const loadout = [];
  const availableIds = [...playtypeIds];

  for (let slot = 0; slot < LOADOUT_SLOTS; slot++) {
    if (Math.random() < EMPTY_SLOT_CHANCES[slot]) {
      break;
    }
    const pickedId = pickWeightedPlaytype(player, availableIds);
    loadout.push(pickedId);
    availableIds.splice(availableIds.indexOf(pickedId), 1);
  }

  addCoverage(player, loadout);

  return loadout;
}
