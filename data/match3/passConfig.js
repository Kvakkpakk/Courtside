// The pass play and the bad pass (26 Dec, decided with Ola; docs/planned/engine-v3-design.md "Pass play"). First guesses, to tune after the whole match is stable.

// A pass that goes bad hits a defender who stands in its way and is stolen (POS-36, changed): the defender nearest the pass line within LANE_WIDTH_FEET
// (data/match3/defensePressureConfig.js) is hit with this chance when he stands on the line, falling in a straight line to 0 at the lane's edge. A bad pass nobody is in the way
// of goes out of bounds (a dead ball, GAME-08).
export const BAD_PASS_HIT_AT_LINE = 1.0;

// The lob (27 Dec, Ola: "a pass to a man at the rim becomes a lob when he has the lob finisher card"; first guesses). It goes over the defence: the defenders in the lane
// count LOB_LANE_FACTOR of their usual share in the chance the pass goes bad, a lane gamble and a bad lob that hits a defender are LOB_STEAL_FACTOR as likely, and the
// throw is harder, LOB_EXTRA_FAIL more on the chance it goes bad. The card's own bonus on the caught rim shot is passiveBonuses.lobFinisher (data/match/outcomeConfig.js).
export const LOB_LANE_FACTOR = 0.3;
export const LOB_STEAL_FACTOR = 0.2;
export const LOB_EXTRA_FAIL = 0.01;

// The pass valued beyond the caught shot (27 Dec; engine-v3-design.md "Pass play", open point): the receiver may drive instead of shooting. A drive from a catch is valued as his rim shot
// against the defender who is closing out: the closeout's feet plus CATCH_DRIVE_BONUS_FEET (the defender is on the move and has to turn), times CATCH_DRIVE_SHARE (the part of such drives
// that get to the rim), times a reach factor that falls from 1 at the rim to 0 at CATCH_DRIVE_REACH_FEET from it.
export const CATCH_DRIVE_SHARE = 0.5;
export const CATCH_DRIVE_BONUS_FEET = 2;
export const CATCH_DRIVE_REACH_FEET = 30;

// The closeout's time (28 Dec, Ola: option A). The receiver's defender used to get the pass's 2 clock units as running time, which let him arrive from almost any distance (99% of catches ended
// 2.0 ft from the shooter). Now he runs for the ball's flight, plus the time the shot takes to leave the hand after the catch, less the time he needs to react to the pass. The clock still
// charges PASS_UNITS for the pass. First guesses for Ola to set: a chest pass flies about 30 mph.
export const BALL_FEET_PER_SECOND = 45;
export const CLOSEOUT_AFTER_CATCH_SECONDS = 0.5;
export const CLOSEOUT_REACTION_SECONDS = 0.5;

// The defender's defensive IQ as a head start on the closeout (28 Dec, Ola: a high-IQ player positions better): the share of the acceleration he already has at the throw, at the top rating
// (0 at the bottom). A first guess for Ola to set.
export const CLOSEOUT_IQ_HEAD_START = 0.5;

// A handler who has picked up the ball after a cut-off drive (29 Dec, Ola) passes with the defender on him and no dribble left: his passes go bad PICKED_UP_PASS_FAIL more often
// (steals and bad passes alike), times (PICKED_UP_HANDLING_SPREAD - his ball handling share), so a poor handler loses up to 1.5 times it and a great one 0.5 times. A first guess for Ola to set.
export const PICKED_UP_PASS_FAIL = 0.03;
export const PICKED_UP_HANDLING_SPREAD = 1.5;
