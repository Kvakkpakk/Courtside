// Number of teams in the league.
export const TEAM_COUNT = 16;

// One entry per roster spot. position is a position ("pg", "sg", "sf", "pf", "c")
// or "any" for a random position. More criteria can be added to an entry later.
export const ROSTER_TEMPLATE = [
  { position: "pg" },
  { position: "sg" },
  { position: "sf" },
  { position: "pf" },
  { position: "c" },
];

// The number of players on each team follows from the template.
export const ROSTER_SIZE = ROSTER_TEMPLATE.length;
