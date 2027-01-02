import { UNITS_PER_SECOND } from "./timeConfig.js";
// The isolation play. First guesses, to tune after the whole match is stable.
// Rules: POS-26 and DRV-08 (docs/planned/rule-inventory.md).

// Where the card can be run (docs/planned/match.md, decided: top, wings and elbows; corners have no on-ball card; the high post too). data/player/playtypes.js has no zones for isolation, so the
// old engine lets it run anywhere; the rewrite follows the docs.
export const ISOLATION_ZONES = ["top", "wingLeft", "wingRight", "elbowLeft", "elbowRight", "highPost"];

// The dribbling before the handler is ready to shoot or drive, in whole units (seconds).
export const ISOLATION_UNITS = 3 * UNITS_PER_SECOND;

// The edge of the handler's ball handling over the defender's perimeter defense:
// (ballHandling - perimeterDefense + EDGE_OFFSET) / EDGE_SPAN, from 0 to EDGE_CAP. It is 0 at 25 rating points below the defender, 0.5 at equal ratings, 1 at 25 above.
export const EDGE_OFFSET = 25;
export const EDGE_SPAN = 50;
export const EDGE_CAP = 1.5;

// The chance that the isolation works runs from SUCCESS_MIN at no edge to SUCCESS_MAX at the capped edge (equal ratings give about 0.37).
export const SUCCESS_MIN = 0.15;
export const SUCCESS_MAX = 0.8;

// The clear-out: while the handler dribbles, every teammate within this many tiles of him steps out to this distance (12 tiles, about 18 ft); his defender goes with him. First guess.
export const CLEAR_OUT_HEXES = 12;

// The size of the effect at an edge of 1: tiles of room, or tiles the defender is pushed to the side (about 5 ft).
export const EFFECT_HEXES_AT_EDGE_ONE = 3;

// When it works, whether it is the sideways offset or the extra room is a random roll. The chance of the offset is DRIVE_ISOLATION_OFFSET_CHANCE in data/match/driveConfig.js
// (0.5, shared); the side of an offset is a 50/50 named roll.

// When it does not work, a small risk of losing the ball: this base, with the rest of the rule in data/match3/dribbleActionConfig.js (the share that is a steal is TURNOVER_STEAL_SHARE
// in data/match/outcomeConfig.js).
export const FAIL_TURNOVER_BASE = 0.08;
// What the handler sees as his own in the isolation (core/decide.js): the same dribble against a defender of this perimeter defense.
export const OWN_DEFENDER_RATING = 55;
