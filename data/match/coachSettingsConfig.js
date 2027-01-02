// The coach's settings for each player: how much he may move off the ball, how much he should set screens, how much he should shoot.
// The coach changes them in timeouts, at quarter breaks and before overtime. First guesses, to tune. See docs/planned/match.md (the coach's settings).
//
// Each setting is a step from -2 to 2 (0 is "leave him as he is"). The off-ball and screen steps nudge the player's own level (drift, screening: 0 to 4,
// see data/player/behaviorConfig.js) within what his coachability allows (maxNudge: immovable 0, stubborn 1, normal 1, coachable 2). Shooting is
// scaled by how much he listens (COACHABILITY_EFFECT). A stubborn or immovable player who is asked for anything is annoyed (a frustrated face, a line in the
// play by play), and a stubborn one loses morale (COACHABILITY_TYPES in behaviorConfig.js, moraleHit).
export const SETTING_STEPS = [-2, -1, 0, 1, 2];
// Points added to the value of the player's own shot options (a jumper, an isolation) for each step of "shooting" (before COACHABILITY_EFFECT).
export const SHOOT_BIAS_POINTS = 0.06;

// How much of a setting works on a player of each coachability (shooting).
export const COACHABILITY_EFFECT = { immovable: 0, stubborn: 0.5, normal: 1, coachable: 1.5 };

