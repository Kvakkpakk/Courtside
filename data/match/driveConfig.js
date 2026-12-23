// The drive. A drive moves the ball handler one step toward the rim, along the line from where he is to the rim.
// All numbers are first guesses, to tune in the harness. See docs/planned/match.md.

// Where a handler can drive to from each zone: { left, center, right }, each a zone id. "left" means toward smaller x.
// The side comes from where his defender stands (the tilt): the handler drives to the open side. A defender who is centered
// blocks, and the handler drives down the center. A missing side uses the center. A zone that is not listed has no drive.
// A step takes him from the three-point line to the mid-range, and from there inside (the rim zone, for a layup or dunk).
export const DRIVE_TARGETS = {
  cornerLeft: { center: "rim" },
  cornerRight: { center: "rim" },
  wingLeft: { left: "rim", center: "elbowLeft", right: "highPost" },
  wingRight: { left: "highPost", center: "elbowRight", right: "rim" },
  top: { left: "elbowLeft", center: "highPost", right: "elbowRight" },
  elbowLeft: { center: "rim" },
  elbowRight: { center: "rim" },
  highPost: { center: "rim" },
  // From a block there is no way straight through the defender: he needs a post move to either side (Ola). The names are below.
  blockLeft: { left: "rim", right: "rim" },
  blockRight: { left: "rim", right: "rim" },
};

// The post move a drive step from a block is, by the side of the step. On the left block the left side is toward the baseline
// (a drop step) and the right side toward the middle (a spin); it is the other way round on the right block.
export const DRIVE_POST_MOVE_NAMES = {
  blockLeft: { left: "drop step", right: "spin" },
  blockRight: { left: "spin", right: "drop step" },
};

// One drive step costs this many actions of the possession (a pass costs 1). Ola: half an action.
export const DRIVE_STEP_COST = 0.5;
// The chance the handler loses the ball on a drive step, times 1.5 minus his normalized ballHandling.
// A placeholder, like the other card turnover chances.
export const DRIVE_TURNOVER_CHANCE = 0.06;

// Reading the defender. along is how many feet he is ahead of the handler on the line to the rim (negative: behind him),
// across is how many feet he is to the side of that line (positive toward larger x).
// A defender with along at or below DRIVE_BEATEN_ALONG_FEET is behind the handler: he is beaten.
export const DRIVE_BEATEN_ALONG_FEET = 0.5;
// A defender this far to the side (or more) of the line has left the handler a clear lane on the other side.
export const DRIVE_CLEAR_ACROSS_FEET = 4;
// Separation in feet before the ratings: a beaten defender gives DRIVE_BEATEN_BASE_FEET plus the feet he is behind
// (up to DRIVE_BEATEN_EXTRA_MAX_FEET). A defender ahead gives up to DRIVE_OFFSET_FEET for a fully clear lane,
// and a centered one costs the handler up to DRIVE_BLOCK_FEET (separation never goes below 0).
export const DRIVE_BEATEN_BASE_FEET = 1.5;
export const DRIVE_BEATEN_EXTRA_MAX_FEET = 3;
export const DRIVE_OFFSET_FEET = 2;
export const DRIVE_BLOCK_FEET = 3;
// Ratings. Burst is a race over the length of the step (raceConfig.js; quickness for a short step, speed for a long one) and gives
// the handler the seconds he is ahead * his top speed * DRIVE_RACE_SEPARATION_SHARE feet. Skill is his ballHandling (Ola: the drive is
// speed, quickness and ball handling, offTheDribble is a pull-up stat) against the defender's perimeterDefense. Each point of difference gives this many feet. A rating that is missing is 55.
export const DRIVE_RACE_SEPARATION_SHARE = 0.3;
export const DRIVE_SKILL_FEET_PER_RATING = 0.04;
export const DRIVE_DEFAULT_RATING = 55;
// A drive into a defender who is in the way is stopped (Ola: a defender in the middle of the lane makes it really hard to drive).
// When the feet he gets come out below zero, the chance that the drive is stopped is that many feet divided by DRIVE_STOP_FEET,
// at most DRIVE_STOP_MAX_CHANCE. A stopped drive costs the half action, he stays where he is, and has a chance of losing the ball.
export const DRIVE_STOP_FEET = 3;

// A successful isolation leaves the defender off balance (Ola). It is random which way: with this chance all of the separation
// the card gives is a sideways offset of the defender (the next drive can use it), otherwise it is plain openness for the shot.
export const DRIVE_ISOLATION_OFFSET_CHANCE = 0.5;

// The read (Ola: a read filter on the drive). The handler sees each lane in turn, best first, with this chance and takes
// the first one he sees (the last one if he sees none). The chance is DRIVE_READ_BASE_CHANCE at his onBallIQ of
// DRIVE_READ_REFERENCE_RATING and DRIVE_READ_PER_RATING more for each point above (less below), kept between the min and max.
export const DRIVE_READ_REFERENCE_RATING = 55;
export const DRIVE_READ_BASE_CHANCE = 0.75;
export const DRIVE_READ_PER_RATING = 0.01;
export const DRIVE_READ_MIN_CHANCE = 0.4;
export const DRIVE_READ_MAX_CHANCE = 0.97;
export const DRIVE_STOP_MAX_CHANCE = 0.9;
export const DRIVE_STOPPED_TURNOVER_CHANCE = 0.12;
// A beaten defender runs after the handler. He takes back this share of the distance he covers in the time of a drive step
// (his speed and lateral quickness, see getStepFeet in defense.js).
export const DRIVE_RECOVER_SHARE = 0.5;
export const DRIVE_MAX_FEET = 9;

// A defender standing on his man (within DRIVE_GUARD_RANGE_FEET of him) is guarding: he counts as DRIVE_GUARD_FEET
// in front of the handler on the line to the rim. Without it a defender on the spot of his man would count as beaten.
export const DRIVE_GUARD_FEET = 2;
export const DRIVE_GUARD_RANGE_FEET = 1;

// The post drive. A handler in one of these zones drives with his post game instead of the perimeter game (Ola):
// his side is the average of speed, lateral quickness, strength and postControl, his defender's side is the average of
// postDefense and strength, and lateral quickness does not count for the defender.
// Each point of difference gives DRIVE_POST_FEET_PER_RATING feet, in place of the burst and skill feet of the perimeter drive.
// A post move (drop step or spin) is not a drive past a defender who stands off the line: the defender is on the post player's back.
// So it starts from DRIVE_POST_BASE_FEET of room (not the penalty a perimeter drive gets for a defender in the way), plus
// DRIVE_POST_OFFSET_FEET for a defender who is clearly on the other side, plus the rating difference. A negative result is a stop.
// Tuning knob (Ola): raise the base to make the move succeed more often, and the post-up creates more rim attempts.
export const DRIVE_POST_BASE_FEET = 0.5;
export const DRIVE_POST_OFFSET_FEET = 2.5;
export const DRIVE_POST_ZONES = ["blockLeft", "blockRight"];
export const DRIVE_POST_FEET_PER_RATING = 0.05;
