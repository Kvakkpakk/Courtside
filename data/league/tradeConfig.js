// Trades between teams (Ola's design, docs/planned/league.md, Draft and trades): the AI accepts when value in is at least value out, and teams value the same player
// differently by what they are looking for (contender, rebuilding or in between). First guesses to tune later.

// A team's mode: the share of the league (by circuit points last season) that is contending, and below which it is rebuilding; the age lean of its start dials pushes it too.
export const CONTENDER_RANK_MAX = 6; // top 6 by circuit points are contenders
export const REBUILD_RANK_MIN = 11; // 11th and below are rebuilding
// What a team of each mode sees in a player: the weights of his value now and of his potential, a bonus per year under YOUNG_AGE and a penalty per year over OLD_AGE.
export const MODES = {
  contender: { now: 1, potential: 0, young: 0, old: 0 },
  balanced: { now: 0.8, potential: 0.2, young: 0.15, old: 0.1 },
  rebuilding: { now: 0.5, potential: 0.5, young: 0.6, old: 0.5 },
};
export const YOUNG_AGE = 24;
export const OLD_AGE = 29;
// Position need: a team with fewer than 2 players at a position values one more by this; one with more than 3 values him less.
export const NEED_BONUS = 3;
// Cap: a player's salary against his market salary counts, per 100 salary points, this much value (a bargain is worth more).
export const SALARY_WEIGHT = 2;
// A trade needs both sides to gain at least this much value (so nobody trades for nothing).
export const MIN_GAIN = 1.5;
// In one window: how many pairs the AI tries, and the most trades.
export const ATTEMPTS = 200;
export const MAX_TRADES = 8;
// A team trades at most this many times in a window.
export const MAX_PER_TEAM = 1;

// A trade the owner ordered (trade block, wanted block) only needs the ordering team to gain at least this much (it may be nothing, or a small loss).
export const ORDERED_MIN_GAIN = -1;
