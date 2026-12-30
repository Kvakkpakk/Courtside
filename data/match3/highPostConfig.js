// The high post play (27 Dec; rule POS-24, the old numbers are HIGH_POST in data/match/outcomeConfig.js; Ola: no "once per possession"). First guesses, to tune after the whole match
// is stable. The zones the card can be run from are in data/player/playtypes.js (the high post and the two elbows).

// The stats that free him when he faces up (Ola, 27 Dec: not the card's passing and pass IQ; those make him a hub, they do not make room): mid-range as the threat that makes
// the defender respect the shot, ball handling and pull-up as the jab and the drive, strength to hold his spot, lateral quickness. Weights, first guesses.
export const FACE_UP_STATS = { midRange: 0.3, ballHandling: 0.25, strength: 0.2, offTheDribble: 0.15, lateralQuickness: 0.1 };

// Face-up: the hub faces his defender for this many units (seconds), and the separation he gets is MAX_FEET at an edge of 1, where the edge is (the FACE_UP_STATS rating - the defender's
// postDefense + EDGE_OFFSET) / EDGE_SPAN, from 0 to EDGE_CAP (the old formula, like the low post).
export const FACE_UNITS = 2;
export const MAX_FEET = 3.5;
export const EDGE_OFFSET = 25;
export const EDGE_SPAN = 50;
export const EDGE_CAP = 1.5;

// The risk of losing the ball while he faces up: this base (the old HIGH_POST.turnoverChance), the rest of the rule is in data/match3/dribbleActionConfig.js.
export const TURNOVER_BASE = 0.035;

// What the hub sees as his own (core/decide.js): the same face-up against a defender of this post defense.
export const OWN_DEFENDER_RATING = 55;
