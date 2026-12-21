// The lowest and highest rating in any given stat
export const MIN_RATING = 25;
export const MAX_RATING = 99;
export const RATING_VARIATION = 15

export const MIN_AGE = 18;
export const MAX_AGE = 40;

// Ages in the starting league follow a bell curve around this age. SPREAD is the width of the bell:
// about two thirds of the players are within one spread of the average.
export const AGE_AVERAGE = 26;
export const AGE_SPREAD = 4;

// Basketball positions
export const positions = ["pg", "sg", "sf", "pf", "c"];

// Every attribute a player can have. The table columns follow this order.
// To add a stat: add it here and give it a number in each position in baseRatings.
export const basketballAttributes = [
  { name: "threePoint", label: "Three-point", abbreviation: "3PT" },
  { name: "midRange", label: "Mid-range", abbreviation: "MID" },
  { name: "offTheDribble", label: "Off the dribble", abbreviation: "OTD" },
  { name: "layup", label: "Layup", abbreviation: "LAY" },
  { name: "dunk", label: "Dunk", abbreviation: "DNK" },
  { name: "hook", label: "Hook", abbreviation: "HOK" },
  { name: "fadeaway", label: "Fadeaway", abbreviation: "FAD" },
  { name: "ballHandling", label: "Ball handling", abbreviation: "BHL" },
  { name: "passing", label: "Passing", abbreviation: "PAS" },
  { name: "offensiveRebounding", label: "Offensive rebounding", abbreviation: "OREB" },
  { name: "defensiveRebounding", label: "Defensive rebounding", abbreviation: "DREB" },
  { name: "perimeterDefense", label: "Perimeter defense", abbreviation: "PD" },
  { name: "interiorDefense", label: "Interior defense", abbreviation: "ID" },
  { name: "passIQ", label: "Pass IQ", abbreviation: "PIQ" },
  { name: "shotIQ", label: "Shot IQ", abbreviation: "SIQ" },
  { name: "defensiveIQ", label: "Defensive IQ", abbreviation: "DIQ" },
  { name: "stamina", label: "Stamina", abbreviation: "STA" },
];

// Just the names, for loops that don't need the labels.
export const basketballAttributeNames = basketballAttributes.map(function (attribute) {
  return attribute.name;
});

// Typical rating for each position. Players get these +/- some random variation.
export const baseRatings = {
  pg: { threePoint: 70, midRange: 66, offTheDribble: 70, layup: 66, dunk: 40, hook: 30, fadeaway: 40, ballHandling: 78, passing: 78, offensiveRebounding: 38, defensiveRebounding: 46, perimeterDefense: 68, interiorDefense: 42, passIQ: 72, shotIQ: 62, defensiveIQ: 60, stamina: 70 },
  sg: { threePoint: 76, midRange: 70, offTheDribble: 68, layup: 64, dunk: 48, hook: 30, fadeaway: 48, ballHandling: 68, passing: 60, offensiveRebounding: 40, defensiveRebounding: 49, perimeterDefense: 66, interiorDefense: 44, passIQ: 58, shotIQ: 64, defensiveIQ: 58, stamina: 70 },
  sf: { threePoint: 66, midRange: 64, offTheDribble: 58, layup: 66, dunk: 58, hook: 38, fadeaway: 50, ballHandling: 58, passing: 56, offensiveRebounding: 52, defensiveRebounding: 58, perimeterDefense: 62, interiorDefense: 54, passIQ: 56, shotIQ: 58, defensiveIQ: 60, stamina: 68 },
  pf: { threePoint: 52, midRange: 62, offTheDribble: 44, layup: 64, dunk: 66, hook: 56, fadeaway: 52, ballHandling: 42, passing: 50, offensiveRebounding: 68, defensiveRebounding: 70, perimeterDefense: 52, interiorDefense: 68, passIQ: 52, shotIQ: 56, defensiveIQ: 62, stamina: 64 },
   c: { threePoint: 40, midRange: 52, offTheDribble: 36, layup: 66, dunk: 74, hook: 68, fadeaway: 44, ballHandling: 36, passing: 46, offensiveRebounding: 76, defensiveRebounding: 80, perimeterDefense: 46, interiorDefense: 76, passIQ: 50, shotIQ: 52, defensiveIQ: 66, stamina: 60 },
};
