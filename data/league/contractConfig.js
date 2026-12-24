// Contracts, the cap and the roster lifecycle (Ola's design, docs/planned/league.md, Money and Draft). First guesses to tune later.

export const SALARY_CAP = 1000; // per team
export const SALARY_MAX = 300; // per player
export const SALARY_MIN = 10;
// A player's market salary rises with his value: nothing at VALUE_FLOOR, the maximum at VALUE_TOP, the shape set by VALUE_POWER (above 1: stars cost much more than starters).
export const VALUE_FLOOR = 55;
export const VALUE_TOP = 95;
export const VALUE_POWER = 2;
// At league start every salary is scaled so a team's payroll is about this share of the cap on average.
export const START_PAYROLL_SHARE = 0.8;
// Contract length at signing, in seasons: the age bands decide the longest.
export const CONTRACT_YEARS = [
  { maxAge: 24, min: 2, max: 5 },
  { maxAge: 29, min: 2, max: 5 },
  { maxAge: 33, min: 1, max: 3 },
  { maxAge: 99, min: 1, max: 2 },
];

// The draft: 2 rounds of one pick per team. Rookie scale salary by pick number (1 to 32), a 3-season contract.
export const DRAFT_ROUNDS = 2;
export const ROOKIE_SALARY_FIRST = 120;
export const ROOKIE_SALARY_LAST = 12;
export const ROOKIE_YEARS = 3;
// Teams that miss the Cup draft first, in reverse circuit points; the top LOTTERY_PICKS of those picks are drawn by lottery with weights from LOTTERY_WEIGHTS (worst team first).
export const LOTTERY_PICKS = 4;
export const LOTTERY_WEIGHTS = [14, 14, 14, 12.5, 10.5, 9, 7.5, 6, 4.5, 3, 2, 1.5, 1, 0.5, 0.3, 0.2];
// The draft class: academy graduates, DRAFT_CLASS_SIZE of them (7 academies with 12 each, docs/planned/world.md).
export const ACADEMY_COUNT = 7;
export const ACADEMY_CLASS_SIZE = 12;
// Graduates are 18 to 23; most are 19 to 21 here. The ceiling shift is a bell around the average with this spread (weaker than the pros at the start).
export const PROSPECT_AGES = [18, 19, 19, 20, 20, 20, 21, 21, 22, 23];
export const PROSPECT_CEILING_AVERAGE = -6;
export const PROSPECT_CEILING_SPREAD = 5;
// Undrafted graduates: this share hangs around and may reach the pool (the better ones first); the rest leave the league.
export const UNDRAFTED_STAY_SHARE = 0.35;
// The free-agent pool after the offseason keeps at most this many players (the weakest, oldest leave).
export const POOL_MAX = 40;
// A team re-signs a player of its own whose value ranks within its top RESIGN_RANK, with this chance.
export const RESIGN_RANK = 9;
export const RESIGN_CHANCE = 0.8;
// A team's wish for a player: value, a bonus for a position it is short of, and for age by its age lean (years of its average age away from the league's, per year of the player's age).
export const POSITION_NEED_BONUS = 4;
export const AGE_LEAN_WEIGHT = 0.15;
// The asked salary is the market salary times a factor between these (the player's bargaining).
export const ASK_MIN = 0.9;
export const ASK_MAX = 1.15;
