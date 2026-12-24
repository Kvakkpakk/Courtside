// How a new game begins (Ola, 24 Dec): the mode first, then the league (a new one or the world of a save), then the team preview or the creation of a player or journalist.

// The ways a created player can start (js/league/startPlayer.js). ages: the youngest and oldest he can be made.
export const PLAYER_STARTS = [
  { id: "academy", label: "In an academy pool", ages: [18, 19], text: "You apply to up to " + 3 + " academies and they pick you, or not. A pick puts you in that academy's class for the next draft. Not picked, you are a free agent hanging around the pool." },
  { id: "draft", label: "Straight into the draft", ages: [19, 22], text: "You are a prospect in the next draft's class, from no academy. The teams pick by what they see in you. Undrafted, you stay in the pool." },
  { id: "team", label: "Directly on a team", ages: [20, 30], text: "You pick a team and start on its roster, in place of its weakest player, with a market contract." },
  { id: "freeAgent", label: "Free agent", ages: [20, 32], text: "You are in the pool. You pick the level of team that makes you offers, they make offers, and you take one. At the level of the pool nobody offers." },
];

export const POSITIONS = [
  { id: "pg", label: "Point guard" },
  { id: "sg", label: "Shooting guard" },
  { id: "sf", label: "Small forward" },
  { id: "pf", label: "Power forward" },
  { id: "c", label: "Center" },
];

// The talent of a created player: shifts the ceilings of the stats (the draft class averages PROSPECT_CEILING_AVERAGE in contractConfig.js, an established player 0).
export const TALENTS = [
  { id: "modest", label: "Modest", shift: -4 },
  { id: "typical", label: "Typical", shift: 0 },
  { id: "gifted", label: "Gifted", shift: 4 },
];

// Academies: names and levels (points on the value scale added to the class mean that an applicant is measured against, see getAcademyChance).
export const ACADEMIES = [
  { id: 1, name: "North Coast Academy", level: 4 },
  { id: 2, name: "Harbour Youth Institute", level: 2 },
  { id: 3, name: "Valley Basketball School", level: 0 },
  { id: 4, name: "Highland Prep", level: -1 },
  { id: 5, name: "Riverside Development Camp", level: -3 },
  { id: 6, name: "Old Mill Academy", level: 1 },
  { id: 7, name: "Lakeside Hoops Project", level: -5 },
];
export const ACADEMY_APPLY_LIMIT = 3;
// The chance an academy picks him: 0.5 when his value is at the class mean plus its level, ACADEMY_SLOPE per point of value above it (0.05 to 0.95).
export const ACADEMY_SLOPE = 0.06;

// Free agent start: the levels of teams by circuit-style strength rank (how many teams each), and how many offers he gets.
export const FREE_AGENT_LEVELS = [
  { id: "top", label: "Top teams", from: 0, count: 5 },
  { id: "middle", label: "Middle teams", from: 5, count: 6 },
  { id: "bottom", label: "Bottom teams", from: 11, count: 5 },
  { id: "pool", label: "The pool (nobody offers)", from: 0, count: 0 },
];
export const FREE_AGENT_OFFERS = 3;

export const JOURNALIST_AGE = 30;

// What an owner expects, by the expected finish of the preseason tag (the first row whose maxRank is not below it). Low patience adds the second sentence.
export const EXPECTATIONS = [
  { maxRank: 3, label: "Title contender", text: "The owner expects a run at the Cup." },
  { maxRank: 8, label: "Cup field", text: "The owner expects a place among the top 8." },
  { maxRank: 12, label: "Middle of the pack", text: "The owner expects progress and a decent finish." },
  { maxRank: 16, label: "Building", text: "The owner expects development more than wins." },
];
export const IMPATIENT_BELOW = 40;
export const IMPATIENT_TEXT = " He is not a patient man.";
export const PATIENT_FROM = 65;
export const PATIENT_TEXT = " He is patient.";
