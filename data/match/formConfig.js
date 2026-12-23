// Form in a game (Ola): how hot or cold a player is right now, only for the look of the game (the face, the glow, the ice). It does NOT touch the shot
// odds. A later "morale" (the long-term one, over the season) may; this one is the in-game form and starts at 0 for everyone every game.
// First guesses, to tune. See docs/planned/match.md (Form, hot and cold).

// What each play does to the form of the player who made it: positive for a good play, negative for a bad one. Misses weigh more than makes,
// so a few misses in a row already show as going cold. A play that is not listed does nothing.
export const FORM_GOOD = {
  madeThree: 1.0,
  madeShot: 0.7,
  madeFreeThrows: 0.2,
  assist: 0.3,
  steal: 0.6,
  block: 0.6,
  offensiveRebound: 0.3,
  posterizer: 0.5,
  defensiveRebound: 0.25,
  drawnFoul: 0.4,
  beatDefender: 0.4,
  stoppedDrive: 0.4,
};
export const FORM_BAD = {
  missedThree: 1.0,
  missedShot: 0.9,
  missedFreeThrows: 0.5,
  turnover: 1.2,
  blockedShot: 0.8,
  posterized: 0.8,
  beaten: 0.5,
  stoppedOnDrive: 0.4,
  failedGamble: 0.7,
};

// Any play that improves the offense's situation counts (Ola), not only the ones that end in a result: an isolation, post-up or pick and roll
// that leaves the defender at least SEPARATION_MIN_FEET behind (the "gain" of the event) is good for the player who made it and bad for his
// defender, by SEPARATION_FORM_PER_FOOT for each foot, up to SEPARATION_FORM_MAX.
export const SEPARATION_MIN_FEET = 3;
export const SEPARATION_FORM_PER_FOOT = 0.1;
export const SEPARATION_FORM_MAX = 0.6;
// The screener of a pick and roll that gets the handler this much separation gets this share of the same form (his screen did it).
export const SCREENER_FORM_SHARE = 0.5;

// Streak emphasis: only a streak shows. Each play in the same direction as the one before counts STREAK_BONUS more than the last (a play
// after a streak of 3 counts 1 + 3 * STREAK_BONUS times its value), up to STREAK_MAX_MULTIPLIER; a play in the other direction ends the streak and
// takes back OPPOSITE_KEEP of the form (the rest is kept).
export const STREAK_BONUS = 0.35;
export const STREAK_MAX_MULTIPLIER = 2.5;
export const OPPOSITE_KEEP = 0.4;

// The form fades toward 0 with every possession of the game that passes (own team or not): form *= FORM_DECAY_PER_POSSESSION.
export const FORM_DECAY_PER_POSSESSION = 0.93;

// Heat level from the form (the avatar's heat: -2 frozen to 2 on fire). The level is the highest one the form reaches, in order.
export const HEAT_LEVELS = [
  { level: 2, atLeast: 4.2 },
  { level: 1, atLeast: 2.2 },
  { level: -1, atMost: -2.0 },
  { level: -2, atMost: -4.0 },
];
export const HEAT_WORDS = { "-2": "frozen", "-1": "cold", 0: "", 1: "hot", 2: "on fire" };

// Expressions (see EXPRESSION_PARTS in js/shared/avatarExpressions.js). The play a player just made or suffered puts an expression on him for
// EXPRESSION_POSSESSIONS possessions (this possession and the one before). The first rule that fits is used; "good look" means a shot with at
// least GOOD_LOOK_CHANCE to go in. No rule: no event expression, then he is gassed under GASSED_ENERGY, then hot or cold if he is, else his own default.
export const EXPRESSION_POSSESSIONS = 1;
export const GOOD_LOOK_CHANCE = 0.5;
export const GASSED_ENERGY = 66;
export const EXPRESSION_BY_EVENT = {
  madeThree: "celebrating",
  posterizer: "celebrating",
  madeShot: "smug",
  assist: "laughing",
  steal: "smug",
  block: "smug",
  fouledMiss: "hurt",
  missedGoodLook: "frustrated",
  missedShot: "neutral",
  turnover: "frustrated",
  blockedShot: "disbelief",
  posterized: "shocked",
  missedFreeThrows: "frustrated",
  beaten: "frustrated",
  stoppedDrive: "smug",
  failedGamble: "frustrated",
};

// How many possessions a player who was made to do what he does not want (see the coach settings in docs/planned/match.md) keeps the frustrated face.
export const ANNOYED_POSSESSIONS = 12;
