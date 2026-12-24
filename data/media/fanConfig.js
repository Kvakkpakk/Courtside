// The fan pool (Ola, 24 Dec). The fans are a representation of the league's fans, not people: a number (the pool) and what share of them care about each thing (the values, 0 to 100).
// "Ego 80" means about 80% of the pool follows individuals. The values are drawn per save, so one save's fans love hard fouls and another's love shooting efficiency.
// The fans have no ids or faces. They give: how many fans a team or a player has, how many read a story, and so on how big a paper is.

// The pool: the size of the league's fan base, drawn per save. Scaled like the ratings (Ola, 24 Dec): the hard maximum is 150 million (about what the biggest star has in followers),
// a save's start is drawn up to POOL_TYPICAL_TOP of it (high 80%), and growing past that takes something wild (see POOL_WILD_FIT): the biggest star, winning, the
// kind of basketball the fans like, being liked, the headlines, all at once. Past the typical top the growth also thins out toward the maximum.
export const POOL_MAX = 150000000;
export const POOL_TYPICAL_TOP = 0.88;
export const POOL_WILD_FIT = 0.7;
export const POOL_AVERAGE = POOL_MAX * POOL_TYPICAL_TOP / 1.7;
export const POOL_FACTOR_MIN = 0.5;
export const POOL_FACTOR_MAX = 1.7;
export const POOL_ROUND = 1000;

// A value is drawn between these (nobody cares about nothing, nobody about everything).
export const VALUE_MIN = 10;
export const VALUE_MAX = 90;

// The values. "topics" says which event types of the news they are interested in (weights 0 to 1).
export const FAN_VALUES = [
  { id: "loyalty", label: "Loyalty to a team", text: "Fans who follow one team through anything.", topics: {} },
  { id: "ego", label: "Ego: following individuals", text: "Fans who follow people, not teams: the stars, the characters.", topics: { nickname: 0.6, star: 0.5 } },
  { id: "winning", label: "Winning", text: "Fans who care about results and titles.", topics: { champion: 1, cupChampion: 1, upset: 0.4, blowout: 0.3, leaderPoints: 0.1 } },
  { id: "scoring", label: "Scoring and offense", text: "Fans who come for points, assists and shooting.", topics: { scoringNight: 1, leaderPoints: 1, leaderAssists: 0.7, star: 0.6 } },
  { id: "defense", label: "Defense and the dirty work", text: "Fans who come for steals, blocks and rebounds.", topics: { leaderDefense: 1, leaderBoards: 0.8 } },
  { id: "toughness", label: "Toughness and hard fouls", text: "Fans who love the rough side of the game.", topics: { roughPlay: 1, flop: 0.2 } },
  { id: "youth", label: "Youth and the draft", text: "Fans who care about prospects and who rises.", topics: { topPick: 1, riser: 0.9, boardShift: 0.8, ownerQuiet: 0.2 } },
  { id: "drama", label: "Drama and the front office", text: "Fans who care about owners, trades and feuds.", topics: { ownerBuys: 1, ownerQuiet: 0.4, trade: 0.9, nickname: 0.4, newCoach: 0.8, boardShift: 0.5, roughPlay: 0.4 } },
  { id: "underdogs", label: "Underdogs", text: "Fans who love the surprise and the fall.", topics: { cinderella: 1, upset: 0.8, flop: 0.7, winless: 0.6 } },
  { id: "history", label: "History and legacy", text: "Fans who care about records, careers and dynasties.", topics: { retirement: 1, champion: 0.6, cupChampion: 0.8, star: 0.3 } },
  { id: "spectacle", label: "Spectacle", text: "Fans who come for the close finish and the big night.", topics: { thriller: 1, blowout: 0.3, scoringNight: 0.6 } },
];

// How the paper types tilt the fans they reach (multiplier on a value, default 1).
export const PAPER_AUDIENCE = {
  factual: { winning: 1.2, history: 1.3 },
  tabloid: { drama: 1.5, ego: 1.4, toughness: 1.3, spectacle: 1.3, history: 0.7 },
  analytical: { scoring: 1.3, defense: 1.4, youth: 1.3, drama: 0.7 },
  contrarian: { underdogs: 1.4, drama: 1.2, winning: 0.8 },
};

// Team sizes: a team's share of the pool is drawn around the average with this spread (a log-normal sort of draw), and the pool of team fans is pool x loyalty x share.
export const TEAM_SHARE_SPREAD = 0.9;

// Followers of a player: the fans who follow individuals (pool x ego x EGO_FOLLOW) are spread over the players by fame; fame = value^FAME_EXPONENT x (1 + HONOR_FAME per honor).
export const EGO_FOLLOW = 1.1;
export const FAME_EXPONENT = 60;
export const HONOR_FAME = 0.12;
// A player's followers never pass this share of the pool (above 1 = casual followers beyond the league's own fans). Reaching it takes an all-time star: ego value x EGO_FOLLOW x his share of the attention.
export const FOLLOWER_MAX_SHARE = 1.5;
// A star bigger than the league (Ola, 24 Dec): followers of at least MEGASTAR_SHARE of the pool, with at least MEGASTAR_HONORS honors. It takes a freak: the attention goes by value^FAME_EXPONENT,
// so a player far above the rest, whom the fans care about (ego value), takes most of it. The league gets a story and he a moniker.
export const MEGASTAR_SHARE = 0.6;
export const MEGASTAR_HONORS = 3;
export const MEGASTAR_MONIKERS = ["Mr. Basketball", "The Sun King", "The Face of the Game", "Mr. Everything", "The Monarch"];
// Team fans also follow the players of the team, the best of the team most: this share of a team's fans follows its best player.
export const TEAM_STAR_SHARE = 0.25;

// Readers of a story: share of the pool = topic x TOPIC_REACH + the team's fans (x LOYAL_REACH) + the player's followers (x EGO_REACH), all scaled by the newsworthiness of the event.
export const TOPIC_REACH = 0.45;
export const LOYAL_REACH = 0.9;
export const EGO_REACH = 1.6;

// How many read one article (Ola, 24 Dec): a usual article is read by about 10 000, a hit by 100 000 and more, a flop by hundreds or a few thousand. The reach above sets how a
// story compares with a usual one (RELATIVE = its share of the pool divided by ARTICLE_REFERENCE, the share of a usual story); the readers are ARTICLE_TYPICAL x RELATIVE^ARTICLE_SPREAD,
// scaled by the size of the pool against an average one. A big spread makes the hits and the flops. ISSUE_TYPICAL is the readers of a paper's whole front page in a usual issue.
export const ARTICLE_TYPICAL = 10000;
export const ARTICLE_REFERENCE = 0.046;
export const ARTICLE_SPREAD = 2.7;
export const ARTICLE_MIN = 100;
export const ISSUE_TYPICAL = 30000;
export const ISSUE_PAPER_SHARE = 0.2;

// The share of the pool that reads a paper: drawn per save, drifts towards the paper's share of the attention of each issue.
export const READERSHIP_TOTAL = 0.8;
export const SHARE_MIN = 0.1;
export const SHARE_MAX = 0.4;
export const SHARE_DRIFT = 0.08;
// Readers of a whole issue: the paper's share of the pool x (ISSUE_BASE + the rest x how interesting the front page is, 0 to 1).
export const ISSUE_BASE = 0.4;

// ---- The pool moves with the season (Ola, 24 Dec) ---------------------------------------------------------------------------------------------------------------------
// At the end of each season the pool grows or shrinks by what the fans got against what they value: the papers (the topics of the front pages) and the league itself (how the
// season played out). fit 0 to 1; the neutral fit changes nothing; SWING is the yearly change at the extreme (x the distance from neutral, clamped to MAX_CHANGE).
export const FIT_NEUTRAL = 0.45;
export const FIT_SWING = 0.5;
export const MAX_CHANGE = 0.12;
export const PAPER_FIT_WEIGHT = 0.5;
export const POOL_FLOOR = 0.15;
// Below this share of the starting pool the league is in a crisis (a story, and a league meeting on the agenda: data/league/ruleConfig.js).
export const CRISIS_FRACTION = 0.65;

// How the league's season scores for each value, 0 to 1. A score is the measure divided by its target, clamped. Values without a measure score NEUTRAL_SCORE.
export const NEUTRAL_SCORE = 0.5;
export const TARGETS = {
  scoringPpg: { from: 90, to: 120 },        // points per team per game: 90 scores 0, 120 scores 1
  closeShare: { from: 0.05, to: 0.35 },     // share of games decided by 5 points or fewer
  hardPerGame: { from: 0, to: 2 },          // hard and flagrant fouls per game
  balance: { from: 0.1, to: 0.7 },          // 1 - (the top team's circuit points over the sum of the top 4 times 4): even top = 1
  dramaCount: { from: 0, to: 8 },           // owner sales + staff changes + trades in a season
};
export const CLOSE_MARGIN = 5;

// ---- Fan counters, levels and jersey sales (Ola, 24 Dec) --------------------------------------------------------------------------------------------------------
// A team's fans and a player's followers are counters that move every season (updateFanCounters in js/media/fans.js): teams by their finish and their reputation (js/league/reputation.js),
// players towards what their fame says (with inertia). The level is a word for where the counter stands.
// Team growth per season, by the final rank: rank 1 gets BEST, the last rank gets WORST, in between linear. A reputation label adds its fanGrowth (reputationConfig.js).
export const TEAM_GROWTH_BEST = 0.1;
export const TEAM_GROWTH_WORST = -0.06;
// Share of the way a player's followers move to the target each season.
export const PLAYER_INERTIA = 0.4;
// A team's level by its fans against an even share (loyal fans / team count).
export const TEAM_LEVELS = [
  { id: "cult", label: "Cult following", below: 0.5 },
  { id: "local", label: "Local favorite", below: 0.85 },
  { id: "established", label: "Established", below: 1.2 },
  { id: "big", label: "Big market", below: 1.8 },
  { id: "giant", label: "Giant", below: Infinity },
];
// A player's level by followers as a share of the pool.
export const PLAYER_LEVELS = [
  { id: "unknown", label: "Unknown", below: 0.01 },
  { id: "known", label: "Known", below: 0.04 },
  { id: "favorite", label: "Fan favorite", below: 0.1 },
  { id: "star", label: "Star", below: 0.25 },
  { id: "icon", label: "Icon", below: Infinity },
];
// Jerseys sold in a season: a player sells JERSEY_RATE per follower (x0.8 to 1.2 by luck); a team sells its players' jerseys plus TEAM_JERSEY_RATE per fan in team-only jerseys.
export const JERSEY_RATE = 0.08;
export const TEAM_JERSEY_RATE = 0.03;
export const JERSEY_LUCK = 0.2;
