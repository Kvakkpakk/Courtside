// Denying the pass. A defender whose man is a pass away from the ball may leave the guarding stance and
// stand in the passing lane, ball side of his man. First guesses, not tuned.

// The men who can be denied: a pass away, between these feet from the ball (nearer is the ball's own defender, further is a skip pass).
export const DENY_MIN_FEET = 10;
export const DENY_MAX_FEET = 30;
// Where he stands: this many feet from his man toward the ball (two hexes).
export const DENY_FEET = 3;
// ... and then this many feet sideways toward the line from his man to the rim (one hex): beside the lane, not in it, on the side the back door opens.
export const DENY_RIM_SIDE_FEET = 1.5;
// What it risks, in points off the value of denying: the back door (a cut to the rim behind the denier) is worth this to the man at a cutter card of 0 and (1 + CARD_SHARE) times at 1.
export const DENY_BACKDOOR_POINTS = 0.19;
export const DENY_BACKDOOR_CARD_SHARE = 1;
// The scheme's own press level adds this to the value (a scheme that presses on the inbound denies on the floor): deny and full.
export const DENY_SCHEME_BONUS = 0.06;
// A cut to the rim by the man whose defender denies gets him this many seconds before his defender reacts (the denier is turned toward the ball).
export const DENY_BACKDOOR_DELAY_SECONDS = 0.7;
