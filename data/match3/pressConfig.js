import { HEX_WIDTH_FEET } from "./hexConfig.js";
// The press on the inbound. The levels:
// retreat (nobody presses), ball (the first receiver's man), deny (the two receivers' men), full (both receivers' men, the inbounder's man, and the rest play deny). The levels are
// stances of the defenders (flow/press.js); what they do to the pass comes from where the defenders stand (drive/passing.js). First guesses, not tuned.

// `pressers`: how many defenders press; `drain`: the energy of each presser in units of a normal action (not applied yet: the coach's belief only); `turnover`: the coach's belief of the
// share of inbounds lost against this level; `foul`: the coach's belief of the foul chance; `foulSpot`: the spot foul that level really risks (data/match3/playFoulConfig.js SPOT_FOUL_CHANCE, the same numbers).
export const PRESS_LEVELS = {
  retreat: { foul: 0, pressers: 0, drain: 0, turnover: 0.004, foulSpot: null },
  ball: { foul: 0.01, pressers: 1, drain: 0.15, turnover: 0.012, foulSpot: "pressBall" },
  deny: { foul: 0.03, pressers: 3, drain: 0.3, turnover: 0.03, foulSpot: "pressDeny" },
  full: { foul: 0.06, pressers: 5, drain: 0.5, turnover: 0.055, foulSpot: "pressFull" },
};
export const DEFAULT_PRESS = "retreat";

// The coach's valuation of a level against the retreat (points): the possessions it wins (turnover share above the retreat's times PRESS_TURNOVER_POINTS), less the energy of the pressers
// and the fouls it risks, a bonus for the level his scheme plays and the noise of his read.
export const PRESS_TURNOVER_POINTS = 1.2;
export const PRESS_POINTS_PER_DRAIN = 0.06;
export const PRESS_POINTS_PER_FOUL = 1.5;
export const PRESS_SCHEME_BONUS = 0.08;
export const PRESS_NOISE_SD = 0.01;

// Where the pressers stand (two hexes from the man, as a guard stands: moverConfig.js GUARD_FEET): the first receiver's man toward the inbounder (ball), the receivers' men as a denier stands (deny: data/match3/denyConfig.js, movers/denySpot.js), the inbounder's man in front of him toward the floor (full).
export const PRESS_BALL_FEET = 2 * HEX_WIDTH_FEET;
export const PRESS_INBOUNDER_FEET = 2 * HEX_WIDTH_FEET;

// The second receiver is a worse choice than the first (the bring-up man): the inbounder takes the better of the two by pass completion, the second's counted at this share.
export const SECOND_RECEIVER_WEIGHT = 0.85;

// The five seconds: when the best pass the inbounder has completes less often than FIVE_SECOND_BELOW, the count may run out; the chance is the shortfall's share of FIVE_SECOND_BELOW
// times FIVE_SECOND_SCALE.
export const FIVE_SECOND_BELOW = 0.4;
export const FIVE_SECOND_SCALE = 1;
