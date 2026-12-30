// Transition (a fast break). After a steal, or sometimes after a defensive rebound, the next possession starts with the defense
// not set. It has the same number of actions as a half-court possession and no entry (Ola). All first guesses, to tune.
// The chances of a transition are in gameConfig.js. Players with the transitionRunner card also shoot better (outcomeConfig.js).

// How open a runner is: a race to the basket the new offense attacks (see raceConfig.js for the race). Positions are where the players
// stood when the ball was lost (feet from the baseline of the basket the old offense attacked). Each player runs from his spot to the
// basket (TRANSITION_BASKET_Y). The defense (the old offense) was facing the other way and must change direction; the runners (the old
// defense) were already facing the basket they attack.
// Open feet = the seconds the runner is ahead of his defender * the runner's top speed * TRANSITION_SEPARATION_SHARE (the defender does
// not just trail him), kept between MIN and MAX, plus a bonus of up to TRANSITION_RUNNER_FEET for a player with the transitionRunner card
// (at the card's full strength).
export const TRANSITION_BASKET_Y = 88.75;
export const TRANSITION_SEPARATION_SHARE = 0.3;
export const TRANSITION_OPEN_MIN_FEET = 0;
export const TRANSITION_OPEN_MAX_FEET = 6;
export const TRANSITION_RUNNER_FEET = 1;
// Where a player is taken to stand when his position was not recorded (feet from the baseline).
export const TRANSITION_DEFAULT_Y = 20;

// A steal: the stealer has the ball. With the chance TRANSITION_STEAL_BREAKAWAY_CHANCE it is a real breakaway and he gets
// TRANSITION_STEAL_BREAKAWAY_FEET of extra room (sometimes a steal gives no direct fast break). The stealer always gets the first touch.
export const TRANSITION_STEAL_BREAKAWAY_CHANCE = 0.6;
export const TRANSITION_STEAL_BREAKAWAY_FEET = 4;

// Where the runners go (Ola): in a fast break the offense does not run to its set zones. The five runners are given these zones, the assignment that
// is worth the most points (each runner's shot from the zone against his defender, with the open feet of his race to that zone; see getTransitionSetup).
// A runner gets a small bonus (points) for the zone his set gives him, so he keeps it when it is as good.
export const TRANSITION_ZONES = ["rim", "wingLeft", "wingRight", "top", "highPost"];
export const TRANSITION_SET_ZONE_BONUS = 0.02;

// A clear runner (Ola, 25 Dec): the first-touch player of a fast break who has the ball and is ahead of ALL five defenders in the race to the rim (not only his own man) by at least
// TRANSITION_CLEAR_MARGIN_SECONDS gets a free finish: a layup or dunk with TRANSITION_CLEAR_FEET of room, no block and no contact (first guesses, to tune).
export const TRANSITION_CLEAR_MARGIN_SECONDS = 0.4;
export const TRANSITION_CLEAR_FEET = 8;
// The share of the missing chance that a clear finish adds (a layup with a 55% chance becomes 86% at 0.7).
export const TRANSITION_CLEAR_CHANCE_SHARE = 0.7;
