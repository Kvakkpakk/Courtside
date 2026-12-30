// What ball action costs in whole units (seconds), match3 layer 4, first guesses (docs/planned/engine-v3-design.md section 4). Dead time costs nothing.
// The first thing the vertical slice measures is units per possession (target about 14.4 for about 200 possessions a game).
// A pass in the air, a shot, and the minimum of any ball action.
export const PASS_UNITS = 2;
// A pass inside a zone or between neighbouring zones (the neighbour rule of data/match/offBallConfig.js) costs this (30 Dec, Ola: B, to bring the pace and the pass count toward the NBA's).
export const SHORT_PASS_UNITS = 1;
export const SHOT_UNITS = 2;
export const MIN_ACTION_UNITS = 2;
// The dribble before a catch-and-pass or a drive is the race time of the run, rounded to whole units, never below MIN_ACTION_UNITS.
// The jump ball: the toss and the tap to the winner's man, whole units from the clock.
export const TIP_UNITS = 1;

// The units the shot clock must still hold after any action that is not the shot itself (29 Dec): the shot takes at least this much, so an action that would leave the clock at 0 is not offered
// (the shot then would leave his hand after the buzzer, a possession of 25 units on a 24 clock).
export const SHOT_RESERVE_UNITS = 1;
// The units a steal or a foul on the ball charges when it ends the play before the drive (Ola, 29 Dec, "B"): the handler's first dribble, the smallest whole unit. No defensive action spends clock
// of its own, so this is the offence's time; it is 1 so that no possession has 0 units.
export const STOLEN_DRIVE_UNITS = 1;
