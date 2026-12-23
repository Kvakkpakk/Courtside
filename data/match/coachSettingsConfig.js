// The coach's settings for each player (Ola): how much he may move off the ball, how much he should set screens, how much he should shoot.
// The coach changes them in timeouts, at quarter breaks and before overtime. First guesses, to tune. See docs/planned/match.md (the coach's settings).
//
// Each setting is a step from -2 to 2 (0 is "leave him as he is"). The off-ball and screen steps nudge the player's own level (drift, screening: 0 to 4,
// see data/player/behaviorConfig.js) within what his coachability allows (maxNudge: immovable 0, stubborn 1, normal 1, coachable 2). Shooting is
// scaled by how much he listens (COACHABILITY_EFFECT). A stubborn or immovable player who is asked for anything is annoyed (a frustrated face, a line in the
// play by play), and a stubborn one loses morale (COACHABILITY_TYPES in behaviorConfig.js, moraleHit).
export const SETTING_STEPS = [-2, -1, 0, 1, 2];
export const SETTING_LABELS = {
  drift: ["Stay put", "Less", "As he is", "More", "Roam"],
  screening: ["Never screen", "Less", "As he is", "More", "Screen a lot"],
  shooting: ["Shoot much less", "Shoot less", "As he is", "Shoot more", "Shoot much more"],
};

// How much a level changes the value of an off-ball move (drift) or of a move with a screen from him (screening): index = the level 0 to 4.
export const DRIFT_VALUE_SCALE = [0.2, 0.6, 1, 1.4, 1.9];
export const SCREEN_VALUE_SCALE = [0.1, 0.5, 1, 1.5, 2.2];

// Points added to the value of the player's own shot options (a jumper, an isolation) for each step of "shooting" (before COACHABILITY_EFFECT).
export const SHOOT_BIAS_POINTS = 0.06;

// How much of a setting works on a player of each coachability (shooting).
export const COACHABILITY_EFFECT = { immovable: 0, stubborn: 0.5, normal: 1, coachable: 1.5 };

// Morale (a number that starts at 0): a stubborn player who is asked for something loses this much. Nothing reads morale yet (the effect is not decided).
export const MORALE_HIT = 1;
