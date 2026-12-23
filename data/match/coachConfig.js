// How the coach picks the defensive scheme (see schemes.js) at the start of a game and between quarters. First guesses.
// It looks at what the opponent did in the last period and counters the thing he does most. The first rule that fits wins.
// With fewer than MIN_SHOTS shots to go on it keeps the scheme it has.
export const MIN_SHOTS = 12;
// Threes make up at least this share of his shots: stay home on shooters.
export const THREE_SHARE_FOR_TIGHT = 0.42;
// Rim shots make up at least this share, or drives make up at least this many per period: pack the paint.
export const RIM_SHARE_FOR_PACKED = 0.28;
export const DRIVES_FOR_PACKED = 14;
// Post shots make up at least this share, or post-ups at least this many per period: trap the ball.
export const POST_SHARE_FOR_TRAP = 0.3;
export const POST_UPS_FOR_TRAP = 8;
// He ran at least this many pick and rolls: choose a coverage from his own players. Drop if his bigs on the court average
// at least DROP_RIM_PROTECTION in rim protection, else switch if his five average at least SWITCH_LATERAL_QUICKNESS in
// lateral quickness, else hedge.
export const PICK_AND_ROLLS_FOR_COVERAGE = 6;
export const DROP_RIM_PROTECTION = 62;
export const SWITCH_LATERAL_QUICKNESS = 60;
