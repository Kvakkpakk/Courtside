// The coach and foul trouble (Ola: like in the NBA, a player with many fouls may sit early). First guesses, to tune. See docs/planned/match.md.
// The coach compares, in possessions: what keeping the player on the court risks (the chance he fouls out before the game ends, times the possessions
// he would then miss, about half of the ones he would play) against what sitting him now costs (FOUL_SIT_COST_POSSESSIONS, the possessions of
// the replacement's gap he gives away). Both are in possessions of the same edge, so the edge cancels and the rule is points per possession.
// His rate of fouls per possession on the court: the player's own fouls and possessions played, with a prior of the league's rate worth
// FOUL_PRIOR_POSSESSIONS possessions. A coach with poor Tactics misreads the rate by a share (a standard deviation of FOUL_RATE_NOISE_SD times
// getTacticsNoiseScale).
export const FOUL_RATE_PRIOR = 0.012;
export const FOUL_PRIOR_POSSESSIONS = 250;
// The share of the possessions left in the game (both teams' together) a starter would play.
export const FOUL_PLAY_SHARE = 0.7;
export const FOUL_SIT_COST_POSSESSIONS = 6;
export const FOUL_RATE_NOISE_SD = 0.15;
// A bench player who replaces a man in foul trouble must have this much energy (as the coach sees it); a man who has fouled out is replaced by anyone.
export const FOUL_SUB_MIN_ENERGY = 55;
