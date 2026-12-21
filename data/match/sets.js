// Sets are formations: they define where each of the 5 players starts a possession.
// Plays such as the flop are actions run out of a set, and are not sets.
// Each slot has a zone, the positions that suit it best (first is the best fit) and
// optionally playtypes that suit it (a player with one of them in his loadout gets a bonus).
// This only sets the default. The user can swap players in a set (see js/match/setAssignment.js).
export const sets = {
  horns: {
    label: "Horns",
    slots: [
      { zone: "top", positions: ["pg", "sg"], playtypes: ["pickAndRoll"] },
      { zone: "wingLeft", positions: ["sg", "sf"], playtypes: ["spotUp"] },
      { zone: "wingRight", positions: ["sf", "sg"], playtypes: ["spotUp"] },
      { zone: "elbowLeft", positions: ["pf", "c"], playtypes: ["popper", "roller"] },
      { zone: "elbowRight", positions: ["c", "pf"], playtypes: ["roller", "popper"] },
    ],
  },
  fiveOut: {
    label: "5-out",
    slots: [
      { zone: "top", positions: ["pg", "sg"], playtypes: ["isolation"] },
      { zone: "wingLeft", positions: ["sg", "sf"], playtypes: ["spotUp"] },
      { zone: "wingRight", positions: ["sf", "sg"], playtypes: ["spotUp"] },
      { zone: "cornerLeft", positions: ["sf", "sg"], playtypes: ["spotUp"] },
      { zone: "cornerRight", positions: ["pf", "sf"], playtypes: ["spotUp", "popper"] },
    ],
  },
  fourOutOneIn: {
    label: "4-out, 1-in",
    slots: [
      { zone: "top", positions: ["pg", "sg"], playtypes: ["pickAndRoll"] },
      { zone: "wingLeft", positions: ["sg", "sf"], playtypes: ["spotUp"] },
      { zone: "wingRight", positions: ["sf", "sg"], playtypes: ["spotUp"] },
      { zone: "cornerRight", positions: ["pf", "sf"], playtypes: ["spotUp"] },
      { zone: "blockLeft", positions: ["c", "pf"], playtypes: ["lowPost"] },
    ],
  },
  highLow: {
    label: "High-low",
    slots: [
      { zone: "highPost", positions: ["pf", "c"], playtypes: ["screener"] },
      { zone: "blockRight", positions: ["c", "pf"], playtypes: ["lowPost", "cutter"] },
      { zone: "top", positions: ["pg", "sg"], playtypes: ["pickAndRoll"] },
      { zone: "wingLeft", positions: ["sg", "sf"], playtypes: ["spotUp"] },
      { zone: "wingRight", positions: ["sf", "sg"], playtypes: ["spotUp"] },
    ],
  },
  box: {
    label: "Box",
    slots: [
      { zone: "blockLeft", positions: ["c", "pf"], playtypes: ["screener"] },
      { zone: "blockRight", positions: ["pf", "c"], playtypes: ["screener"] },
      { zone: "elbowLeft", positions: ["sg", "sf"], playtypes: ["offScreenShooter"] },
      { zone: "elbowRight", positions: ["sf", "sg"], playtypes: ["offScreenShooter", "cutter"] },
      { zone: "top", positions: ["pg", "sg"], playtypes: ["pickAndRoll"] },
    ],
  },
};

export const setIds = Object.keys(sets);
