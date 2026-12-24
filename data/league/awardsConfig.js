// The MVP of every tournament and the Cup (Ola, 24 Dec). Each has a title, a thing the MVP carries in his portrait until the next edition of that tournament is done (drawn in
// js/shared/avatar.js: crown on the head, blossom on the head, garland, sun medal, frost staff) and an emblem for the team that won it (honors below).
export const AWARDS = [
  { id: "t1", number: 1, title: "Garlanded", item: "an autumn garland", emblem: "\u2767", emblemName: "leaf", season: "autumn" },
  { id: "t2", number: 2, title: "Frostbearer", item: "the frost staff", emblem: "\u2744", emblemName: "snowflake", season: "winter" },
  { id: "t3", number: 3, title: "In Bloom", item: "a spring blossom", emblem: "\u2740", emblemName: "blossom", season: "spring" },
  { id: "t4", number: 4, title: "Sunbearer", item: "the sun medal", emblem: "\u2600", emblemName: "sun", season: "summer" },
  { id: "cup", number: null, title: "Crowned", item: "the crown", emblem: "\u265B", emblemName: "crown", season: "the Cup" },
];

// What a game of a player is worth for the vote: per game, by these weights.
export const SCORE_WEIGHTS = { points: 1, rebounds: 1.2, assists: 1.5, steals: 2, blocks: 2 };

// The Cup MVP, who wears the crown, is voted on the whole season among the players of the Cup winner: each tournament's per-game score counts by these weights (the last
// tournament and the Cup count more), averaged over the tournaments he played.
export const SEASON_WEIGHTS = { t1: 1, t2: 1, t3: 1, t4: 1.2, cup: 1.5 };

// Honors of a team (Ola, 24 Dec): every tournament won gives its emblem. HONOR_MERGE of one tier become one of the next (5 yellow become 1 purple).
export const HONOR_TIERS = [
  { id: "yellow", label: "yellow", color: "#f2c230" },
  { id: "purple", label: "purple", color: "#8a4fd0" },
  { id: "crimson", label: "crimson", color: "#d63a3a" },
  { id: "black", label: "black", color: "#303030" },
];
export const HONOR_MERGE = 5;

// The trophy cabinet of a team (Ola, 24 Dec): a trophy for every win, with the year on it; the colors of the trophies by tournament. The longer since the last trophy, the more dust and
// cobwebs: dust from DUST_FROM years, cobwebs from WEBS_FROM, thick webs and heavy dust from HEAVY_FROM. A team that never won counts the seasons played.
// Green for T1, blue T2, yellow T3, red T4, purple for the Cup. The rows of the cabinet go from the Cup at the top to T1 at the bottom.
export const TROPHY_COLORS = { t1: "#6f9a3a", t2: "#5aa7d6", t3: "#f2c230", t4: "#d84a4a", cup: "#b07cf0" };
export const CABINET_ROWS = ["cup", "t4", "t3", "t2", "t1"];
export const DUST_FROM = 2;
export const WEBS_FROM = 4;
export const HEAVY_FROM = 7;
