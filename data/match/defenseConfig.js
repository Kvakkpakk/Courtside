// The default defense: man-to-man. Each defender stands in the zone of the player he guards.
// A defender whose man is a poor shooter standing on the three-point line sags off him
// toward the basket (the zone in SAG_ZONES). The ball handler is never sagged off.
// Every defender away from the ball also stands in the gap: a few feet from his man toward the rim, deeper the farther
// his man is from the ball (see GAP_FEET_BY_ZONE_DISTANCE). A defensive scheme will be able to override these later.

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
// so the catch is open.
// DEFENDER_SPEED_FEET is the distance for a defender with the reference speed. Each speed point above or below the
// reference adds or removes FEET_PER_SPEED_RATING (never below DEFENDER_MIN_STEP_FEET). The reference is about the average
// speed of the league's players. A defender with no speed rating (a player from an old save) moves the flat distance.
export const DEFENDER_SPEED_FEET = 12;
export const SPEED_REFERENCE_RATING = 55;
export const FEET_PER_SPEED_RATING = 0.1;
export const DEFENDER_MIN_STEP_FEET = 6;

// Closeout. A defender moving to the man who just got the ball also gets this many feet for each point of
// lateral quickness above the reference (or loses them below it): the part of the offset he cuts on the way.
export const LATERAL_QUICKNESS_REFERENCE_RATING = 55;
export const FEET_PER_LATERAL_QUICKNESS_RATING = 0.05;

// Text on the match page for a defender who is not on his man.
// He is off his man when he is at least DEFENDER_OFF_MAN_FEET away. Sagging means he is staying off on purpose,
// closing means he is on his way back to his man.
export const DEFENDER_OFF_MAN_FEET = 2;
export const DEFENDER_SAG_TEXT = "defender sagging off";
export const DEFENDER_CLOSING_TEXT = "defender closing in";

// The gap. A defender whose man is not the ball handler stands this many feet from his man toward the rim, by how many
// zones his man is from the ball (0 to 4, see zoneMap.js): next to the ball he is tight, far from it he sits in the paint's edge.
// A defender who sags (SAG_ZONES) goes to the sag zone instead.
export const GAP_FEET_BY_ZONE_DISTANCE = { 0: 0, 1: 1, 2: 3, 3: 5, 4: 6 };
// A better shooter gets a shallower gap and a worse one a deeper one: the depth is multiplied by
// 1 minus GAP_PER_SHOOTER_RATING for each three-point point above the reference rating (kept between the min and max factor).
export const GAP_SHOOTER_REFERENCE_RATING = 60;
export const GAP_PER_SHOOTER_RATING = 0.02;
export const GAP_MIN_FACTOR = 0.3;
export const GAP_MAX_FACTOR = 1.3;
// A defender never gap-shades closer than this to the rim.
export const GAP_MIN_FEET_FROM_RIM = 2;
export const DEFENDER_GAP_TEXT = "defender in the gap";

// A locked defender can call his stance off the ball (Ola): "home" (stay on his man), "gap" or "sag" (see getTarget in defense.js).
// Without a call the scheme decides. A called gap is the plain gap of man to man, whatever the scheme's gapScale is.
export const STANCE_GAP_SCALE = 1;
