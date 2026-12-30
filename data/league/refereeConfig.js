// The referee pool (Ola, 24 Dec; docs/built/league.md). Three referees work a match, eight matches a round, so 24 referees work the league and every one of them works once per round.
// The rest wait as free agents. All numbers of the pool are here.
export const REFEREE_POOL_SIZE = 24; // the working referees (3 per match x 8 matches)
export const REFEREE_FREE_AGENT_MIN = 6; // new referees are made at the end of a year until this many free agents wait
export const REFEREE_REPLACED_PER_YEAR = 3; // the worst working referees of the year, replaced by a better free agent (if there is one)
// A referee's career: he starts at 28 at the earliest and stops between 55 and 62 (about 30 years on the court).
export const REFEREE_RETIRE_AGE = { average: 58, spread: 2, min: 55, max: 62 };
export const REFEREE_FREE_AGENT_AGE = { average: 31, spread: 3, min: 27, max: 40 }; // age of the new referees made as free agents
// Performance: a game's accuracy is 1 - (missed contact + fouls called lighter than they were + fooled by a flop) / (every call and every miss).
// A referee's rating blends his earlier rating (talent at first: the average of ruleIQ and positionIQ) with this year's accuracy as it builds up:
// the share of this year's accuracy goes from 0 to 1 over RATING_BLEND_GAMES games. This year's accuracy is scored against the other referees:
// 50 + RATING_SPREAD * (how many standard deviations better than the average of the pool).
export const RATING_BLEND_GAMES = 20;
export const RATING_SPREAD = 15;
export const RATING_MIN_CALLS = 30; // a referee needs this many calls and misses to count in the average and spread of the year
export const AWARD_MIN_GAMES = 10; // games needed to be the referee of the year
