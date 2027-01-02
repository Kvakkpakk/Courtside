// The fast break (js/match3/flow/transition.js). First guesses, to tune; nothing here is a chance of a break: whether there is one is the ball carrier's decision from the floor.
// What setting up in the half court is worth to the carrier when he weighs it against a pass or a run (points per possession; the slice's measured value, about 0.9).
export const HALF_COURT_FALLBACK_POINTS = 0.9;
// A runner who is not ahead of his defender by at least this many seconds at the spot is not an option.
export const MIN_LEAD_SECONDS = 0.2;
// A break must also be worth more than the half court by this many points (what a quick shot gives up against a set offence: a worse look, no screen, no second option); taken off the value of every break option before the choice.
export const BREAK_VALUE_PREMIUM = 0.45;
// The gather and the release of a shot taken on the break, in seconds: the defence keeps running for this long after the shooter arrives.
export const SHOT_PREP_SECONDS = 0.8;
// A man who takes the ball by a steal is already running: this share of his acceleration (0 standing, 1 at the top of the curve) is behind him when the race starts. Only the thief gets it. 1 is the physical limit; 0.5 gave 26% breaks off steals, 1 gives 35% (rebounds 29%).
export const STEAL_HEAD_START = 1;
// After a steal the two who lost the ball (the passer and his receiver) were watching it: this many seconds pass before they start to turn and run.
export const STEAL_REACTION_SECONDS = 0.25;

// The defence switches men on a break (POS-06, flow/breakSwitch.js): the matchup (points the man's best shot, at the rim, is worth against the defender) must look better by
// more than the threshold, as the defence sees it: the true value plus noise that shrinks with the defenders' defensiveIQ.
export const BREAK_SWITCH_THRESHOLD = 0.05;
export const BREAK_NOISE_BASE = 0.12;
export const BREAK_NOISE_PER_IQ = 0.003;
export const BREAK_NOISE_MIN = 0.01;
export const BREAK_IQ_REFERENCE_RATING = 60;
// A defender who would get to the rim later than the man he guards costs this many points a second, in the break's switch and in the rebound's call to retreat (the race: reaction, turn, carried speed, acceleration; first guess, about what 0.03 a foot was at a run).
export const BREAK_LATE_POINTS_PER_SECOND = 0.5;

// The break's defence: the priority is to get into the defended half (the half-court line, in feet from the end line of the defended basket: half of COURT_LENGTH_FEET) and only then to be on the
// line between his man and the basket. While his man is still behind that line the defender aims at a point on the line man-to-basket at BREAK_ENTRY_FEET (inside the half); once the man is in
// the half he aims at his stance against him, with the cushion of a running man (movers/cushion.js). Each defender reads his man again every second (the follow), so his aim lags the man's run
// by about BREAK_FOLLOW_LAG_SECONDS when the value of a catch is worked out. First guesses.
export const BREAK_HALF_LINE_FEET = 47;
export const BREAK_ENTRY_FEET = 42;
export const BREAK_FOLLOW_LAG_SECONDS = 1;
