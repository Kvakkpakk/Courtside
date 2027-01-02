// The double team on the post. The defence doubles when it lowers what the offence gets by more than
// DOUBLE_MARGIN_POINTS, read with noise (DOUBLE_NOISE_POINTS at a defensiveIQ of 50, less with more IQ in the two defenders); the scheme's `postDouble` is "never", "read" or "always". The doubler
// is the defender who leaves the least for the offence, and he stands DOUBLE_FEET from the post man at the end of the back-down (as far as his speed takes him). First guesses.
export const DOUBLE_MARGIN_POINTS = 0.03;
export const DOUBLE_NOISE_POINTS = 0.06;
export const DOUBLE_CANDIDATES = 3;
export const DOUBLE_FEET = 2.5;
// How far off the post man's defender the doubler may stand (the paths keep everyone MIN_PATH_FEET apart): tried round the post man in steps of this many degrees.
export const DOUBLE_ANGLE_STEP = 45;
