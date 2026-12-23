// The shape of a game. First guesses, to tune. See docs/planned/match.md (Match format).

// Four quarters. Each team has this many possessions in a quarter (about 100 a game each, a bit above the real pace of 96 to 102).
export const QUARTERS = 4;
export const POSSESSIONS_PER_TEAM_PER_QUARTER = 25;

// A tied game goes to overtime periods of this many possessions for each team, until somebody leads.
export const OVERTIME_POSSESSIONS_PER_TEAM = 10;
export const MAX_OVERTIMES = 6;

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
