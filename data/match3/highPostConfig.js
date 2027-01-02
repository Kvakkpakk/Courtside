import { UNITS_PER_SECOND } from "./timeConfig.js";
// The high post play. First guesses, to tune after the whole match
// is stable. The zones the card can be run from are in data/player/playtypes.js (the high post and the two elbows).

// The stats that free him when he faces up: post control to turn and face his man, strength to hold his spot. The shot and the drive he has afterwards (mid-range, off the dribble, lateral
// quickness) are not part of this. Weights, first guesses.
export const FACE_UP_STATS = { postControl: 0.55, strength: 0.45 };

// What stops it, the defender's side of the edge: his post defense and his strength, half each (as in the low post).
export const DEFENDER_STATS = { postDefense: 0.5, strength: 0.5 };

// Face-up: the hub faces his defender for this many units (seconds). The edge is (the FACE_UP_STATS rating - the DEFENDER_STATS rating + EDGE_OFFSET) / EDGE_SPAN, from 0 to EDGE_CAP
// (0.5 at equal ratings). The edge decides whether it works (a chance from SUCCESS_MIN at no edge to SUCCESS_MAX at the capped edge) and, when it does, how many tiles the defender is
// pushed back: FACE_HEXES_AT_EDGE_ONE times the edge (2 tiles, about 3 ft, at an edge of 1).
export const FACE_UNITS = 2 * UNITS_PER_SECOND;
export const FACE_HEXES_AT_EDGE_ONE = 2;
export const SUCCESS_MIN = 0.3;
export const SUCCESS_MAX = 0.85;
export const EDGE_OFFSET = 25;
export const EDGE_SPAN = 50;
export const EDGE_CAP = 1.5;

// The risk of losing the ball while he faces up: this base, the rest of the rule is in data/match3/dribbleActionConfig.js.
export const TURNOVER_BASE = 0.035;

// What the hub sees as his own (core/decide.js): the same face-up against a defender of this post defense.
export const OWN_DEFENDER_RATING = 55;
