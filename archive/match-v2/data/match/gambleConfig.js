// The steal gamble (Ola). A defender can gamble for the ball: on the ball handler (a lunge at the dribble) or in a passing lane. All
// numbers are first guesses, to tune. See docs/planned/match.md.
//   maxStealChance    the steal chance of an average defender who is right on his man (or on the lane); the chance fades in a straight
//                     line to 0 at closeFeet, and is scaled by his hands (on the ball) or passingLanes (in a lane), and the scheme's turnoverScale
//   stealValuePoints  what a steal is worth to the defense in points (the turnover and the break that can follow)
//   offsetCostPoints  what a failed gamble on the ball costs in points when the defender recovers like an average player
//                     (a sideways offset, which the handler's next drive reads)
//   laneMinCostPoints the least a failed gamble in a lane costs (leaving his man and the help scramble always cost something, even when his man is
//                     already open)
//   noiseScale        the defender's read of the gamble has the matchup noise (see matchupConfig.js) times this (the values here are small)
//   baseOutFeet       how many feet out of position a failed gamble leaves an average defender (an offset on the ball,
//                     extra openness for his man in a lane). A quick defender recovers faster and ends up less out, a slow one more:
//                     the race model times the lunge (the farther he is from his man the farther he lunges) against an average player,
//                     and the ratio is kept between outFactorMin and outFactorMax
//   laneMaxFeet       a defender farther than this from the passing lane does not gamble on the pass
export const GAMBLE = {
  maxStealChance: 0.14,
  closeFeet: 7,
  stealValuePoints: 1,
  offsetCostPoints: 0.3,
  noiseScale: 0.3,
  laneMinCostPoints: 0.2,
  baseOutFeet: 3,
  minLungeFeet: 2,
  outFactorMin: 0.5,
  outFactorMax: 1.8,
  laneMaxFeet: 8,
  maxStealChanceCap: 0.5,
};
export const GAMBLE_REFERENCE_PLAYER = { speed: 55, lateralQuickness: 55 };

// How a missed gamble is described in the play by play, by how far it left the defender out of position (feet, see getGambleOutFeet):
// under SMALL_FEET a step, under BIG_FEET out of position, above that badly out of position (and for a lane gamble, the man he left
// gets more room, open, or wide open).
export const GAMBLE_MISS_WORDS = { smallFeet: 2.5, bigFeet: 4 };
