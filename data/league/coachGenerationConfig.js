// How coaches are generated (Ola). One coach per team at the start. First guesses, to tune.

// Age. Real NBA head coaches in 2026 run from 37 (Joe Mazzulla) to 66 (Rick Carlisle); 11 of the 30 are 55 or older and the ten youngest are
// 37 to 44. So a bell around 50, kept between 36 and 68.
export const COACH_AGE_AVERAGE = 50;
export const COACH_AGE_SPREAD = 7;
export const COACH_MIN_AGE = 36;
export const COACH_MAX_AGE = 68;

// The share of coaches who played the game themselves (the "former player" tag). In the NBA about a third to a half of the head coaches
// played in the league (40 percent of the full-time hires since 2015-16). The tag does nothing in the game yet.
export const COACH_FORMER_PLAYER_SHARE = 0.4;

// The coach stats (see match.md): the offense and defense stats set how well he values a change, development how his players grow,
// fatigue management minutes and substitutions, tactics reading the opponent and reacting. Ratings are on the players' scale.
export const COACH_STATS = [
  { name: "offense", label: "Offense", abbreviation: "OFF" },
  { name: "defense", label: "Defense", abbreviation: "DEF" },
  { name: "development", label: "Development", abbreviation: "DEV" },
  { name: "fatigueManagement", label: "Fatigue management", abbreviation: "FAT" },
  { name: "tactics", label: "Tactics", abbreviation: "TAC" },
];
export const COACH_RATING_AVERAGE = 55;
export const COACH_RATING_SPREAD = 10;
export const COACH_MIN_RATING = 30;
export const COACH_MAX_RATING = 90;

// Reputation, 1 to 99 (rules in coaching.md: it falls when the team wins less than expected). A new league starts around the middle.
export const COACH_REPUTATION_AVERAGE = 50;
export const COACH_REPUTATION_SPREAD = 15;
export const COACH_MIN_REPUTATION = 1;
export const COACH_MAX_REPUTATION = 99;
