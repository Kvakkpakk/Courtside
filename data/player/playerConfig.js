// The lowest and highest rating in any given stat
export const MIN_RATING = 25;
export const MAX_RATING = 99;
export const RATING_VARIATION = 15;
// How closely a player's free throw ceiling follows his shooting (three-point and mid-range): 0 is independent, 1 the same. A first guess, 0.6 (a good shooter is usually good at the line,
// and not always).
export const FREE_THROW_SHOOTING_TIE = 0.6;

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
  { name: "offTheDribble", label: "Pull-up", abbreviation: "PUL", agingType: "athletic" },
  { name: "layup", label: "Layup", abbreviation: "LAY", agingType: "athletic" },
  { name: "dunk", label: "Dunk", abbreviation: "DNK", agingType: "athletic" },
  { name: "hook", label: "Hook", abbreviation: "HOK", agingType: "skill" },
  { name: "fadeaway", label: "Fadeaway", abbreviation: "FAD", agingType: "skill" },
  // The free throw: its own stat (decided 25 Dec), so a good shooter can be bad at the line and the other way round. Ceilings follow the shooting by FREE_THROW_SHOOTING_TIE.
  { name: "freeThrow", label: "Free throw", abbreviation: "FT", agingType: "skill" },
  { name: "ballHandling", label: "Ball handling", abbreviation: "BHL", agingType: "skill" },
  { name: "passing", label: "Passing", abbreviation: "PAS", agingType: "skill" },
  { name: "offensiveRebounding", label: "Offensive rebounding", abbreviation: "OREB", agingType: "skill" },
  { name: "defensiveRebounding", label: "Defensive rebounding", abbreviation: "DREB", agingType: "skill" },
  { name: "perimeterDefense", label: "Perimeter defense", abbreviation: "PD", agingType: "athletic" },
  // Defending a post-up: holding position and keeping the post player off his spot (works with strength).
  { name: "postDefense", label: "Post defense", abbreviation: "PSD", agingType: "skill" },
  // Protecting the rim: standing in the paint, contesting and blocking shots at the rim.
  { name: "rimProtection", label: "Rim protection", abbreviation: "RIM", agingType: "skill" },
  { name: "passIQ", label: "Pass IQ", abbreviation: "PIQ", agingType: "iq" },
  { name: "onBallIQ", label: "On-ball IQ", abbreviation: "ONI", agingType: "iq" },
  { name: "defensiveIQ", label: "Defensive IQ", abbreviation: "DIQ", agingType: "iq" },
  // Reading where to drift, when to cut and screen, and finding open spots without the ball.
  { name: "offBallIQ", label: "Off-ball IQ", abbreviation: "OFI", agingType: "iq" },
  { name: "stamina", label: "Stamina", abbreviation: "STA", agingType: "athletic" },
  { name: "strength", label: "Strength", abbreviation: "STR", agingType: "athletic" },
  { name: "speed", label: "Speed", abbreviation: "SPD", agingType: "athletic" },
  // The first step and the lateral change in one stat.
  { name: "lateralQuickness", label: "Lateral quickness", abbreviation: "LQ", agingType: "athletic" },
  // Jumping: how high and how fast he gets off the floor. Used for the tip-off (with height and offensive rebounding); other uses later.
  { name: "vertical", label: "Vertical", abbreviation: "VRT", agingType: "athletic" },
  // How well a defender gets through a screen and stays attached to his man (over the top, fighting through).
  { name: "screenNavigation", label: "Screen navigation", abbreviation: "SNV", agingType: "skill" },
  // Handling the ball with his back to the basket: the post-up's footwork, balance and moves against a defender on his back.
  { name: "postControl", label: "Post control", abbreviation: "POC", agingType: "skill" },
  // Taking the ball from the man he guards: pokes, strips and pickpocketing on the dribble. Used for turnovers on dribble actions.
  { name: "hands", label: "On-ball steal", abbreviation: "OBS", agingType: "athletic" },
  // Interception: reading and jumping the passing lanes, anticipating a pass and getting a hand on it. Used for turnovers on passes.
  { name: "passingLanes", label: "Interception", abbreviation: "INT", agingType: "skill" },
  // Swatting a shot: timing and length around the shot. Used for blocked shots (rim protection is the contest, this is the swat).
  { name: "block", label: "Block", abbreviation: "BLK", agingType: "athletic" },
];

// Just the names, for loops that don't need the labels.
export const basketballAttributeNames = basketballAttributes.map(function (attribute) {
  return attribute.name;
});

// Typical peak rating for each position, written with the highest base of most stats at 74 (the table below).
// Players get these +/- some random variation.
const rawBaseRatings = {
  pg: { threePoint: 68, midRange: 70, offTheDribble: 74, layup: 74, dunk: 40, hook: 33, fadeaway: 57, freeThrow: 70, ballHandling: 74, passing: 74, offensiveRebounding: 37, defensiveRebounding: 43, perimeterDefense: 74, postDefense: 35, rimProtection: 25, passIQ: 74, onBallIQ: 72, defensiveIQ: 67, stamina: 74, strength: 40, speed: 74, lateralQuickness: 74, vertical: 66, offBallIQ: 73, screenNavigation: 66, postControl: 35, hands: 74, passingLanes: 68, block: 24 },
  sg: { threePoint: 74, midRange: 74, offTheDribble: 72, layup: 72, dunk: 48, hook: 33, fadeaway: 68, freeThrow: 74, ballHandling: 65, passing: 57, offensiveRebounding: 39, defensiveRebounding: 45, perimeterDefense: 72, postDefense: 38, rimProtection: 28, passIQ: 60, onBallIQ: 74, defensiveIQ: 65, stamina: 74, strength: 46, speed: 72, lateralQuickness: 72, vertical: 74, offBallIQ: 67, screenNavigation: 66, postControl: 40, hands: 71, passingLanes: 74, block: 30 },
  sf: { threePoint: 64, midRange: 68, offTheDribble: 61, layup: 74, dunk: 58, hook: 41, fadeaway: 71, freeThrow: 68, ballHandling: 55, passing: 53, offensiveRebounding: 51, defensiveRebounding: 54, perimeterDefense: 67, postDefense: 50, rimProtection: 42, passIQ: 58, onBallIQ: 67, defensiveIQ: 67, stamina: 72, strength: 58, speed: 66, lateralQuickness: 66, vertical: 72, offBallIQ: 62, screenNavigation: 62, postControl: 50, hands: 62, passingLanes: 72, block: 46 },
  pf: { threePoint: 51, midRange: 66, offTheDribble: 47, layup: 72, dunk: 66, hook: 61, fadeaway: 74, freeThrow: 60, ballHandling: 40, passing: 47, offensiveRebounding: 66, defensiveRebounding: 65, perimeterDefense: 57, postDefense: 66, rimProtection: 62, passIQ: 53, onBallIQ: 65, defensiveIQ: 70, stamina: 68, strength: 70, speed: 56, lateralQuickness: 56, vertical: 66, offBallIQ: 59, screenNavigation: 52, postControl: 64, hands: 45, passingLanes: 55, block: 62 },
   c: { threePoint: 39, midRange: 55, offTheDribble: 38, layup: 74, dunk: 74, hook: 74, fadeaway: 63, freeThrow: 50, ballHandling: 34, passing: 44, offensiveRebounding: 74, defensiveRebounding: 74, perimeterDefense: 50, postDefense: 74, rimProtection: 74, passIQ: 51, onBallIQ: 60, defensiveIQ: 74, stamina: 63, strength: 74, speed: 48, lateralQuickness: 46, vertical: 58, offBallIQ: 56, screenNavigation: 44, postControl: 72, hands: 38, passingLanes: 46, block: 74 },
};

// Every stat is scaled on its own so the highest base of that stat (over the five positions) is BASE_TOP_RATING. That is what sets how
// high the best players of a league get: the best of a stat should be around 85-90 (the scale is 25-99, a Curry-level shooter is about
// 90), and nobody is perfect. A rare outlier can go a few points higher. The table above is just the shape between the positions.
export const BASE_TOP_RATING = 78;
export const baseRatings = {};
for (const position of Object.keys(rawBaseRatings)) {
  baseRatings[position] = {};
}
for (const name of Object.keys(rawBaseRatings.pg)) {
  const highest = Math.max(...Object.keys(rawBaseRatings).map(function (position) {
    return rawBaseRatings[position][name];
  }));
  for (const position of Object.keys(rawBaseRatings)) {
    baseRatings[position][name] = Math.round(rawBaseRatings[position][name] * BASE_TOP_RATING / highest);
  }
}
