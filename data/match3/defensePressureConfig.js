// What the defence does to a pass (first guesses, to tune at recalibration). There is no steal gamble: a steal is the ball lost on a dribble (drive/ballLoss.js) or a bad pass that hits
// the defender in its way (drive/passing.js).

// Pass difficulty (PASS-01, LANE-01), as chance of a bad pass on top of the passer's own: each defender in the lane adds by how near the line he stands (1 on it, 0 at LANE_WIDTH_HEXES
// tiles from it). Nothing else makes a pass fail (no base chance, no length, no pressure on the passer: his own man near the line counts as a defender in the lane). Never above
// PASS_FAIL_CAP. All in tiles (movers/laneGap.js); a tile is 1.5 ft.
export const LANE_WIDTH_HEXES = 5;
// Only a defender this near the pass line makes the pass fail more (1 on it, 0 at this width). Narrower than LANE_WIDTH_HEXES, which the steal gamble and the bad-pass hit keep.
export const LANE_FAIL_WIDTH_HEXES = 3;
export const LANE_FAIL_PER_DEFENDER = 0.12;
// The share of a defender's read of a lane that is his wingspan (the rest is his passingLanes).
export const LANE_WINGSPAN_SHARE = 0.25;
export const PASS_FAIL_CAP = 0.5;

// The rating that counts as average for the defender's hands (the ball lost on a dribble, drive/ballLoss.js) and for his passingLanes (what he does to a pass through his lane, drive/passSkill.js).
export const RATING_REFERENCE = 55;
