// How players develop through official games (Ola's design, docs/planned/players.md, Progression and Mentors).
// Every stat has a bar. A match fills the bars of the stats the player used (units), in proportion to how much he used them,
// and at a Progression Break every full bar pays out a roll: a share of the distance from the stat to its ceiling.
// All numbers are first guesses to tune later.

// What a shot uses, by the shot kind in the log ("three", "mid", "rim", "post"): units per attempt for the shooter, by stat.
export const SHOT_USE = {
  three: { threePoint: 1 },
  mid: { midRange: 1, fadeaway: 0.3 },
  rim: { layup: 0.6, dunk: 0.4 },
  post: { hook: 0.6, postControl: 0.4 },
};
// What the defender of a shot uses (units per contested shot).
export const CONTEST_USE = {
  three: { perimeterDefense: 0.4 },
  mid: { perimeterDefense: 0.4 },
  rim: { rimProtection: 0.5 },
  post: { postDefense: 0.5 },
};
// Other events: units for the player named in the field.
// Units per free throw attempt for the shooter.
export const FREE_THROW_USE = { freeThrow: 1 };
export const ASSIST_USE = { passing: 1, passIQ: 0.5 }; // the assister
export const PASS_USE = { passing: 0.3, passIQ: 0.3 }; // the passer
export const ISOLATION_USE = { onBallIQ: 0.5, ballHandling: 0.4 };
export const PICK_AND_ROLL_USE = { onBallIQ: 0.5, ballHandling: 0.3 }; // the handler
export const DRIVE_USE = { ballHandling: 0.6, speed: 0.3, offTheDribble: 0.3 }; // the driver
export const DRIVE_DEFENDER_USE = { perimeterDefense: 0.6, lateralQuickness: 0.4 };
export const OFF_BALL_USE = { offBallIQ: 0.4 }; // the mover
export const OFF_BALL_DEFENDER_USE = { defensiveIQ: 0.3, screenNavigation: 0.3 };
export const OFFENSIVE_REBOUND_USE = { offensiveRebounding: 1, strength: 0.3, vertical: 0.2 };
export const DEFENSIVE_REBOUND_USE = { defensiveRebounding: 1, strength: 0.3, vertical: 0.2 };
export const BLOCK_USE = { block: 1, rimProtection: 0.5, vertical: 0.3 };
export const STEAL_ON_BALL_USE = { hands: 1, perimeterDefense: 0.3 };
export const STEAL_LANE_USE = { passingLanes: 1, defensiveIQ: 0.3 };
// Units per possession on the floor, for the stats that are always in use.
export const POSSESSION_USE = { stamina: 0.1, defensiveIQ: 0.1, speed: 0.05, lateralQuickness: 0.05, strength: 0.05, vertical: 0.03, perimeterDefense: 0.05, offBallIQ: 0.05, onBallIQ: 0.03 };

// By age: the size of a bar in units, and the share of the distance to the ceiling that a full bar rolls (before the roll's own spread).
// The first band whose maxAge is not below the player's age is used.
export const AGE_BANDS = [
  { maxAge: 21, barSize: 50, rollShare: 0.2 },
  { maxAge: 24, barSize: 70, rollShare: 0.15 },
  { maxAge: 27, barSize: 100, rollShare: 0.1 },
  { maxAge: 30, barSize: 140, rollShare: 0.05 },
  { maxAge: 99, barSize: 200, rollShare: 0.02 },
];
// A roll is the share times a random factor between these.
export const ROLL_SPREAD_MIN = 0.5;
export const ROLL_SPREAD_MAX = 1.5;

// A training focus (one stat per player) fills its bar this many times faster.
export const FOCUS_MULTIPLIER = 2;
// A mentor adds this to the multiplier of his mentee's focus bar (the focus is the targeted stat).
export const MENTOR_BONUS = 0.6;

// Maintenance: from this age a focus on a stat reduces its yearly decline. Full units (one bar of the stat in the year) cut the decline by MAINTENANCE_MAX_CUT.
export const MAINTENANCE_MIN_AGE = 30;
export const MAINTENANCE_MAX_CUT = 0.5;

// Retirement: from this age a player may retire at the end of the year. The chance grows by RETIRE_PER_YEAR each year over the start, and falls with strength
// (a player in the league's top by strength keeps playing longer).
export const RETIRE_START_AGE = 34;
export const RETIRE_BASE_CHANCE = 0.1;
export const RETIRE_PER_YEAR = 0.15;
export const RETIRE_FORCED_AGE = 41;

// The player card marks a stat as maxed only when its ceiling is at least this (a junk stat at 26 is not news).
export const MAXED_MARK_MIN_CEILING = 58;
