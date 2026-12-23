// Off-ball moves (Ola): before the handler acts each beat, the players without the ball can move: a cut, a relocation, or a move off a screen
// that a teammate sets. Everyone goes one step (to a neighbouring zone) per beat; a longer cut continues over two beats. A player may pass through
// a teammate's zone but may not end the beat in it.

// The zones a player can step to (the same neighbours on both sides of the court).
export const OFF_BALL_NEIGHBOURS = {
  cornerLeft: ["wingLeft", "blockLeft"],
  cornerRight: ["wingRight", "blockRight"],
  wingLeft: ["cornerLeft", "elbowLeft", "top"],
  wingRight: ["cornerRight", "elbowRight", "top"],
  elbowLeft: ["wingLeft", "top", "highPost", "blockLeft"],
  elbowRight: ["wingRight", "top", "highPost", "blockRight"],
  top: ["wingLeft", "wingRight", "elbowLeft", "elbowRight", "highPost"],
  highPost: ["elbowLeft", "elbowRight", "top", "blockLeft", "blockRight", "rim"],
  blockLeft: ["cornerLeft", "elbowLeft", "highPost", "rim"],
  blockRight: ["cornerRight", "elbowRight", "highPost", "rim"],
  rim: ["blockLeft", "blockRight", "highPost"],
};

// A screen counts when the screener stands in a zone next to the mover's start or end zone (the neighbour rule). Its size shrinks with the
// distance (feet) from the screener to the straight path of the mover: full at the path, nothing at REACH.
export const OFF_BALL_SCREEN_REACH_FEET = 14;
// The most moves in one beat (by different players).
export const OFF_BALL_MAX_MOVES_PER_BEAT = 2;
// A move must be worth at least this many expected points (the catch value of the mover after it minus before it, minus the cost).
export const OFF_BALL_MIN_GAIN = 0.03;
export const OFF_BALL_COST = 0.01;
// A move is only logged when his defender is at least this many feet from him afterwards (a move with no effect stays silent).
export const OFF_BALL_LOG_MIN_FEET = 3;
// The temperature of the choice between moves comes from the mover's offBallIQ, like the screener's choice on a pick and roll.
