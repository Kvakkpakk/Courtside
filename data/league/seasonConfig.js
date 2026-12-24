// The season (Ola's design, see docs/planned/league.md). Tuning numbers live here.

// The steps of a season in order. "tournament" steps play a placement tree, "window" steps are the trade windows
// (before tournaments 1, 2 and 3, not before 4 or the Cup), "break" steps are Progression Breaks (after tournaments 2 and 4).
export const SEASON_STEPS = [
  { id: "window1", kind: "window", label: "Trade window 1" },
  { id: "tournament1", kind: "tournament", number: 1, label: "Tournament 1", name: "The Evergreen", slogan: "The Open Throne", season: "Autumn" },
  { id: "window2", kind: "window", label: "Trade window 2" },
  { id: "tournament2", kind: "tournament", number: 2, label: "Tournament 2", name: "The First Frost", slogan: "Underdogs First", season: "Winter" },
  { id: "break1", kind: "break", label: "Progression Break" },
  { id: "window3", kind: "window", label: "Trade deadline" },
  { id: "tournament3", kind: "tournament", number: 3, label: "Tournament 3", name: "The Full Bloom", slogan: "Rotation Test", season: "Late winter, spring", minutesCap: 28 },
  { id: "tournament4", kind: "tournament", number: 4, label: "Tournament 4", name: "The Last Light", slogan: "Eight Will Enter", season: "Early summer" },
  { id: "break2", kind: "break", label: "Progression Break" },
  { id: "cup", kind: "cup", label: "The Cup", name: "The Coronation", slogan: "All Eyes on the Crown", season: "Full summer" },
  { id: "offseason", kind: "offseason", label: "Offseason" },
];

// Circuit points for the finish in a tournament, from rank 1 to rank 16 (160 down to 10 in steps of 10).
export const CIRCUIT_POINTS_TOP = 160;
export const CIRCUIT_POINTS_STEP = 10;

// How many teams reach the Cup (top of the circuit points), single elimination, seeded by circuit points.
export const CUP_TEAMS = 8;
// Every Cup match is a best of three (Ola, 24 Dec): the first to CUP_WINS wins.
export const CUP_WINS = 2;

// Tournament rounds. A placement tree of 16 teams has 4 rounds: each group splits into winners and losers every round.
export const TOURNAMENT_ROUNDS = 4;

// Who picks first in a round (see js/season/tournament.js): in tournament 1 the top seed, later the bottom team of the previous tournament.
export const FIRST_PICK = { 1: "top", 2: "bottom", 3: "bottom", 4: "top" };

// Tournaments with regular seeding (Ola, 24 Dec): nobody picks, the best seed plays the worst remaining seed in every group (1 against 16, 2 against 15 and so on).
export const SEEDED_TOURNAMENTS = [4];
// The circuit points of a tournament are multiplied (rounded): tournament 4 counts one and a half times.
export const CIRCUIT_POINTS_MULTIPLIER = { 4: 1.5 };

// The AI picks the opponent it is most likely to beat. This noise (in strength points) makes it miss a little.
export const PICK_NOISE = 2;

// The seed of a match is its tournament and game number, so the same league and the same answers always give the same season.
export const MATCH_SEED_BASE = 1000;

// Every step has a seasonal name (name) and a slogan (slogan, Ola 24 Dec). Tournament 1's slogan is the reign: it is named after how long the Cup winner has held the throne (Ola, 24 Dec): by the number of Cup wins in a row by the same team. A first-time champion that finished
// outside the top PRETENDER_RANK of the circuit points is "the pretender". From REIGN_DYNASTY_FROM wins in a row it is "The {team} Dynasty" ({team} is the nickname).
// Before any Cup there is no throne.
export const REIGN_NAMES = {
  0: "The Open Throne", 1: "The First Reign", 2: "The Reign Continues", 3: "Dynastic Beginnings", 4: "The {team} Dynasty", 5: "The {team} Empire",
  6: "The Unbroken Line", 7: "Seven and Counting", 8: "The Eighth Wonder", 9: "Beyond the Throne", 10: "The Immortals",
};
// From REIGN_LAST_NAMED wins in a row this one repeats (with the team's name in it).
export const REIGN_LAST_NAMED = 10;
export const REIGN_BEYOND = "The {team} Era";
export const PRETENDER_NAME = "The Pretender";
export const PRETENDER_RANK = 4;
// The rule of a tournament that has one: step.minutesCap is the most minutes a player may play in a game of it.

// The calendar year the first season starts in (2026-27), for trophies and honors (js/shared/years.js): a trophy carries the year its season ends, so season 1 is 2027. The season counter itself stays 1, 2, 3.
export const FIRST_YEAR = 2026;
