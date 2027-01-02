// The words of the prompts of a match3 game page (js/log3/promptText.js): titles, option names, and the likelihood bands (a chance read as a word). The bands are those of
// data/match/readConfig.js LIKELIHOOD_BANDS (provisional, docs/planned/questions.md).
export const PROMPT_TITLES = {
  pick: "You have the ball",
  offBall: "Move off the ball",
  screener: "You set the screen: what next?",
  inbound: "Inbound pass",
  deny: "Deny the pass?",
  coverage: "How do you cover the screen?",
  help: "Help on the drive?",
  rebound: "Rebound call",
};

export const OPTION_LABELS = {
  stay: "Stay",
  bringUp: "Bring the ball up",
  go: "Go: run the play",
  wait: "Wait",
  deny: "Deny the pass",
  crash: "Crash the boards",
  retreat: "Retreat on defense",
  box: "Box out",
  leak: "Leak out",
  help: "Help",
  cover: "Stay with your man",
  over: "Over the screen",
  under: "Under the screen",
  switch: "Switch",
  safe: "Safe inbound",
  quick: "Quick inbound",
  roll: "Roll to the basket",
  pop: "Pop out",
  slip: "Slip the screen",
  "highPost:playmaking": "Read the floor from the high post",
  "lowPost:enter": "Post up",
  "lowPost:stay": "Back him down, hold the spot",
  "lowPost:follow": "Back him down, follow him in",
};

export const SHOT_NAMES = { three: "Three-pointer", mid: "Mid-range jumper", rim: "Shot at the rim", post: "Post shot", hook: "Hook shot", fadeaway: "Fadeaway" };
export const SIDE_NAMES = { left: "left", center: "middle", right: "right" };

export const LIKELIHOOD_BANDS = {
  shoot: { labels: ["Bad look", "Tough", "Fair", "Good look", "Great look"], limits: [0.27, 0.34, 0.41, 0.48] },
  pass: { labels: ["Dangerous", "Risky", "Tight", "Clean", "Easy"], limits: [0.86, 0.89, 0.905, 0.92] },
  drive: { labels: ["Walled off", "Tough", "Even", "Advantage", "Blow-by"], limits: [0.3, 0.6, 0.8, 0.9] },
};
