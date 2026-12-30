// What the dribbling actions (isolation, low post; js/match3/plays/dribbleAction.js) share. First guesses, to tune after the whole match is stable.
// The chance of losing the ball in such an action is the play's own base times (BALL_HANDLING_BASE - his ball handling as 0 to 1) times the defender's hands over the reference
// rating, at most LOSS_CAP (the old engine's turnover multiplier, POS-17).
export const BALL_HANDLING_BASE = 1.5;
export const LOSS_CAP = 0.4;
