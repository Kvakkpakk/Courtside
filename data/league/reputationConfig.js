// Team reputations (Ola, 24 Dec): labels read from the history of the tournaments and the Cup (js/league/reputation.js). Each rule needs at least MIN_SEASONS seasons of history.
// A label comes with the criteria that were met (shown on hover). weight orders the labels (the highest first, MAX_LABELS shown). fanGrowth: added to the team's yearly fan growth.
export const MIN_SEASONS = 3;
export const MAX_LABELS = 3;
// Names of the tournaments as a team's mark: "a Frost team".
export const TOURNAMENT_MARKS = { 1: "Harvest", 2: "Frost", 3: "Thaw", 4: "Solstice" };
// Windows and thresholds.
export const DYNASTY_WINDOW = 5;
export const DYNASTY_CUPS = 3;
export const SPECIALIST_WINS = 2;
export const SPECIALIST_SHARE = 0.4;
export const STRONG_PLACE = 4;
export const WEAK_PLACE = 11;
export const CLOSE_SEASONS = 4;
export const CLOSE_RANK = 4;
export const NEAR_MISS_SEASONS = 3;
export const CELLAR_RANK = 13;
export const CELLAR_SHARE = 0.6;
export const TREND_SEASONS = 6;
export const TREND_PLACES = 3;
export const FADE_GAP = 4;
export const WEIGHTS = { dynasty: 10, specialist: 8, strongWeak: 7, closeNoWins: 6, nearMiss: 5, risers: 4, fallers: 4, fastStart: 3, slowStart: 3, cellar: 6 };
export const FAN_GROWTH = { dynasty: 0.03, specialist: 0.01, strongWeak: 0, closeNoWins: 0.005, nearMiss: 0.005, risers: 0.015, fallers: -0.015, fastStart: 0, slowStart: 0, cellar: -0.02 };
