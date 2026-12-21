import { playtypes, playtypeIds } from "../../data/player/playtypes.js";
import { LOADOUT_SLOTS, FIT_EXPONENT, EMPTY_SLOT_CHANCES } from "../../data/player/loadoutConfig.js";

// How well a player's stats suit a playtype: the weighted average of the stats it uses.
export function calculatePlaytypeFit(player, playtypeId) {
  let fit = 0;
  for (const [statName, weight] of Object.entries(playtypes[playtypeId].stats)) {
    fit += player[statName] * weight;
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

// Creates a loadout: up to LOADOUT_SLOTS playtypes, no duplicates.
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

  return loadout;
}
