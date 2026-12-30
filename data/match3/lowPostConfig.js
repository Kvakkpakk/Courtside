// The low post play (26 Dec; rules POS-23 and the post notes in docs/planned/engine-v3-design.md "Low post"). The old numbers are LOW_POST in data/match/outcomeConfig.js and
// getSeparation in js/match/outcomes.js. First guesses, to tune after the whole match is stable. The zones the card can be run from are in data/player/playtypes.js.

// The post player backs his defender down for this many units (seconds).
export const POST_UNITS = 3;

// The separation he gets: MAX_FEET at an edge of 1, where the edge is (the card's rating - the defender's postDefense + EDGE_OFFSET) / EDGE_SPAN, from 0 to EDGE_CAP (the old formula).
export const MAX_FEET = 4;
export const EDGE_OFFSET = 25;
export const EDGE_SPAN = 50;
export const EDGE_CAP = 1.5;

// The risk of losing the ball while backing down: this base (the old LOW_POST.turnoverChance), with the rest of the rule in data/match3/dribbleActionConfig.js.
export const TURNOVER_BASE = 0.05;

// The back-down: the handler steps toward the rim by up to BACK_DOWN_FEET (never nearer the rim than MIN_RIM_FEET) and the defender stays on his side of him, in contact:
// CONTACT_FEET apart when he gives no room, and the room on top of that.
export const BACK_DOWN_FEET = 2;
export const MIN_RIM_FEET = 3.5;
export const CONTACT_FEET = 1.5;

// What the handler sees as his own (core/decide.js): the same back-down against a defender of this post defense.
export const OWN_DEFENDER_RATING = 55;
