// The shooting foul and the free throws of match3 (first guesses, to tune; docs/planned/flow-plan.md "Fouls, step A"). The contact scales, the referee's miss chance, the foul
// levels and the free throw chance are data reused from data/match/foulHardnessConfig.js and data/match/outcomeConfig.js; what is new here is how contact is read from the floor.

// The chance of a shooting foul on a shot with the defender far away, by kind (Ola: a three draws the fewest fouls, then mid-range, then the post, then the rim).
export const SHOOTING_FOUL_CHANCE = { three: 0.03, mid: 0.06, post: 0.17, rim: 0.2 };
// A shot with contact on it (a called foul or one the crew missed, not a flop) goes in this share as often as the same shot without it (30 Dec, Ola: option A; the NBA made the basket on about
// 28% of shooting fouls, the engine 63% before this).
export const FOULED_SHOT_MAKE_FACTOR = 0.45;
// With the contester close the chance is up to this many times higher: 1 at CONTACT_FAR_FEET and farther, the full multiplier at CONTACT_CLOSE_FEET and closer.
export const CLOSE_CONTACT_MULTIPLIER = 1.6;
export const CONTACT_CLOSE_FEET = 2;
export const CONTACT_FAR_FEET = 6;

// Free throws: the places of the ten in the attacker's frame (x sideways, y feet from the baseline of the basket attacked, rim at (0, 5.25)). The shooter stands at the line;
// the lane places go in order of the men's rebounding: the two defenders with the best boards take the low blocks, the next two of the offence the places above them,
// the next defenders the places above those; the last defender and the two last offensive men wait behind the line.
// The line is 19 ft from the baseline; the figure is set down with his soles on the spot, so a spot on the line has him straddling it (29 Dec, Ola: the shooter was on the wrong side of the line).
// The spot is this far behind the line's middle, so his feet are behind it with the toes at it. First guess (a foot is about a foot long); the line itself is 0.28 ft wide (COURT3_LINE_FEET).
export const FREE_THROW_BEHIND_LINE_FEET = 0.6;
export const FREE_THROW_SHOOTER_SPOT = { x: 0, y: 19 + FREE_THROW_BEHIND_LINE_FEET };
export const FREE_THROW_LOW_DEFENCE = [{ x: -7.2, y: 7 }, { x: 7.2, y: 7 }];
export const FREE_THROW_LANE_OFFENCE = [{ x: -7.2, y: 10.5 }, { x: 7.2, y: 10.5 }];
export const FREE_THROW_HIGH_DEFENCE = [{ x: -7.2, y: 14 }, { x: 7.2, y: 14 }];
export const FREE_THROW_SAFETY_DEFENCE = { x: 0, y: 26 };
export const FREE_THROW_BEHIND_OFFENCE = [{ x: -16, y: 25 }, { x: 16, y: 25 }];
// A missed throw comes off the rim short: the landing half circle of its own.
export const FREE_THROW_LANDING_RADIUS_FEET = 7;
