// The pass play and the bad pass. First guesses, to tune after the whole match is stable.

// A pass that goes bad hits a defender who stands in its way and is stolen (POS-36, changed): the defender nearest the pass line within LANE_WIDTH_HEXES tiles
// (data/match3/defensePressureConfig.js) is hit with this chance when he stands on the line, falling in a straight line to 0 at the lane's edge. A bad pass nobody is in the way
// of goes out of bounds (a dead ball, GAME-08).
export const BAD_PASS_HIT_AT_LINE = 1.0;

// The lob. It goes over the defence: the defenders in the lane
// count LOB_LANE_FACTOR of their usual share in the chance the pass goes bad, a bad lob that hits a defender is LOB_STEAL_FACTOR as likely, and the
// throw is harder, LOB_EXTRA_FAIL more on the chance it goes bad. The card's own bonus on the caught rim shot is passiveBonuses.lobFinisher (data/match/outcomeConfig.js).
export const LOB_LANE_FACTOR = 0.3;
export const LOB_STEAL_FACTOR = 0.2;
export const LOB_EXTRA_FAIL = 0.01;

// The pass valued beyond the caught shot: the receiver may drive instead of shooting (plays/catchDrive.js). A drive from a catch is the drive's own race against the defender where his
// closeout leaves him, and the shot at the end against the man who trails; CATCH_DRIVE_SHARE of it counts (the help and the ball lost on the way, which the value leaves out). A first guess.
export const CATCH_DRIVE_SHARE = 0.5;

// The closeout's time. The receiver's defender used to get the pass's 2 clock units as running time, which let him arrive from almost any distance (99% of catches ended
// 2.0 ft from the shooter). Now he runs for the ball's flight, plus the time the shot takes to leave the hand after the catch, less the time he needs to react to the pass. The clock still
// charges PASS_UNITS for the pass. First guesses: a chest pass flies about 30 mph.
export const BALL_FEET_PER_SECOND = 45;
export const CLOSEOUT_AFTER_CATCH_SECONDS = 0.5;
export const CLOSEOUT_REACTION_SECONDS = 0.5;

// The defender's defensive IQ as a head start on the closeout: the share of the acceleration he already has at the throw, at the top rating
// (0 at the bottom). A first guess.
export const CLOSEOUT_IQ_HEAD_START = 0.5;

// A handler who has picked up the ball after a cut-off drive passes with the defender on him and no dribble left: his passes go bad PICKED_UP_PASS_FAIL more often
// (steals and bad passes alike), times (PICKED_UP_HANDLING_SPREAD - his ball handling share), so a poor handler loses up to 1.5 times it and a great one 0.5 times. A first guess.
export const PICKED_UP_PASS_FAIL = 0.03;
export const PICKED_UP_HANDLING_SPREAD = 1.5;

// The kind of a pass as the picture draws it: a lob (the event's own `lob`); an entry pass, from outside into one of the post zones (ENTRY_ZONES), thrown over
// the defence with an arc; a bounce pass, when a defender stands within BOUNCE_LANE_FEET of the line of a pass of at least BOUNCE_MIN_FEET (the ball goes under his hands); otherwise a chest pass.
export const PASS_ENTRY_ZONES = ["blockLeft", "blockRight", "highPost"];
export const PASS_BOUNCE_LANE_FEET = 1;
export const PASS_BOUNCE_MIN_FEET = 8;
