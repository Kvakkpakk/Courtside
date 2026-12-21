// The Shoot card is always available, but its version follows where the ball handler is.
// name is the card, action is the log text. The key is the shot type of his zone (see zones.js). stats are the stats the shot uses.
export const shootVersions = {
  threePoint: { name: "Three-point shot", action: "shoots a three-pointer", stats: ["threePoint"] },
  midRange: { name: "Mid-range shot", action: "takes a mid-range shot", stats: ["midRange"] },
  inside: { name: "Finish at the rim", action: "goes for the rim", stats: ["layup", "dunk"] },
};
