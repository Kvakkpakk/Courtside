// What each option of a call does, in a sentence for the call panel (Ola: "I need more info on what each option does"). Plain words, no
// numbers and never how good an option is (that is for the likelihood words, see readConfig.js). Keyed by the type of the option; the
// two gambles have their own text by where they happen ("gamble-ball", "gamble-lane").
export const OPTION_HELP = {
  // The ball handler's pick
  shoot: "Take the shot yourself.",
  drive: "Attack your defender off the dribble. He can stop you, and help may come.",
  isolation: "Go one-on-one against your defender, with some room to work.",
  pickAndRoll: "Use a screen from a teammate. The defense chooses how to cover it.",
  lowPost: "Back your defender down in the post. The defense may send a double.",
  highPost: "Work from the high post: a shot, or a pass to a cutter.",
  pass: "Move the ball to that teammate.",
  // Defense calls
  stay: "Stay with your man.",
  "gamble-ball": "Go for the steal. If you get it, you have the ball. If you miss, the ball handler gets an edge on you.",
  "gamble-lane": "Break on the pass. If you get it, you have the ball. If you miss, the man you left gets more room.",
  double: "Leave your man and send a second defender at the post player. He has less room and loses the ball more often, but the man you left is open for a pass out.",
  scheme: "Cover it the way your team's defense does.",
  drop: "Drop back toward the rim. The ball handler gets room, the roller gets little.",
  hedge: "Show out at the ball handler to slow him, then recover. He gets little room, the roller gets more.",
  switch: "Swap men on the screen. The ball handler gets less room, and the matchups change: the screener's man guards the handler.",
  trap: "Both defenders go at the ball handler. He is pressured, and the roller gets a bit more room.",
  home: "Stay on your man. He gets little room, but you are farther from the paint to help.",
  gap: "Stand a few feet off your man toward the ball and the rim. You are closer to help, and he gets a bit more room on a catch.",
  sag: "Drop off your man toward the paint. You are close to help, and he is open if he gets the ball.",
  crash: "Go for the offensive rebound. You help on the glass, but you are slow back if the other team gets it and runs.",
  retreat: "Get back on defense. You help less on the rebound, and the other team's fast break is less likely.",
  box: "Box out your man and go for the rebound.",
  leak: "Run out for a fast break instead of boxing out. You help less on the rebound, and the outlet pass can be picked off.",
};

// The help text of an option of a prompt, or an empty text.
export function getOptionHelp(prompt, option) {
  const key = option.type === "gamble" ? "gamble-" + prompt.where : option.type;
  return OPTION_HELP[key] === undefined ? "" : OPTION_HELP[key];
}
