// What a posterizer does (Ola: "make it"; first guesses, to tune). See docs/planned/match.md.
// A dunk over a defender (see POSTERIZER_* in outcomeConfig.js) shakes him: for the next possessionsShaken possessions his defensive
// stats are lowered by up to shakenPenalty points (the penalty fades in a straight line to 0 as the possessions pass). The stats
// are the ones in shakenStats. A second dunk over him starts the count again; it does not stack.
export const POSTERIZER_SHAKEN = {
  possessionsShaken: 6,
  shakenPenalty: 8,
  shakenStats: ["perimeterDefense", "postDefense", "rimProtection", "defensiveIQ"],
};
