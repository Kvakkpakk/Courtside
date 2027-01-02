import { KEY_WIDTH_FEET, THREE_POINT_RADIUS_FEET } from "../match/diagramConfig.js";

// The shooting foul and the free throws of match3 (first guesses, to tune; docs/planned/flow-plan.md "Fouls, step A"). The contact scales, the referee's miss chance, the foul
// levels and the free throw chance are data reused from data/match/foulHardnessConfig.js and data/match/outcomeConfig.js; what is new here is how contact is read from the floor.

// The chance of a shooting foul on a shot with the defender far away, by kind (a three draws the fewest fouls, then mid-range, then the post, then the rim).
export const SHOOTING_FOUL_CHANCE = { three: 0.03, mid: 0.06, post: 0.17, rim: 0.2 };
// A shot with contact on it (a called foul or one the crew missed, not a flop) goes in this share as often as the same shot without it (; the NBA made the basket on about
// 28% of shooting fouls, the engine 63% before this).
export const FOULED_SHOT_MAKE_FACTOR = 0.45;
// With the contester close the chance is up to this many times higher: 1 at CONTACT_FAR_FEET and farther, the full multiplier at CONTACT_CLOSE_FEET and closer.
export const CLOSE_CONTACT_MULTIPLIER = 1.6;
export const CONTACT_CLOSE_FEET = 2;
export const CONTACT_FAR_FEET = 6;

// Free throws: the places of the ten in the attacker's frame (x sideways, y feet from the baseline of the basket attacked, rim at (0, 5.25)). The shooter stands at the line. NBA Rule 9, Section I
//: the lane spaces are outside the lane line, the two nearest the baseline for the shooter's opponents, the next two for his teammates, and one opponent
// in a third space; everyone else stands behind the three-point line above the free throw line. The places go in order of the men's rebounding: the two defenders with the best boards take the low
// spaces, the next two of the offence the spaces above them, the next defender the third space, the last two defenders and the two last offensive men wait behind the arc.
// The line is 19 ft from the baseline; the figure is set down with his soles on the spot, so a spot on the line has him straddling it.
// The spot is this far behind the line's middle, so his feet are behind it with the toes at it. First guess 0.6 put the drawn shoes on the line, so 1.0: the drawn shoes end about 0.3 ft behind the line's far edge; the line itself is 0.28 ft wide (COURT3_LINE_FEET).
export const FREE_THROW_BEHIND_LINE_FEET = 1.0;
export const FREE_THROW_SHOOTER_SPOT = { x: 0, y: 19 + FREE_THROW_BEHIND_LINE_FEET };
// The lane men stand this far outside the lane line (the line's middle is KEY_WIDTH_FEET / 2 from the middle): the drawn pair of shoes reaches `FREE_THROW_FOOT_HALF_FEET` (1.6, measured: the pair is 3.2 ft wide) to each side of the spot
// (measured on the drawn figure), and the tips stay `FREE_THROW_CLEAR_FEET` off the line. The men behind the arc stand this far outside it.
export const FREE_THROW_FOOT_HALF_FEET = 1.6;
export const FREE_THROW_CLEAR_FEET = 0.4;
export const FREE_THROW_OUTSIDE_LANE_FEET = FREE_THROW_FOOT_HALF_FEET + FREE_THROW_CLEAR_FEET;
export const FREE_THROW_OUTSIDE_ARC_FEET = 2.1;
const LANE_SIDE = KEY_WIDTH_FEET / 2 + FREE_THROW_OUTSIDE_LANE_FEET;
export const FREE_THROW_LOW_DEFENCE = [{ x: -LANE_SIDE, y: 7 }, { x: LANE_SIDE, y: 7 }];
export const FREE_THROW_LANE_OFFENCE = [{ x: -LANE_SIDE, y: 10.5 }, { x: LANE_SIDE, y: 10.5 }];
export const FREE_THROW_THIRD_SPACE_DEFENCE = [{ x: -LANE_SIDE, y: 14 }];
// Behind the three-point arc above the free throw line: the two defenders 5 ft each side of the middle, the two offensive men wide.
const ARC_Y = 5.25 + Math.sqrt((THREE_POINT_RADIUS_FEET + FREE_THROW_OUTSIDE_ARC_FEET) ** 2 - 25);
export const FREE_THROW_ARC_DEFENCE = [{ x: -5, y: ARC_Y }, { x: 5, y: ARC_Y }];
export const FREE_THROW_BEHIND_OFFENCE = [{ x: -16, y: 25 }, { x: 16, y: 25 }];
// A missed throw comes off the rim short: the landing half circle of its own.
export const FREE_THROW_LANDING_RADIUS_FEET = 7;
