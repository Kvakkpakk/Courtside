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
  blockLeft: { center: "rim" },
  blockRight: { center: "rim" },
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
// Ratings. Burst is the average of speed and lateral quickness, skill is the average of offTheDribble and ballHandling
// against the defender's perimeterDefense. Each point of difference gives this many feet. A rating that is missing is 55.
export const DRIVE_BURST_FEET_PER_RATING = 0.06;
export const DRIVE_SKILL_FEET_PER_RATING = 0.04;
export const DRIVE_DEFAULT_RATING = 55;
// A beaten defender runs after the handler. He takes back this share of the distance he covers in the time of a drive step
// (his speed and lateral quickness, see getStepFeet in defense.js).
export const DRIVE_RECOVER_SHARE = 0.5;
export const DRIVE_MAX_FEET = 9;
