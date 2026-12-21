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
