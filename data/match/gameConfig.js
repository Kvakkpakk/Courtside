// The shape of a game. First guesses, to tune. See docs/planned/match.md (Match format).

// Timeouts per period are in the rules record (data/match3/rulesDefaults.js: timeoutsPerQuarter, timeoutsPerOvertime).

// After a defensive rebound the chance of a transition grows with each defender who leaked out to run (see PUSHING_LEVELS in outcomeConfig.js): this much each.
export const TRANSITION_AFTER_DEFENSIVE_REBOUND_PER_LEAKER = 0.04;

// Fouls. A player fouls out at the limit and leaves the game. A team is in the bonus from this many team fouls in a period (the count starts
// again each period): a foul that is not a shooting foul (the press on an inbound) then gives two free throws. Shooting fouls always do.
export const TEAM_FOUL_BONUS = 5;

// The coach's timeouts. A coach with a timeout left calls one when it improves his team's points per possession, by raising his own, lowering the other
// team's, or both (and late in a close game, when it raises the chance of winning, see below). He values it in points per possession over the next
// TIMEOUT_HORIZON possessions: what the rest is worth (both teams get TIMEOUT_RECOVERY, staminaConfig.js, so the more tired team gains more: the difference of
// what each five gets back in strength, times TIMEOUT_POINTS_PER_STRENGTH points per possession for each point of average strength), a dunked-on defender
// who gets his head back (TIMEOUT_SHAKEN_POINTS per possession he would still be shaken; a timeout clears it for both teams), and the set play on the sideline
// inbound that follows (TIMEOUT_SETPLAY_POINTS; it helps the team with the ball, so a team that stops the clock while the other has the ball gives it away; in
// a game that is still open it counts TIMEOUT_CONTESTED_SETPLAY_MULTIPLIER times as much). Against that stands what he gives up, a timeout he could use later:
// TIMEOUT_OPTION_POINTS times the share of the period that is left, divided by the timeouts he has (so a timeout that is about to be lost costs nothing, "use it
// or lose it"). His read of the gain is off by TIMEOUT_NOISE_POINTS times the noise scale of his Tactics, and of the energies by his Fatigue management.
// A human coach (the mode "whole team") calls them himself from the call panel and the engine does not do it for his team (the modes "lock" and "watch" leave it
// to the engine). A timeout he asks for is taken at the next stop (the team with the ball may ask, like in the NBA).
export const TIMEOUT_HORIZON = 8;
export const TIMEOUT_POINTS_PER_STRENGTH = 0.008;
export const TIMEOUT_SHAKEN_POINTS = 0.01;
export const TIMEOUT_SETPLAY_POINTS = 0.015;
export const TIMEOUT_CONTESTED_SETPLAY_MULTIPLIER = 3;
export const TIMEOUT_OPTION_POINTS = 0.05;
export const TIMEOUT_NOISE_POINTS = 0.01;
