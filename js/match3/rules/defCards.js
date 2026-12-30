import { defensiveCards } from "../../../data/player/defensiveCards.js";
import { getStatValue } from "../../generation/size.js";
import { clamp } from "../../shared/utils.js";

// The defensive cards in a match (data/player/defensiveCards.js). Strength is the card's fit (the weighted average of its stats) turned into 0 to 1 by the same band as the
// offensive cards: 0 at a fit of 40, 1 at a fit of 90. A player without the card has strength 0, and a player without defLoadout (old saves) has none.
export function getDefStrength(player, cardId) {
  if (player === undefined || player.defLoadout === undefined || !player.defLoadout.includes(cardId)) {
    return 0;
  }
  let fit = 0;
  for (const [stat, weight] of Object.entries(defensiveCards[cardId].stats)) {
    fit += (getStatValue(player, stat) === undefined ? 50 : getStatValue(player, stat)) * weight;
  }
  return clamp((fit - 40) / 50, 0, 1);
}

// Feet a defender's cards bring him nearer to a shooter for this kind of shot (closeout artist and stopper).
export function getDefReachFeet(defender, kind) {
  let feet = 0;
  for (const cardId of ["closeoutArtist", "stopper"]) {
    const effect = defensiveCards[cardId].effect;
    if (effect.kinds.includes(kind)) {
      feet += effect.feet * getDefStrength(defender, cardId);
    }
  }
  return feet;
}

export function getDefEffect(player, cardId, name) {
  return defensiveCards[cardId].effect[name] * getDefStrength(player, cardId);
}
