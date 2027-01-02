// The level of the shot odds against the NBA table of the closest defender. Match3 only, the
// engine's constants (data/match/outcomeConfig.js) stay as they are. A first guess; 0 turns each off.
// LEVEL_OFFSET is added to every shot of the kind; OPEN_LEVEL_OFFSET is added in proportion to how open the shot is
// (the open bands were 5-9 points over), so the gap between a tight and an open shot stays about the NBA's 12 points. An offset on the open side alone made a tight shot of a shooter with the
// contested-shooter card against a weak defender better than an open one.
export const LEVEL_OFFSET = { three: 0, mid: 0, rim: 0.39, post: 0 };
export const OPEN_LEVEL_OFFSET = { three: 0, mid: 0, rim: -0.14, post: 0 };
