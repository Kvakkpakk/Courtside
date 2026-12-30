// The inbound (Ola): after a made basket the ball goes in from behind the baseline, and quarters 2 to 4 start with an inbound. The offense chooses between
// three ways (a safe pass to the handler, a quick advance to the handler on the move, a long pass to a runner); the defense has a press setting.
// First guesses, to tune. See docs/planned/match.md (the inbound).

// The press levels of the defense: the chance of losing the ball on the inbound (a steal or a five-second violation) before the option and the passer count,
// how much the defense is stretched when the inbound works (a multiplier added to the feet the option gives), and the energy it costs each defender who
// presses (units of DRAIN_PER_ACTION in staminaConfig.js).
export const INBOUND_PRESS = {
  retreat: { label: "retreat", turnover: 0.004, stretch: 0, drain: 0, foul: 0 },
  ball: { label: "ball pressure", turnover: 0.012, stretch: 0.25, drain: 0.15, foul: 0.01 },
  deny: { label: "deny", turnover: 0.03, stretch: 0.6, drain: 0.3, foul: 0.03 },
  full: { label: "full press", turnover: 0.055, stretch: 1.1, drain: 0.5, foul: 0.06 },
};
export const DEFAULT_PRESS = "retreat";

// A press can foul (the chance per inbound, listed as foul above): a defender on the pressed player. The foul counts for the player and the team; when the
// team is in the bonus (TEAM_FOUL_BONUS in gameConfig.js) the fouled player shoots two free throws and the possession ends, otherwise the ball goes in again.
export const INBOUND_FOUL_FREE_THROWS = 2;

// The three ways to inbound. turnoverScale multiplies the chance of losing the ball; gainFeet is the extra room the receiver gets when it works (the defense has
// not got set); carrySaved is the share of the carry up the court that is saved (the carry costs clock, see entryConfig.js).
export const INBOUND_OPTIONS = {
  safe: { label: "safe", turnoverScale: 1, gainFeet: 0, carrySaved: 0 },
  quick: { label: "quick advance", turnoverScale: 5, gainFeet: 1.5, carrySaved: 0.5 },
  long: { label: "long pass", turnoverScale: 16, gainFeet: 4, carrySaved: 1 },
  // A set play (setPlay: true): only after a timeout (the sideline inbound the team has drawn up). The second receiver screens the handler's defender, which
  // frees the handler: the pass is safer than the plain one and the handler gets room. Nothing sets the timeout yet (see docs/planned/match.md).
  screen: { label: "screen for the handler", turnoverScale: 0.4, gainFeet: 2, carrySaved: 0, setPlay: true },
};

// A defense that retreats is already back, so a quick or long inbound gives this share of its feet against it; a press stretches the defense on top
// of that (INBOUND_PRESS.stretch).
export const INBOUND_OPEN_BASE = 0.3;

// What the choice weighs (points): a foot of room, a share of the carry saved, and the possession lost.
export const INBOUND_POINTS_PER_FOOT = 0.02;
export const INBOUND_POINTS_PER_CARRY = 0.01;
export const INBOUND_TURNOVER_POINTS = 1.2;

// The ratings that move the chance of losing the ball: the passer's passing, the receiver's offBallIQ (getting open). The factor is
// (1 + SCALE - normalizedRating * 2 * SCALE) of each: 1 at the middle rating, higher below it.
export const INBOUND_PASSER_SCALE = 0.6;
export const INBOUND_RECEIVER_SCALE = 0.4;
// The inbounder is the player (not the best ball handler) with the best passing less this share of his ball handling (a big who passes well).
export const INBOUND_HANDLING_SHARE = 0.5;
// The values of the three options differ by a few hundredths of a point, so the choice (pickOption, temperature PICK_TEMPERATURE) sees them times this.
export const INBOUND_VALUE_SCALE = 5;

// The coach chooses the press level (Ola) from what each level does to the offense's best inbound (the points the inbound is worth to it, see inbound.js),
// less what it costs the defense: the energy of each presser (PRESS_POINTS_PER_DRAIN points per unit of drain) and the fouls it risks (PRESS_POINTS_PER_FOUL points
// per unit of foul chance). The level his scheme plays is a little better in his eyes (SCHEME_PRESS_BONUS), and his read is off by PRESS_NOISE_SD times the
// noise scale of his Tactics. A late game that is still open overrides the choice (see winChanceConfig.js).
export const PRESS_POINTS_PER_DRAIN = 0.06;
export const PRESS_POINTS_PER_FOUL = 1.5;
export const SCHEME_PRESS_BONUS = 0.005;
export const PRESS_NOISE_SD = 0.01;
export const PRESSERS = { retreat: 0, ball: 1, deny: 3, full: 5 };
