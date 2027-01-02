// Every playtype a player can have in his loadout.
// type: "onBall" playtypes become cards in a match. "passive" ones give a bonus when the player is off the ball.
// stats: which stats make a player a good fit, with weights that add up to 1. "height" means the height rating.
// zones (on-ball cards only, optional): the zones where the ball handler can run the card. Without it any zone works.
export const playtypes = {
  isolation: {
    label: "Isolation",
    abbreviation: "ISO",
    type: "onBall",
    stats: { offTheDribble: 0.35, ballHandling: 0.35, layup: 0.15, midRange: 0.15 },
  },
  pickAndRoll: {
    label: "Pick and roll",
    abbreviation: "PNR",
    type: "onBall",
    stats: { ballHandling: 0.3, passing: 0.25, offTheDribble: 0.2, passIQ: 0.15, midRange: 0.1 },
  },
  lowPost: {
    label: "Low post",
    abbreviation: "POST",
    type: "onBall",
    stats: { hook: 0.35, fadeaway: 0.25, layup: 0.2, dunk: 0.2 },
    zones: ["blockLeft", "blockRight", "rim"],
  },
  // The hub: a big at the high post or an elbow who faces up, or reads the floor and finds a cutter.
  highPost: {
    label: "High post",
    abbreviation: "HPOST",
    type: "onBall",
    stats: { passing: 0.25, passIQ: 0.2, midRange: 0.2, postControl: 0.2, strength: 0.15 },
    zones: ["highPost", "elbowLeft", "elbowRight"],
  },
  // The step-back: a creator's move that steps straight back from the defender for separation. Run from the top, the wings, the elbows, and the high post; from an elbow or the high post only when nobody on his team stands in the zone behind him (BEHIND_ZONE in data/match3/stepbackConfig.js).
  stepback: {
    label: "Step-back",
    abbreviation: "STEP",
    type: "onBall",
    stats: { ballHandling: 0.3, offTheDribble: 0.3, lateralQuickness: 0.2, midRange: 0.1, threePoint: 0.1 },
    zones: ["top", "wingLeft", "wingRight", "elbowLeft", "elbowRight", "highPost"],
  },
  spotUp: {
    label: "Spot-up",
    abbreviation: "SPOT",
    type: "passive",
    stats: { threePoint: 0.7, onBallIQ: 0.3 },
  },
  // Hitting shots with a hand in his face: the contest costs him less.
  contestedShooter: {
    label: "Contested shooter",
    abbreviation: "CTS",
    type: "passive",
    stats: { threePoint: 0.4, midRange: 0.3, onBallIQ: 0.3 },
  },
  cornerSpecialist: {
    label: "Corner specialist",
    abbreviation: "CORN",
    type: "passive",
    stats: { threePoint: 0.7, offBallIQ: 0.15, onBallIQ: 0.15 },
  },
  cutter: {
    label: "Cutter",
    abbreviation: "CUT",
    type: "passive",
    stats: { layup: 0.3, dunk: 0.3, onBallIQ: 0.2, stamina: 0.2 },
  },
  screener: {
    label: "Screener",
    abbreviation: "SCR",
    type: "passive",
    stats: { strength: 0.45, height: 0.3, offBallIQ: 0.25 },
  },
  roller: {
    label: "Roller",
    abbreviation: "ROLL",
    type: "passive",
    stats: { dunk: 0.4, layup: 0.3, offensiveRebounding: 0.15, stamina: 0.15 },
  },
  popper: {
    label: "Popper",
    abbreviation: "POP",
    type: "passive",
    stats: { threePoint: 0.4, midRange: 0.4, onBallIQ: 0.2 },
  },
  offScreenShooter: {
    label: "Off-screen shooter",
    abbreviation: "OFFS",
    type: "passive",
    stats: { threePoint: 0.5, midRange: 0.3, stamina: 0.2 },
  },
  // The three cards added where the offence was thin: the mid-range game, drawing fouls, and finishing lobs and cuts at the rim.
  midrangeAssassin: {
    label: "Mid-range assassin",
    abbreviation: "MID",
    type: "passive",
    stats: { midRange: 0.6, fadeaway: 0.2, offTheDribble: 0.2 },
  },
  foulMagnet: {
    label: "Foul magnet",
    abbreviation: "FOUL",
    type: "passive",
    stats: { foulDrawing: 0.4, offTheDribble: 0.3, layup: 0.3 },
  },
  lobFinisher: {
    label: "Lob finisher",
    abbreviation: "LOB",
    type: "passive",
    stats: { dunk: 0.5, vertical: 0.3, offBallIQ: 0.2 },
  },
  dimer: {
    label: "Dimer",
    abbreviation: "DIME",
    type: "passive",
    stats: { passing: 0.45, passIQ: 0.35, onBallIQ: 0.2 },
  },
  transitionPasser: {
    label: "Transition passer",
    abbreviation: "TPAS",
    type: "passive",
    stats: { passing: 0.4, passIQ: 0.25, speed: 0.2, ballHandling: 0.15 },
  },
  transitionRunner: {
    label: "Transition runner",
    abbreviation: "TRAN",
    type: "passive",
    stats: { stamina: 0.4, layup: 0.25, ballHandling: 0.2, dunk: 0.15 },
  },
};

// Just the ids, for loops.
export const playtypeIds = Object.keys(playtypes);
