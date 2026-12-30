// The flow layer (layer 3), first guesses to tune. The way into the set reuses the decided numbers of data/match/entryConfig.js (the entry-pass positions by zone, the half-court
// point, the carry difficulty and the carry turnover rate, docs/planned/match.md "getting into the set"); what is here is what match3 adds.

// The turnover multiplier of a carry: (1.5 - the carrier's handling, 0 to 1) times the defender's hands factor: 1 at TURNOVER_HANDS_REFERENCE, TURNOVER_HANDS_PER_RATING more
// for each point above (less below), kept between the two limits (the old STEAL_* numbers; the wingspan share of the old factor is not carried over yet).
export const TURNOVER_HANDS_REFERENCE = 55;
export const TURNOVER_HANDS_PER_RATING = 0.012;
export const TURNOVER_HANDS_MIN = 0.5;
export const TURNOVER_HANDS_MAX = 1.6;
// The most a carry can be lost with.
export const CARRY_TURNOVER_MAX = 0.5;

// The best ball handler of a lineup (rule-inventory POS-01): his score is this mix of stats; the highest score handles the ball. The weights are the old engine's.
export const HANDLER_SCORE_WEIGHTS = { ballHandling: 0.5, passing: 0.3, passIQ: 0.2 };
