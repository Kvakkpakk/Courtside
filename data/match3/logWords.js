// The words of the match3 play-by-play (js/log3/): shot kinds, foul causes, hardness, timeout, substitution and turnover causes. One place for the text, so a line can be
// reworded without touching the code that picks it.

export const BLOCKED_SHOT_WORDS = { three: "three-pointer", mid: "jumper", rim: "shot at the rim", post: "shot from the post" };
export const SHOT_WORDS = { three: "a three-pointer", mid: "a mid-range jumper", rim: "at the rim", post: "from the post" };

// Where the foul happened and how it reads: {fouler} and {victim} are filled with the short names.
export const FOUL_WORDS = {
  reach: "{fouler} reaches in and fouls {victim}",
  lane: "{fouler} fouls {victim} in the passing lane",
  hold: "{fouler} holds {victim} off the ball",
  press: "{fouler} fouls {victim} on the inbound, pressing",
  charge: "{fouler} runs over {victim} for an offensive foul",
  boards: "{fouler} fouls {victim} on the boards",
  boardsOffensive: "{fouler} commits an offensive foul against {victim} on the boards",
  screen: "{fouler} sets an illegal screen on {victim}",
  shot: "{fouler} fouls {victim}",
};

// By the judged level (what the crew called), as an extra sentence.
export const HARDNESS_WORDS = { 1: " A hard foul.", 2: " A flagrant foul.", 3: " A flagrant foul, and he is ejected." };

export const TIMEOUT_WORDS = { rest: ": the five needs a rest.", regroup: ": the defense needs to regroup.", setPlay: ": the inbound is drawn up.", changes: ": the coach wants changes.", asked: ": the coach calls it." };

export const SUBSTITUTION_WORDS = { injury: ", who is hurt.", ejected: ", who is ejected.", foulOut: ", who has fouled out.", foulTrouble: ", who is in foul trouble.", energy: ", who needs a rest.", capped: ", who has played his limit.", coach: ", the coach's change." };

export const TURNOVER_WORDS = {
  badPass: " throws the ball away.",
  outOfBounds: " throws the ball out of bounds.",
  carryLost: " loses the ball on the way up.",
  dribbleLost: " loses his dribble.",
  fiveSecond: " cannot get the ball in within five seconds.",
  offensiveFoul: " turns the ball over with the foul.",
  default: " turns the ball over.",
};

export const POSSESSION_START_WORDS = { tip: "", periodStart: "" };

export const STAYS_WORDS = { noPlayers: "No one can replace him, so he stays in." };
export const TECHNICAL_WORDS = { noPlayers: "Technical foul: the team has no one left to put in." };

export const INJURY_WORDS = { severe: " is hurt and cannot go on.", default: " is hurt, and is not the same for the rest of the game." };
export const SETTING_WORDS = { drift: ["stay put", "move less off the ball", "move as he does", "move more off the ball", "roam"], screening: ["never screen", "screen less", "screen as he does", "screen more", "screen a lot"], shooting: ["shoot much less", "shoot less", "shoot as he does", "shoot more", "shoot much more"] };
