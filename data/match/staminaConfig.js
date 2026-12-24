// Stamina (energy) over a game. First guesses, to tune. See docs/planned/match.md (Stamina).
// Energy goes from 0 to 100. Every player on the court loses energy, the bench gets it back.

// A player's own stamina rating changes how fast he drains and recovers: factor 1 at STAMINA_REFERENCE_RATING, and
// STAMINA_FACTOR_PER_RATING more for each point above it (a higher rating drains slower and recovers faster).
export const STAMINA_REFERENCE_RATING = 60;
export const STAMINA_FACTOR_PER_RATING = 0.012;
export const STAMINA_FACTOR_MIN = 0.6;
export const STAMINA_FACTOR_MAX = 1.5;

// Energy lost by every player on the court in every possession (offense or defense), before the stamina factor.
export const DRAIN_PER_POSSESSION = 0.9;
// Extra energy lost by an offensive player for each action he runs, and by his defender. The ball handler and the ball
// defender work harder than the rest, so a play that is repeated tires its main player (Ola). Event types are the engine's.
export const DRAIN_PER_ACTION = {
  drive: { offense: 0.35, defense: 0.25 },
  isolation: { offense: 0.8, defense: 0.45 },
  // partner: what the second man of the play pays (the roller or popper of a pick and roll). Plays are balanced with this: a play that is too strong costs more.
  pickAndRoll: { offense: 0.7, defense: 0.4, partner: 0.7 },
  lowPost: { offense: 0.3, defense: 0.3 },
  highPost: { offense: 0.15, defense: 0.1 },
  pass: { offense: 0.08, defense: 0.05 },
  shot: { offense: 0.1, defense: 0.1 },
};

// Extra energy the shooter loses on top of DRAIN_PER_ACTION.shot, by the kind of shot (Ola, 24 Dec: shooting costs stamina, so a player who takes every shot tires and the
// shots spread). A three or a hard post shot costs more than a layup. First guesses, to tune with the share of shots the top shooter takes (tools or the shots check).
export const SHOT_DRAIN_BY_KIND = { three: 1.0, mid: 0.9, rim: 1.3, post: 1.3 };

// Energy a player on the bench gets back in every possession, before the stamina factor, and at each break.
export const RECOVERY_PER_POSSESSION = 0.7;
export const RECOVERY_QUARTER_BREAK = 6;
export const RECOVERY_HALFTIME = 14;

// Tired players play worse. At or above FATIGUE_START_ENERGY there is no effect. Below it every rating loses up to
// FATIGUE_MAX_LOSS of itself at energy 0, scaled by the kind of stat (see agingType in playerConfig.js): athletic stats lose
// the most, skills less, and IQ least. Stamina and size are not affected.
export const FATIGUE_START_ENERGY = 70;
export const FATIGUE_MAX_LOSS = 0.5;
export const FATIGUE_BY_AGING_TYPE = { athletic: 1, skill: 0.6, iq: 0.3 };

// The coach (see the substitution values at the end of this file). A bench player must be rested (energy at least SUB_IN_MIN_ENERGY) to come in.
// A player who just came in stays at least MIN_STINT_POSSESSIONS possessions.
export const SUB_IN_MIN_ENERGY = 70;
export const MIN_STINT_POSSESSIONS = 12;

// The stamina bar on the match screen: green at or above ENERGY_BAR_YELLOW_BELOW, yellow down to ENERGY_BAR_RED_BELOW, red under it.
export const ENERGY_BAR_YELLOW_BELOW = 70;
export const ENERGY_BAR_RED_BELOW = 45;

// The energy both teams get back in a timeout (the quarter break is 6, halftime 14).
export const RECOVERY_TIMEOUT = 3;

// Substitutions by points per possession (Ola; js/match/coach.js): a player comes off when a rested bench player is worth more than him over the next
// SUB_HORIZON possessions, by more than SUB_COST_POINTS (a change costs rhythm). SUB_POINTS_PER_STRENGTH turns a strength point of one player into points
// per possession. A bench player of another position loses SUB_POSITION_POINTS. First guesses, to tune.
export const SUB_HORIZON = 26;
export const SUB_POINTS_PER_STRENGTH = 0.0016;
export const SUB_COST_POINTS = 0.005;
export const SUB_POSITION_POINTS = 0.03;

// Usage (Ola, 24 Dec): a defense keys on the player who takes too many of his team's shots. Above USAGE_FREE_SHARE of the team's shots so far he gets
// USAGE_FEET_PER_SHARE feet less room per whole share, at most USAGE_MAX_FEET. Counted after USAGE_MIN_TEAM_SHOTS team shots. Real NBA: the top shooter takes ~25-30%.
export const USAGE_MIN_TEAM_SHOTS = 12;
export const USAGE_FREE_SHARE = 0.2;
export const USAGE_FEET_PER_SHARE = 16;
export const USAGE_MAX_FEET = 3;

// The coach's win estimate in the substitutions (Ola, 24 Dec): leverage = 4 * p * (1 - p) from the chance p that his team wins (1 in a coin-flip game, 0 in a decided one).
// Strength counts LEVERAGE_FLOOR to 1 of its value by leverage; in a decided game the best STARS_RESTED players of the roster lose REST_POINTS (per possession, scaled by
// 1 - leverage and his Fatigue management) from their worth on the court, so the coach sits them. First guesses.
export const LEVERAGE_FLOOR = 0.4;
export const REST_POINTS = 0.05;
export const STARS_RESTED = 5;
