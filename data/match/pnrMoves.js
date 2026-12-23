// Where a screener can go on a pick and roll (Ola): at most one step, to the next zone.
// A roll goes to a neighbouring zone closer to the rim, always toward the rim (no sideways roll). A pop goes to a neighbouring zone level with
// him or farther out, so he can also go sideways (to an elbow, for example), or he stays where he is. A screener with no zone to roll to
// cannot roll (he pops). The choice between the variants is the screener's own: a noisy pick by value, with the noise tied to his offBallIQ.
// A slip (leaving before the screen is set) is a later, separate option.
export const ROLL_STEPS = {
  top: ["highPost"],
  wingLeft: ["blockLeft"],
  wingRight: ["blockRight"],
  elbowLeft: ["blockLeft"],
  elbowRight: ["blockRight"],
  highPost: ["rim"],
  blockLeft: ["rim"],
  blockRight: ["rim"],
  cornerLeft: [],
  cornerRight: [],
  rim: [],
};
export const POP_STEPS = {
  top: ["wingLeft", "wingRight", "elbowLeft", "elbowRight"],
  wingLeft: ["top", "cornerLeft", "elbowLeft"],
  wingRight: ["top", "cornerRight", "elbowRight"],
  elbowLeft: ["wingLeft", "highPost", "top"],
  elbowRight: ["wingRight", "highPost", "top"],
  highPost: ["elbowLeft", "elbowRight", "top"],
  blockLeft: ["elbowLeft"],
  blockRight: ["elbowRight"],
  cornerLeft: ["wingLeft"],
  cornerRight: ["wingRight"],
  rim: ["blockLeft", "blockRight"],
};

// The screener's noise (see PICK_TEMPERATURE in outcomeConfig.js): his offBallIQ sets the temperature of the pick between his variants like
// onBallIQ does for the handler: factor exp(-(offBallIQ - reference) * per point), kept between the limits.
export const SCREENER_IQ_REFERENCE_RATING = 60;
export const SCREENER_TEMPERATURE_PER_IQ = 0.02;
export const SCREENER_TEMPERATURE_MIN_FACTOR = 0.3;
export const SCREENER_TEMPERATURE_MAX_FACTOR = 3;
