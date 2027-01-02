// The handoff. First guesses, to tune after the whole match is stable.

// The level of each zone, from the rim out: the rim, inside (the blocks), mid-range (the elbows and the high post), the three-point line (the wings, the top, the corners).
// A handoff is on when a teammate stands in a zone next to the handler, came from another zone next to him, and his zone is at the handler's level or further out.
export const ZONE_LEVEL = {
  rim: 0,
  blockLeft: 1, blockRight: 1,
  elbowLeft: 2, elbowRight: 2, highPost: 2,
  wingLeft: 3, wingRight: 3, top: 3, cornerLeft: 3, cornerRight: 3,
};

// The risk of losing the ball in the exchange, once for the giver and once for the receiver (each against his own defender): this base through getBallLossChance (data/match3/dribbleActionConfig.js): the handler's handle and his defender's hands.
export const HANDOFF_TURNOVER_BASE = 0.02;

// The giver walks with the ball to the tile beside the receiver on his defender's side; further than this many hexes away, no handoff (as far as the off-ball screener walks, OFF_BEAT_SCREEN_WALK_HEXES).
export const HANDOFF_WALK_HEXES = 8;
