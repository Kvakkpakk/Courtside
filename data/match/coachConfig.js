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

// The coach's stats make him misjudge (Ola: the offense and defense stats only change how well he judges, not the play). First guesses.
// The rating at which his noise is the base (the average coach, see COACH_RATING_AVERAGE in data/league/coachGenerationConfig.js).
export const COACH_NOISE_RATING_REFERENCE = 55;
// Fatigue management: how far off his idea of a player's energy is, as a standard deviation in energy points. It shrinks with the rating.
export const FATIGUE_NOISE_BASE = 6;
export const FATIGUE_NOISE_PER_RATING = 0.1;
export const FATIGUE_NOISE_MIN = 1;
// Tactics: how far off his read of the opponent is. The noise scale is the base minus the rating above the reference times the per-rating
// part (never below the min); the standard deviation of a share of shots is TACTICS_SHARE_SD times it, of a count of plays TACTICS_COUNT_SD times it.
export const TACTICS_NOISE_BASE = 1;
export const TACTICS_NOISE_PER_RATING = 0.012;
export const TACTICS_NOISE_MIN = 0.15;
export const TACTICS_SHARE_SD = 0.06;
export const TACTICS_COUNT_SD = 3;
