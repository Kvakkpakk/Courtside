// Off-ball moves: before the handler acts each beat, the players without the ball can move: a cut, a relocation, or a move off a screen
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

// The temperature of the choice between moves comes from the mover's offBallIQ, like the screener's choice on a pick and roll.
