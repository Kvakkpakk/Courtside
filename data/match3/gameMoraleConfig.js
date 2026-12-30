// Game morale in match3 (27 Dec; GAME-16, MOR-02, MOR-03, MOR-04, GAME-22 annoyed starter; the numbers are the old data/match/moraleConfig.js, the one table `docs/planned/event-schema.md` "One event table"
// asks for). The temporary layer inside one game, -GAME_MORALE_LIMIT to +GAME_MORALE_LIMIT (the limit is the rating stack's, ratingModifierConfig.js). An event moves the morale of the men in it by `self`
// and of his teammates on the floor by `team`; a bad move is made smaller by mental resilience and larger by low. First guesses.
export const MORALE_EVENTS = {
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
};
// What is left of the morale after one possession's worth of units (it settles back to 0); a timeout moves it this share towards 0, more with a better coach (the coach's Tactics: share x (0.6 + tactics / 100 x 0.8)).
export const MORALE_KEEP_PER_POSSESSION = 0.96;
export const MORALE_TIMEOUT_CALM = 0.5;
// A stubborn or immovable man who is sat for foul trouble is annoyed (`annoyed` event; the season layer moves his general morale).
export const ANNOYED_COACHABILITY = ["stubborn", "immovable"];
