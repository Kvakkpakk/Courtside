// How court3 turns engine seconds into court milliseconds (the two clocks, court-model-v3-schema.md section 4). First guesses.
// One engine unit is shown for this many milliseconds, and no segment between two frames is shorter than the minimum.
export const COURT_MS_PER_UNIT = 700;
export const COURT_MIN_SEGMENT_MS = 450;
// The camera turn (decided 25 Dec): the court is fixed and the camera turns 180 degrees when the possession changes. During the turn the court clock freezes
// unless the change already has dead time (a made basket).
export const TURN_FREEZE_MS = 600;
