// The lowest and highest rating in any given stat
export const MIN_RATING = 25;
export const MAX_RATING = 99;
export const RATING_VARIATION = 15;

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
// agingType decides how fast the stat declines with age: "athletic", "skill" or "iq" (see developmentConfig.js).
export const basketballAttributes = [
  { name: "threePoint", label: "Three-point", abbreviation: "3PT", agingType: "skill" },
  { name: "midRange", label: "Mid-range", abbreviation: "MID", agingType: "skill" },
  { name: "offTheDribble", label: "Off the dribble", abbreviation: "OTD", agingType: "athletic" },
  { name: "layup", label: "Layup", abbreviation: "LAY", agingType: "athletic" },
  { name: "dunk", label: "Dunk", abbreviation: "DNK", agingType: "athletic" },
  { name: "hook", label: "Hook", abbreviation: "HOK", agingType: "skill" },
  { name: "fadeaway", label: "Fadeaway", abbreviation: "FAD", agingType: "skill" },
  { name: "ballHandling", label: "Ball handling", abbreviation: "BHL", agingType: "skill" },
  { name: "passing", label: "Passing", abbreviation: "PAS", agingType: "skill" },
  { name: "offensiveRebounding", label: "Offensive rebounding", abbreviation: "OREB", agingType: "skill" },
  { name: "defensiveRebounding", label: "Defensive rebounding", abbreviation: "DREB", agingType: "skill" },
  { name: "perimeterDefense", label: "Perimeter defense", abbreviation: "PD", agingType: "athletic" },
  { name: "interiorDefense", label: "Interior defense", abbreviation: "ID", agingType: "skill" },
  { name: "passIQ", label: "Pass IQ", abbreviation: "PIQ", agingType: "iq" },
  { name: "shotIQ", label: "Shot IQ", abbreviation: "SIQ", agingType: "iq" },
  { name: "defensiveIQ", label: "Defensive IQ", abbreviation: "DIQ", agingType: "iq" },
  // Reading where to drift, when to cut and screen, and finding open spots without the ball.
  { name: "offBallIQ", label: "Off-ball IQ", abbreviation: "OIQ", agingType: "iq" },
  { name: "stamina", label: "Stamina", abbreviation: "STA", agingType: "athletic" },
  { name: "strength", label: "Strength", abbreviation: "STR", agingType: "athletic" },
  { name: "speed", label: "Speed", abbreviation: "SPD", agingType: "athletic" },
  // The first step and the lateral change in one stat.
  { name: "lateralQuickness", label: "Lateral quickness", abbreviation: "LQ", agingType: "athletic" },
  // How well a defender gets through a screen and stays attached to his man (over the top, fighting through).
  { name: "screenNavigation", label: "Screen navigation", abbreviation: "SNV", agingType: "skill" },
];

// Just the names, for loops that don't need the labels.
export const basketballAttributeNames = basketballAttributes.map(function (attribute) {
  return attribute.name;
});

// Typical peak rating for each position. Players get these +/- some random variation.
// Every stat is scaled so its highest base (over the five positions) is 74. That makes every stat top out
// in the high 80s, with the variation, as three-point does. A rare outlier can go a few points higher.
export const baseRatings = {
  pg: { threePoint: 68, midRange: 70, offTheDribble: 74, layup: 74, dunk: 40, hook: 33, fadeaway: 57, ballHandling: 74, passing: 74, offensiveRebounding: 37, defensiveRebounding: 43, perimeterDefense: 74, interiorDefense: 41, passIQ: 74, shotIQ: 72, defensiveIQ: 67, stamina: 74, strength: 40, speed: 74, lateralQuickness: 74, offBallIQ: 73, screenNavigation: 66 },
  sg: { threePoint: 74, midRange: 74, offTheDribble: 72, layup: 72, dunk: 48, hook: 33, fadeaway: 68, ballHandling: 65, passing: 57, offensiveRebounding: 39, defensiveRebounding: 45, perimeterDefense: 72, interiorDefense: 43, passIQ: 60, shotIQ: 74, defensiveIQ: 65, stamina: 74, strength: 46, speed: 72, lateralQuickness: 72, offBallIQ: 67, screenNavigation: 66 },
  sf: { threePoint: 64, midRange: 68, offTheDribble: 61, layup: 74, dunk: 58, hook: 41, fadeaway: 71, ballHandling: 55, passing: 53, offensiveRebounding: 51, defensiveRebounding: 54, perimeterDefense: 67, interiorDefense: 53, passIQ: 58, shotIQ: 67, defensiveIQ: 67, stamina: 72, strength: 58, speed: 66, lateralQuickness: 66, offBallIQ: 62, screenNavigation: 62 },
  pf: { threePoint: 51, midRange: 66, offTheDribble: 47, layup: 72, dunk: 66, hook: 61, fadeaway: 74, ballHandling: 40, passing: 47, offensiveRebounding: 66, defensiveRebounding: 65, perimeterDefense: 57, interiorDefense: 66, passIQ: 53, shotIQ: 65, defensiveIQ: 70, stamina: 68, strength: 70, speed: 56, lateralQuickness: 56, offBallIQ: 59, screenNavigation: 52 },
   c: { threePoint: 39, midRange: 55, offTheDribble: 38, layup: 74, dunk: 74, hook: 74, fadeaway: 63, ballHandling: 34, passing: 44, offensiveRebounding: 74, defensiveRebounding: 74, perimeterDefense: 50, interiorDefense: 74, passIQ: 51, shotIQ: 60, defensiveIQ: 74, stamina: 63, strength: 74, speed: 48, lateralQuickness: 46, offBallIQ: 56, screenNavigation: 44 },
};
