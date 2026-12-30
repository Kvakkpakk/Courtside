import { getProfile } from "../core/playerProfile.js";
import { playtypes } from "../../../data/player/playtypes.js";

// The card's rating: the weighted mix of its stats (data/player/playtypes.js) through the rating accessor, 0 to 100 like a stat.
export function getCardRating(player, playtypeId, rc) {
  const profile = getProfile(player, rc);
  let total = 0;
  let weights = 0;
  for (const [stat, weight] of Object.entries(playtypes[playtypeId].stats)) {
    // The profile reads "height" as the size rating and every other stat through the rating accessor.
    total += profile.get(stat) * weight;
    weights += weight;
  }
  return total / weights;
}

// Whether a passive card works for a man: 1 when it is in his loadout, 0 when it is not. A passive card is a flat bonus when its situation holds (27 Dec, Ola: not scaled by how
// well his stats fit the card; the stats set the base for everyone and the card adds the table amount). The card's fit only describes how good he is at it (`getCardRating`).
export function getPassiveCardOn(player, playtypeId) {
  return player.loadout !== undefined && player.loadout.includes(playtypeId) ? 1 : 0;
}
