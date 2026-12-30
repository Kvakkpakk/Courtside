// The coach's other changes at a stop (27 Dec; FOUL-02, CCH-05, FOUL-01 / GAME-23; the numbers are the old engine's in data/match/foulConfig.js and winChanceConfig.js, turned from possessions into units
// through UNITS_PER_POSSESSION). First guesses; recalibrate with the minutes and the late games.
// Foul trouble: his foul rate is (his fouls + COACH_FOUL_RATE_PRIOR x COACH_FOUL_PRIOR_POSSESSIONS) / (the possessions he has played + COACH_FOUL_PRIOR_POSSESSIONS), read with noise of COACH_FOUL_RATE_NOISE
// times the Tactics scale; the risk is the chance he reaches the limit in the rest of the game (Poisson over the possessions he would play, COACH_FOUL_PLAY_SHARE of those left) times half the possessions he
// would then miss. The coach sits him when the risk is above COACH_FOUL_SIT_COST possessions. The man who comes on needs COACH_FOUL_SUB_MIN_ENERGY.
export const COACH_FOUL_RATE_PRIOR = 0.012;
export const COACH_FOUL_PRIOR_POSSESSIONS = 250;
export const COACH_FOUL_PLAY_SHARE = 0.7;
export const COACH_FOUL_SIT_COST = 6;
export const COACH_FOUL_RATE_NOISE = 0.15;
export const COACH_FOUL_SUB_MIN_ENERGY = 55;
// The late lineup: from this many possessions left (both teams') in a game that can still go either way, a team that needs threes values the three-point shot (COACH_LATE_THREE_WEIGHT per unit a three is worth
// more per point than a two) and a team that leads values safe hands (handling, passing, perimeter defense; COACH_LATE_SAFE_WEIGHT); a bench man comes on when his fit is COACH_LATE_MARGIN above the man's.
export const COACH_LATE_POSSESSIONS_AFTER = 8;
export const COACH_LATE_THREE_WEIGHT = 2;
export const COACH_LATE_SAFE_WEIGHT = 2;
export const COACH_LATE_STRENGTH_WEIGHT = 1;
export const COACH_LATE_MARGIN = 4;
export const COACH_LATE_NOISE = 4;
// The coach's Tactics rating when the game does not give one, and the noise scale from it (the old coachConfig numbers).
export const DEFAULT_TACTICS = 55;
export const COACH_TACTICS_NOISE_MIN = 0.15;
export const COACH_TACTICS_NOISE_BASE = 1;
export const COACH_TACTICS_NOISE_REFERENCE = 55;
export const COACH_TACTICS_NOISE_PER_RATING = 0.012;
