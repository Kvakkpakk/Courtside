// The fast break (js/match3/flow/transition.js). First guesses, to tune; nothing here is a chance of a break: whether there is one is the ball carrier's decision from the floor.
// The spots a runner can take (zone ids): the rim and the two corners; a trailer and the wings come with the plays that use them.
export const BREAK_SPOTS = ["rim", "cornerLeft", "cornerRight"];
// What setting up in the half court is worth to the carrier when he weighs it against a pass or a run (points per possession; the slice's measured value, about 0.9).
export const HALF_COURT_FALLBACK_POINTS = 0.9;
// A runner who is not ahead of his defender by at least this many seconds at the spot is not an option.
export const MIN_LEAD_SECONDS = 0.2;
// A break must also be worth more than the half court by this many points (what a quick shot gives up against a set offence: a worse look, no screen, no second option); taken off the value of every break option before the choice.
export const BREAK_VALUE_PREMIUM = 0.45;
// The gather and the release of a shot taken on the break, in seconds: the defence keeps running for this long after the shooter arrives.
export const SHOT_PREP_SECONDS = 0.8;
// A man who takes the ball by a steal is already running: this share of his acceleration (0 standing, 1 at the top of the curve) is behind him when the race starts (Ola, 26 Dec 12:59: option 1). Only the thief gets it. 1 is the physical limit; 0.5 gave 26% breaks off steals, 1 gives 35% (rebounds 29%).
export const STEAL_HEAD_START = 1;
// After a steal the two who lost the ball (the passer and his receiver) were watching it: this many seconds pass before they start to turn and run (Ola, 26 Dec 13:30: only they, not the other three).
export const STEAL_REACTION_SECONDS = 0.25;

// The defence switches men on a break (POS-06, flow/breakSwitch.js): the matchup (points the man's best shot, at the rim, is worth against the defender) must look better by
// more than the threshold, as the defence sees it: the true value plus noise that shrinks with the defenders' defensiveIQ. Values carried from data/match/matchupConfig.js.
export const BREAK_SWITCH_THRESHOLD = 0.05;
export const BREAK_NOISE_BASE = 0.12;
export const BREAK_NOISE_PER_IQ = 0.003;
export const BREAK_NOISE_MIN = 0.01;
export const BREAK_IQ_REFERENCE_RATING = 60;
// A defender cannot take a man who is far from him: the defence sees each pair costing this many points a foot between the two as they stand when the break starts (first guess).
export const BREAK_SWITCH_FEET_COST = 0.03;
