import { defensiveCards, defensiveCardIds, DEFENSIVE_SLOTS, EMPTY_DEF_SLOT_CHANCES } from "../../data/player/defensiveCards.js";
import { FIT_EXPONENT } from "../../data/player/loadoutConfig.js";
import { getStatValue } from "./size.js";

// The defensive loadout: up to DEFENSIVE_SLOTS cards, picked by fit like the offensive ones (the better the fit, the likelier, never certain).
function fitOf(player, cardId) {
  let fit = 0;
  for (const [stat, weight] of Object.entries(defensiveCards[cardId].stats)) {
    fit += (getStatValue(player, stat) === undefined ? 50 : getStatValue(player, stat)) * weight;
  }
  return fit;
}

export function createDefLoadout(player) {
  const loadout = [];
  const available = [...defensiveCardIds];
  for (let slot = 0; slot < DEFENSIVE_SLOTS; slot++) {
    if (Math.random() < EMPTY_DEF_SLOT_CHANCES[slot]) {
      break;
    }
    const weights = available.map(function (id) { return Math.pow(fitOf(player, id) / 100, FIT_EXPONENT); });
    let roll = Math.random() * weights.reduce(function (sum, weight) { return sum + weight; }, 0);
    let picked = available[available.length - 1];
    for (let i = 0; i < available.length; i++) {
      roll -= weights[i];
      if (roll <= 0) {
        picked = available[i];
        break;
      }
    }
    loadout.push(picked);
    available.splice(available.indexOf(picked), 1);
  }
  return loadout;
}
