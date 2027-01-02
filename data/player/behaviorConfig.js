// Off-ball behavior and coachability. Every number here can later move to a Settings screen.
// A player is generated with three values: how freely he drifts into other zones to look for shots (drift),
// how often he sets screens (screening), and how far a coach can push him (coachability).
// The off-ball beat (plays/offBeat.js) and the coach's settings (rules/coachSettings.js) read them.

// Drift and screening are levels from none to very high. A level is stored as its number (0 to 4).
export const BEHAVIOR_LEVELS = ["none", "low", "medium", "high", "very high"];
export const MAX_BEHAVIOR_LEVEL = BEHAVIOR_LEVELS.length - 1;

// The stats that weight a level. The weighted rating becomes the average level, and noise moves it up or
// down, so the stats lean the draw but do not decide it (a mobile big and a stationary shooter both exist).
// "height" stands for the height rating (see js/generation/size.js).
// Drift: off-ball IQ for reading where to go, speed to get there. Screening: strength and height, plus off-ball IQ for timing.
export const DRIFT_STAT_WEIGHTS = { offBallIQ: 0.6, speed: 0.4 };
export const SCREENING_STAT_WEIGHTS = { strength: 0.45, height: 0.3, offBallIQ: 0.25 };

// A weighted rating at or below LOW gives an average level of 0 (none), at or above HIGH an average of 4 (very high).
export const BEHAVIOR_SCORE_LOW = 40;
export const BEHAVIOR_SCORE_HIGH = 80;

// How far a player's own level can land from the average, in levels (about two thirds within one spread).
export const BEHAVIOR_NOISE_LEVELS = 1.1;

// Coachability: how far the coach can nudge a player's drift and screening levels, up or down.
// maxNudge is the number of levels (0 means he cannot be nudged). moraleHit is true for players who take
// a morale hit when nudged (nothing applies it yet).
export const COACHABILITY_TYPES = [
  { id: "immovable", label: "Immovable", maxNudge: 0, moraleHit: false, side: "stubborn" },
  { id: "stubborn", label: "Stubborn", maxNudge: 1, moraleHit: true, side: "stubborn" },
  { id: "normal", label: "Normal", maxNudge: 1, moraleHit: false, side: "none" },
  { id: "coachable", label: "Coachable", maxNudge: 2, moraleHit: false, side: "coachable" },
];

// The share of each type before the ego tilt. These are set so the starters, whose levels matter, come out
// at about 5% immovable, 20% stubborn, 65% normal and 10% coachable once the tilt is applied.
export const COACHABILITY_BASE_SHARES = {
  immovable: 0.05,
  stubborn: 0.2,
  normal: 0.6,
  coachable: 0.15,
};

// Ego tilts with quality: the better a player ranks in the league (by his strength, as in team labels),
// the more likely he is stubborn and the less likely coachable. The weights of the stubborn types are
// multiplied by 1 + EGO_TILT * x and the coachable weight by 1 - EGO_TILT * x, where x goes from -1 (the
// worst player) to +1 (the best). It is a weight on the draw, not a rule: 0 switches it off.
export const EGO_TILT = 0.6;
