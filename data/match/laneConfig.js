// The passing lane: the straight line from the passer to the receiver.
// A defender counts as being in the lane when he stands within LANE_WIDTH_FEET of that line.
// His weight falls off linearly: 1 on the line, 0 at the edge of the lane.
// Used for both how hard a pass is to complete (see passConfig.js) and how hard a teammate is to see (see visionConfig.js).
export const LANE_WIDTH_FEET = 8;
