// What ball action costs on the clock, match3 layer 4 (docs/planned/engine-v3-design.md section 4). Dead time costs nothing.
// One unit is a tenth of a second: the clock is a whole-number clock (core/clock.js). An action costs the time of whatever moves with the ball: a carry or a drive its run, a pass its
// flight (distance over BALL_FEET_PER_SECOND in passConfig.js) plus the release, rounded up to the next tenth (core/clock.js toUnits). First guesses, not tuned.
export const UNITS_PER_SECOND = 10;
// The gather and release of a pass, on top of the ball's flight.
export const PASS_RELEASE_UNITS = 3;
// The shot: the gather and the release, a fixed time.
export const SHOT_UNITS = 2 * UNITS_PER_SECOND;
// No ball action takes less than this: one dribble or one step.
export const MIN_ACTION_UNITS = 3;
// The jump ball: the toss and the tap to the winner's man.
export const TIP_UNITS = UNITS_PER_SECOND;
// The time his defender has to reach a carry that is lost (the ball is loose where the carry ended).
export const LOST_CARRY_UNITS = 2 * UNITS_PER_SECOND;

// The units the shot clock must still hold after any action that is not the shot itself: the shot takes at least this much, so an action that would leave the clock at 0 is not offered
// (the shot then would leave his hand after the buzzer, a possession of 25 units on a 24 clock).
export const SHOT_RESERVE_UNITS = UNITS_PER_SECOND;
