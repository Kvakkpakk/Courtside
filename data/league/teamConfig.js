// Number of teams in the league.
export const TEAM_COUNT = 16;

// How much weaker the bench is than the starters, in ceiling points.
const BENCH_CEILING_SHIFT = -6;

// One entry per roster spot. position is a position ("pg", "sg", "sf", "pf", "c")
// or "any" for a random position. More criteria can be added to an entry later.
// The first five are the starters, the rest the bench. ceilingShift moves every ceiling of that slot,
// so bench players are weaker than starters. Leave it out for no shift.
export const ROSTER_TEMPLATE = [
  { position: "pg" },
  { position: "sg" },
  { position: "sf" },
  { position: "pf" },
  { position: "c" },
  { position: "pg", ceilingShift: BENCH_CEILING_SHIFT },
  { position: "sg", ceilingShift: BENCH_CEILING_SHIFT },
  { position: "sf", ceilingShift: BENCH_CEILING_SHIFT },
  { position: "pf", ceilingShift: BENCH_CEILING_SHIFT },
  { position: "c", ceilingShift: BENCH_CEILING_SHIFT },
  { position: "any", ceilingShift: BENCH_CEILING_SHIFT },
  { position: "any", ceilingShift: BENCH_CEILING_SHIFT },
];

// The number of players on each team follows from the template.
export const ROSTER_SIZE = ROSTER_TEMPLATE.length;

// Players without a team at the start. This is the size when all rosters are full: empty roster
// spots add to the pool later, so rostered players plus the pool stay a fixed total.
// The pool is kept thin on purpose, so depth costs real cap space.
export const FREE_AGENT_POOL_SIZE = 40;

// How much weaker the free agents are. Every ceiling is moved down by this many points.
export const FREE_AGENT_CEILING_SHIFT = -16;

// How many of the first roster spots are starters.
export const STARTER_COUNT = 5;

// Team dials. Every team draws three dials when the league is created, so teams differ from each other.
// Age lean: years added to the average age of the team's players (positive is a veteran team).
export const TEAM_AGE_LEAN_SPREAD = 2.5;
export const TEAM_AGE_LEAN_MAX = 5;
// Strength: ceiling points added to every player on the team (positive is a strong team).
export const TEAM_STRENGTH_SPREAD = 2.5;
export const TEAM_STRENGTH_MAX = 5;
// Star power, from -1 (deep: stronger bench, weaker starters) to +1 (star-led: one star,
// stronger starters, weaker bench). Ceiling points at full star power:
export const STAR_POWER_STARTER_SHIFT = 2; // added to starters, taken from the bench
export const STAR_POWER_STAR_BONUS = 8; // extra for the one star (only when star-led)

// The thresholds for the labels in teamProfile.js.
export const AGE_LABEL_YEARS = 2; // age lean at or beyond this is "Veteran" or "Young"
export const SHAPE_LABEL_POWER = 0.35; // star power at or beyond this is "Star-led" or "Deep"
export const STRENGTH_LABEL_POINTS = 2.5; // strength at or beyond this is "Strong" or "Weak"
