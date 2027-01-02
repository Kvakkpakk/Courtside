import { UNITS_PER_SECOND } from "./timeConfig.js";
// The low post play. First guesses, to tune after the whole match is stable. The zones the card can be run from are in data/player/playtypes.js.
// Two parts (Ola, 1 Jan 2027): entering the low post (the card move) and the back-down, a choice he has once he is in.

// Entering costs this many units (seconds): he backs into his defender until nobody is between them and the two fight over the tiles in between.
export const ENTER_UNITS = UNITS_PER_SECOND;
// The back-down costs this many units (seconds). Following his defender after it, or staying, costs no time.
export const BACKDOWN_UNITS = 2 * UNITS_PER_SECOND;

// What decides the fight for the tiles: his attributes against the defender's (the card only unlocks the move), each a weighted mix of stats that adds up to 1.
export const ATTACKER_STATS = { strength: 0.5, postControl: 0.5 };
export const DEFENDER_STATS = { strength: 0.5, postDefense: 0.5 };

// The edge: (his mix - the defender's mix + EDGE_OFFSET) / EDGE_SPAN, from 0 to EDGE_CAP (0.5 at equal ratings, 1 at 25 above).
export const EDGE_OFFSET = 25;
export const EDGE_SPAN = 50;
export const EDGE_CAP = 1.5;

// Entering: the handler's share of the tiles between the two is his edge, 0 to 1 (an even fight splits them in half, the contact lands in the middle).
// The back-down: the defender is pushed this many tiles toward the rim at an edge of 1 (the defender can only hold, never push him back): 3 tiles, about 4 ft.
export const PUSH_HEXES_AT_EDGE_ONE = 3;

// The risk of losing the ball on the back-down: this base, with the rest of the rule in data/match3/dribbleActionConfig.js.
export const TURNOVER_BASE = 0.05;

// Moving toward the rim, he never ends nearer the rim than this.
export const MIN_RIM_FEET = 3.5;

// What the handler sees as his own (core/decide.js): the same fight against a defender whose mix is this rating.
export const OWN_DEFENDER_RATING = 55;
