// How rich an owner is (Ola, 24 Dec): a level from 1 to 5, drawn when the owner is made (weights), kept for life. It is not the financial trait (how much he cares about money);
// it is how much he has. Built effects: a richer owner sells less (sellMult), is more patient with a bad finish (patienceBonus, points on the patience trait, 0 to 100), and
// can outbid for a good team (buyBonus). Shown in the team preview and the news about a sale.
export const WEALTH_LEVELS = [
  { level: 1, label: "comfortable", weight: 30, sellMult: 1.2, patienceBonus: 0, buyBonus: 0 },
  { level: 2, label: "wealthy", weight: 30, sellMult: 1, patienceBonus: 6, buyBonus: 0.03 },
  { level: 3, label: "rich", weight: 22, sellMult: 0.75, patienceBonus: 12, buyBonus: 0.06 },
  { level: 4, label: "tycoon", weight: 13, sellMult: 0.5, patienceBonus: 20, buyBonus: 0.1 },
  { level: 5, label: "magnate", weight: 5, sellMult: 0.3, patienceBonus: 30, buyBonus: 0.15 },
];
// An owner made before wealth existed is treated as this level.
export const DEFAULT_WEALTH = 2;
