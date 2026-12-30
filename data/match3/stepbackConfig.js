// The step-back play (26 Dec, decided with Ola; docs/planned/engine-v3-design.md "Step-back"). First guesses, to tune after the whole match is stable.
// It is a separation move only: it does not change the zone, so the shot is the kind of the zone he started in. The card and its zones are in data/player/playtypes.js.

// The step straight back from the defender, in feet, and the time it takes in whole units (seconds).
export const STEP_FEET = 3;
export const STEP_UNITS = 2;

// The separation a step-back that works gains, in feet at an edge of 1 (Ola: it is a separation move, so this is what the card is for).
export const GAIN_FEET_AT_EDGE_ONE = 4;

// The defender's reaction is a mix of his lateral quickness (this share) and his perimeter defense (the rest). Ola: both count; the weights between them are open.
export const LATERAL_SHARE = 0.5;

// The edge of the card over the reaction: (card rating - reaction + EDGE_OFFSET) / EDGE_SPAN, from 0 to EDGE_CAP (0.5 at equal ratings, as in the isolation).
export const EDGE_OFFSET = 25;
export const EDGE_SPAN = 50;
export const EDGE_CAP = 1.5;

// The chance that the step-back gains separation, from SUCCESS_MIN at no edge to SUCCESS_MAX at the capped edge. When it works the extra feet are GAIN_FEET_AT_EDGE_ONE times the edge.
export const SUCCESS_MIN = 0.4;
export const SUCCESS_MAX = 0.9;

// When it does not work the shot is highly contested (Ola): the defender stays this close, tighter than any other shot the engine gives (a little over the 1.0 ft the planner lets a handler and his defender come to).
export const CONTESTED_FEET = 1.2;

// What the handler sees as his own (core/decide.js): the same step-back against a defender of this reaction rating.
export const OWN_DEFENDER_RATING = 55;

// Room behind him (Ola, 26 Dec): the step-back is only allowed when nobody on his own team stands in the zone behind him. Zones not listed here have nothing behind them that
// matters. The high post steps out toward the top; an elbow steps out toward the wing on his side. The corners have no step-back card.
export const BEHIND_ZONE = { elbowLeft: "wingLeft", elbowRight: "wingRight", highPost: "top" };
