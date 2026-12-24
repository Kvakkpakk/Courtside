// Morale (Ola, 24 Dec): two layers. The general morale is the long one (person.morale, 0 to 100, 50 usual, moved by minutes, promises, orders, results, see
// js/league/command.js); the game morale is the temporary one inside a game (-10 to 10, starts at 0, gone when the game ends). First guesses, to tune.

// Every rating moves by up to this share at the extreme of each layer (general morale 0 or 100, game morale -10 or 10).
export const GENERAL_MAX_EFFECT = 0.03;
export const GAME_MAX_EFFECT = 0.04;
export const GAME_MORALE_LIMIT = 10;
// How much of the game morale is left after each possession (it settles back to 0).
export const GAME_MORALE_KEEP = 0.96;
// What moves a player's game morale. "team" is what his teammates on the court get from it. Negative moves are made smaller by mental resilience and larger by low.
export const GAME_MORALE_EVENTS = {
  made: { self: 1.2, team: 0.3 },
  madeThree: { self: 0.6, team: 0.2 },
  posterizing: { self: 2, team: 0.8 },
  posterized: { self: -3, team: -0.5 },
  assist: { self: 0.8, team: 0 },
  steal: { self: 1.5, team: 0.4 },
  blockMade: { self: 1.5, team: 0.5 },
  blocked: { self: -1.5, team: -0.2 },
  turnover: { self: -1.2, team: -0.2 },
  fouled: { self: 0.4, team: 0 },
  foulCommitted: { self: -0.5, team: 0 },
  missedOpen: { self: -0.5, team: 0 },
};
// A timeout after a run against calms the team: their game morale moves this share towards 0 (more with a better coach).
export const TIMEOUT_CALM = 0.5;

// Season changes of the general morale (js/league/command.js runSeasonRelations).
export const SEASON_MORALE = { minutesOk: 4, minutesShort: -5, teamSuccess: 3, teamFailure: -3, driftToMiddle: 0.1 };

// What counts as a grievance between two players in a game (Ola, 24 Dec): the weight added to the victim's list for the source. posterized: the one who dunked on him; foulByLevel: a
// hard foul on him by an opponent (level 1 hard, 2 flagrant, 3 ejection); teammateTurnover: a teammate on the court who gave the ball away ("losing plays").
// js/season/grievances.js turns the sums of a season into grudge, by how much he cares about winning and how important the games were.
export const GRIEVANCE_WEIGHTS = { posterized: 1, foulByLevel: [0, 1, 2.5, 4], teammateTurnover: 0.1 };
// How much grudge a season of grievances fills at most, and per weight point (before the care and importance scale).
export const GRIEVANCE_FILL = { perWeight: 0.8, max: 12, minWeight: 1.5 };
// The importance of a match: a tournament round counts IMPORTANCE.tournament, rising by IMPORTANCE.perRound; the Cup IMPORTANCE.cup, rising by round.
export const IMPORTANCE = { tournament: 1, perRound: 0.15, cup: 2, cupPerRound: 0.5 };
