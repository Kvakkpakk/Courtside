// The groups of the player card, one column each (Ola: "3PT and mid-range in the same column"). Every attribute of playerConfig.js must be in
// exactly one group; the order inside a group is the order of the column.
export const STAT_GROUPS = [
  { title: "Shooting", stats: ["threePoint", "midRange", "offTheDribble", "fadeaway", "freeThrow"] },
  { title: "Finishing", stats: ["layup", "dunk", "hook", "postControl"] },
  { title: "Playmaking", stats: ["ballHandling", "passing", "passIQ", "onBallIQ", "offBallIQ"] },
  { title: "Perimeter D", stats: ["perimeterDefense", "screenNavigation", "hands", "passingLanes", "defensiveIQ"] },
  { title: "Inside D", stats: ["postDefense", "rimProtection", "block", "offensiveRebounding", "defensiveRebounding"] },
  { title: "Athleticism", stats: ["speed", "lateralQuickness", "strength", "vertical", "stamina"] },
];
