// The shape of a game. First guesses, to tune. See docs/planned/match.md (Match format).

// Four quarters. Each team has this many possessions in a quarter (about 100 a game each, a bit above the real pace of 96 to 102).
export const QUARTERS = 4;
export const POSSESSIONS_PER_TEAM_PER_QUARTER = 25;

// A tied game goes to overtime periods of this many possessions for each team, until somebody leads.
export const OVERTIME_POSSESSIONS_PER_TEAM = 10;
export const MAX_OVERTIMES = 6;

// The clock on the scoreboard (Ola). It is only shown: every possession takes the same share of the period, so the time left is the
// share of the possessions that are left. A quarter is 12 minutes, an overtime 5.
export const QUARTER_MINUTES = 12;
export const OVERTIME_MINUTES = 5;

// Timeouts a team has in a period (decided: at most 1 per quarter, 2 in the last quarter, see docs/planned/match.md). Not used by the engine yet;
// the scoreboard shows what is left, which is all of them until timeouts are in the game. Overtime: 1 (not decided).
export const TIMEOUTS_PER_QUARTER = 1;
export const TIMEOUTS_LAST_QUARTER = 2;
export const TIMEOUTS_PER_OVERTIME = 1;

// A game is 48 minutes, used to turn possessions on the court into minutes played.
export const GAME_MINUTES = 48;

// Transition. The chance the next possession is a fast break for the team that got the ball: after a turnover with a steal, and
// after a defensive rebound. Only the possession right after counts. See TRANSITION_* in outcomeConfig.js.
export const TRANSITION_AFTER_STEAL = 0.5;
// After a defensive rebound the chance of a transition depends on how many offensive players crashed the boards (see REBOUND_* in
// outcomeConfig.js): the base chance plus this much for each player who crashed (a player who retreated protects against it).
export const TRANSITION_AFTER_DEFENSIVE_REBOUND_BASE = 0.02;
export const TRANSITION_AFTER_DEFENSIVE_REBOUND_PER_CRASHER = 0.04;
// Each defender who leaked out to run (see PUSHING_LEVELS in outcomeConfig.js) adds this.
export const TRANSITION_AFTER_DEFENSIVE_REBOUND_PER_LEAKER = 0.04;

// Fouls (Ola). A player fouls out at the limit and leaves the game. A team is in the bonus from this many team fouls in a period (the count starts
// again each period): a foul that is not a shooting foul (the press on an inbound) then gives two free throws. Shooting fouls always do.
export const PERSONAL_FOUL_LIMIT = 6;
export const TEAM_FOUL_BONUS = 5;

// The coach's timeouts (Ola). A coach with a timeout left calls one when it improves his team's points per possession, by raising his own, lowering the other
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
