// Blocks (rule-inventory OUT-18, POS-29; carried from the old engine's data/match/outcomeConfig.js, first guesses). A defender within BLOCK_REACH_FEET (by kind of shot, longest at the rim) of the
// shooter can block the shot: his chance is BLOCK_CHANCE (by kind) when he is right on the shooter, falling in a straight line to nothing at the reach, times his block rating over
// BLOCK_REFERENCE_RATING (between the min and max factor), times one plus the rim anchor card's blockMultiplier. All defenders in reach count, a helper too; the chances are combined, and the blocker is picked by
// each one's own chance. His rating is the mix BLOCK_STAT_WEIGHTS of the block stat, vertical, height and wingspan. A blocked shot is a miss with no foul.
export const BLOCK_CHANCE = { three: 0.012, mid: 0.04, post: 0.07, rim: 0.15 };
export const BLOCK_REACH_FEET = { three: 4, mid: 4, post: 4, rim: 8 };
export const BLOCK_REFERENCE_RATING = 55;
export const BLOCK_MIN_FACTOR = 0.3;
export const BLOCK_MAX_FACTOR = 2;
export const BLOCK_STAT_WEIGHTS = { block: 0.55, vertical: 0.2, height: 0.1, wingspan: 0.15 };
