import { getAllShapes, getShapeKey } from "../../js/match/shapes.js";

// Sets are formations: they define where each of the 5 players starts a possession.
// Plays such as the flop are actions run out of a set, and are not sets.
// Each slot has a zone, the positions that suit it best (first is the best fit) and
// optionally playtypes that suit it (a player with one of them in his loadout gets a bonus).
// This only sets the default. The user can swap players in a set (see js/match/setAssignment.js).
const namedSets = {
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

// All the shapes are playable sets (Ola, 24 Dec): the five above are the named ones, and every other shape gets slots from the defaults of its zones.
// The positions and playtypes of a zone are what suits it best (a guard at the top, a big at a block), the same as in the named sets.
const ZONE_DEFAULTS = {
  top: { label: "Top", positions: ["pg", "sg"], playtypes: ["pickAndRoll"] },
  wingLeft: { label: "Wing L", positions: ["sg", "sf"], playtypes: ["spotUp"] },
  wingRight: { label: "Wing R", positions: ["sf", "sg"], playtypes: ["spotUp"] },
  cornerLeft: { label: "Corner L", positions: ["sf", "sg"], playtypes: ["spotUp"] },
  cornerRight: { label: "Corner R", positions: ["sf", "pf"], playtypes: ["spotUp"] },
  elbowLeft: { label: "Elbow L", positions: ["pf", "c"], playtypes: ["popper", "roller"] },
  elbowRight: { label: "Elbow R", positions: ["c", "pf"], playtypes: ["roller", "popper"] },
  blockLeft: { label: "Block L", positions: ["c", "pf"], playtypes: ["lowPost"] },
  blockRight: { label: "Block R", positions: ["pf", "c"], playtypes: ["lowPost", "cutter"] },
  highPost: { label: "High post", positions: ["pf", "c"], playtypes: ["screener"] },
};

export const sets = { ...namedSets };
const namedKeys = new Set(Object.values(namedSets).map(function (set) { return getShapeKey(set.slots.map(function (slot) { return slot.zone; })); }));
for (const shape of getAllShapes()) {
  if (namedKeys.has(shape.key)) {
    continue;
  }
  sets["shape:" + shape.key] = {
    label: shape.family + ": " + shape.zones.map(function (zone) { return ZONE_DEFAULTS[zone].label; }).join(", "),
    generated: true,
    slots: shape.zones.map(function (zone) { return { zone: zone, positions: ZONE_DEFAULTS[zone].positions, playtypes: ZONE_DEFAULTS[zone].playtypes }; }),
  };
}

export const setIds = Object.keys(sets);
