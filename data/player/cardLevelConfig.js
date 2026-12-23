// The level of a card in words (Ola: words instead of the percentage). A card has a strength from 0 to 1 (see getCardStrengthOf); it gets the
// word of the last band whose "from" it reaches. First guess of the cutoffs, to tune.
export const CARD_LEVEL_BANDS = [
  { from: 0, label: "Weak" },
  { from: 0.3, label: "Limited" },
  { from: 0.45, label: "Decent" },
  { from: 0.6, label: "Great" },
  { from: 0.8, label: "Elite" },
];
