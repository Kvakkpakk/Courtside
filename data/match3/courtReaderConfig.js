// How court3 turns engine seconds into court milliseconds (the two clocks, court-model-v3-schema.md section 4). First guesses.
// One engine unit is shown for this many milliseconds, and no segment between two frames is shorter than the minimum.
export const COURT_MS_PER_UNIT = 700;
export const COURT_MIN_SEGMENT_MS = 450;
// The camera turn (decided 25 Dec): the court is fixed and the camera turns 180 degrees when the possession changes. During the turn the court clock freezes
// unless the change already has dead time (a made basket).
export const TURN_FREEZE_MS = 600;
// Between two periods the ten walk from where the last period ended to the tip-off or throw-in formation at this speed (feet per engine second); the court clock runs for it. Nobody is placed on the floor from nowhere (Ola, 27 Dec).
export const PERIOD_WALK_FEET_PER_SECOND = 12;
// A substitution (Ola, 27 Dec: nobody appears on the floor from nowhere): the man who goes out walks to the bench side, the man who comes in walks on from it, at this speed (feet per engine second).
export const SUB_WALK_FEET_PER_SECOND = 10;
// The benches are not decided yet (placeholder, Ola 27 Dec: "gonna be"): both on one sideline (-1 or 1, the sign of the engine's y), outside it by this many feet, each team at its own x.
// Everyone who leaves or enters walks to or from his own team's bench, whatever side of the floor he stood on. The court's half width (the engine's y runs from -25 to 25).
export const SUB_BENCH_OFFSET_FEET = 4;
export const SUB_BENCH_SIDE = -1;
export const SUB_BENCH_X = Object.freeze({ home: 16, away: 78 });
export const SIDELINE_HALF_WIDTH_FEET = 25;
