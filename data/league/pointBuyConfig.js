// Point buy for a created player (Ola, 24 Dec). Stats and cards are paid from one pool of points.
// The pool is what a random draw of that start and age costs on average (sampled, see js/league/pointBuy.js), times the factor of the talent. Sandbox: no pool, no limit.

// Cost of one rating point, by band (the rating climbs from the floor): cheap to be decent, dear to be elite.
export const COST_BANDS = [
  { upTo: 60, cost: 1 },
  { upTo: 75, cost: 1.5 },
  { upTo: 85, cost: 2.5 },
  { upTo: 99, cost: 4 },
];

// The pool of a talent as a share of the average draw.
export const TALENT_POOL = { modest: 0.9, typical: 1, gifted: 1.12 };

// Cards: a flat price each; "cardCosts" overrides one card by id. Passive playtypes (off-ball bonuses) are cheaper; defensive cards cheaper still.
export const CARD_COST_ON_BALL = 30;
export const CARD_COST_PASSIVE = 18;
export const CARD_COST_DEFENSIVE = 15;
export const CARD_COSTS = {};

// How many draws the average is taken over, and the rounding of the pool.
export const POOL_SAMPLES = 40;
export const POOL_ROUND = 5;

// Potential (the ceiling of a stat, how far it can grow) is paid too: a point of ceiling above the current rating costs this share of a rating point at that band.
export const CEILING_COST_SHARE = 0.35;

// The aging curve of a created player: when he peaks (offset in years from the average peak age). "random" draws one.
export const AGING_CURVES = [
  { id: "early", label: "Early bloomer", offset: -3, text: "Peaks early and declines early." },
  { id: "typical", label: "Typical", offset: 0, text: "Peaks at the average age." },
  { id: "late", label: "Late bloomer", offset: 3, text: "Peaks late and lasts." },
  { id: "random", label: "Random", offset: null, text: "Drawn like any player." },
];
