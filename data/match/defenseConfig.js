// The default defense: man-to-man. Each defender stands in the zone of the player he guards.
// A defender whose man is a poor shooter standing on the three-point line sags off him
// toward the basket (the zone in SAG_ZONES). The ball handler is never sagged off.
// A defensive scheme will be able to override these later.

// A man with a three-point rating below this has his defender sag.
export const SAG_THREE_POINT_BELOW = 50;

// Where a defender sags to, by the zone his man stands in. Zones that are missing never sag.
export const SAG_ZONES = {
  cornerLeft: "blockLeft",
  cornerRight: "blockRight",
  wingLeft: "blockLeft",
  wingRight: "blockRight",
  top: "highPost",
};

// How far a defender can move toward where he should be during one action, in feet.
// A sagged defender whose man gets the ball needs more than one action to recover from deep in the paint,
// so the catch is open. Defender quality (perimeterDefense, defensiveIQ) can scale this later.
export const DEFENDER_SPEED_FEET = 12;

// Text on the match page for a defender who is not on his man.
// He is off his man when he is at least DEFENDER_OFF_MAN_FEET away. Sagging means he is staying off on purpose,
// closing means he is on his way back to his man.
export const DEFENDER_OFF_MAN_FEET = 2;
export const DEFENDER_SAG_TEXT = "defender sagging off";
export const DEFENDER_CLOSING_TEXT = "defender closing in";
