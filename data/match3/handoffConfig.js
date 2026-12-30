// The handoff (27 Dec, Ola's design; docs/planned/engine-v3-design.md "Handoff"). First guesses, to tune after the whole match is stable.

// The level of each zone, from the rim out: the rim, inside (the blocks), mid-range (the elbows and the high post), the three-point line (the wings, the top, the corners).
// A handoff is on when a teammate stands in a zone next to the handler, came from another zone next to him, and his zone is at the handler's level or further out.
export const ZONE_LEVEL = {
  rim: 0,
  blockLeft: 1, blockRight: 1,
  elbowLeft: 2, elbowRight: 2, highPost: 2,
  wingLeft: 3, wingRight: 3, top: 3, cornerLeft: 3, cornerRight: 3,
};

// The exchange takes this many units; the receiver runs on this far from the handler, away from him, with the ball (the handler's body is the screen).
export const HANDOFF_UNITS = 2;
export const HANDOFF_RUN_FEET = 4;

// The risk of losing the ball in the exchange: this base through getBallLossChance (data/match3/dribbleActionConfig.js): the handler's handle and his defender's hands.
export const HANDOFF_TURNOVER_BASE = 0.02;
