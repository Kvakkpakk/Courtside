import { UNITS_PER_SECOND } from "./timeConfig.js";
// The step-back play. First guesses, to tune after the whole match is stable.
// It is a separation move only: the shot is the kind of the tile he steps to (a step into a three-point tile is a three). The card and its zones are in data/player/playtypes.js.

// The step straight back from the defender, in tiles (2 tiles, about 3 ft), and the time it takes in whole units (seconds).
export const STEP_HEXES = 2;
export const STEP_UNITS = 2 * UNITS_PER_SECOND;

// The separation a step-back that works gains, in tiles at an edge of 1 (3 tiles, about 4 ft; it is a separation move, so this is what the card is for).
export const GAIN_HEXES_AT_EDGE_ONE = 3;

// The defender's reaction is a mix of his lateral quickness (this share) and his perimeter defense (the rest). Both count; the weights between them are first guesses.
export const LATERAL_SHARE = 0.5;

// The edge of the card over the reaction: (card rating - reaction + EDGE_OFFSET) / EDGE_SPAN, from 0 to EDGE_CAP (0.5 at equal ratings, as in the isolation).
export const EDGE_OFFSET = 25;
export const EDGE_SPAN = 50;
export const EDGE_CAP = 1.5;

// The chance that the step-back gains separation, from SUCCESS_MIN at no edge to SUCCESS_MAX at the capped edge. When it works the extra tiles are GAIN_HEXES_AT_EDGE_ONE times the edge.
export const SUCCESS_MIN = 0.4;
export const SUCCESS_MAX = 0.9;

// When it does not work the shot is highly contested: the defender stays one tile behind his man, the tightest any shot is given. CONTESTED_FEET is the contest distance the value uses.
export const CONTESTED_HEXES = 1;
export const CONTESTED_FEET = 1.2;

// What the handler sees as his own (core/decide.js): the same step-back against a defender of this reaction rating.
export const OWN_DEFENDER_RATING = 55;

// Room behind him: the step-back is only allowed when the full step is free (the tile he steps to is on the court and nobody stands on it) and no teammate stands within this many tiles of it.
export const ROOM_CLEARANCE_HEXES = 1;
