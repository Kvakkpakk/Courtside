import { defensiveCards } from "../../../data/player/defensiveCards.js";

// Rules (rule-inventory): DCD-01.
// The defensive cards in a match (data/player/defensiveCards.js; DCD-01). A card is on or off: a man has it in his `defLoadout` or he does not, and it brings its table amount (Ola, 27 Dec:
// passive cards are flat, not scaled by how well his stats fit; provisional for the defensive cards too, see questions.md). The fit only says how good he is at it.
export function getDefenseCardOn(player, cardId) {
  return player !== undefined && player.defLoadout !== undefined && player.defLoadout.includes(cardId) ? 1 : 0;
}

// What a card does, by the name of its effect (0 without the card).
export function getDefenseEffect(player, cardId, name) {
  return defensiveCards[cardId].effect[name] * getDefenseCardOn(player, cardId);
}

// Feet a defender's cards bring him nearer to the shooter for this kind of shot (closeout artist and stopper).
export function getDefenseReachFeet(defender, kind) {
  let feet = 0;
  for (const cardId of ["closeoutArtist", "stopper"]) {
    const effect = defensiveCards[cardId].effect;
    if (effect.kinds.includes(kind)) {
      feet += effect.feet * getDefenseCardOn(defender, cardId);
    }
  }
  return feet;
}
