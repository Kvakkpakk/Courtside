import { UNITS_PER_SECOND } from "./timeConfig.js";
// The rules record's default values (match3). The season layer builds the record from the save and the game (`getRules(save, game)`); anything it leaves out comes from here.
// Time is in units of a tenth of a second (timeConfig UNITS_PER_SECOND): a quarter 7,200, an overtime 3,000, so a game is 28,800 units.
export const RULES_DEFAULTS = Object.freeze({
  quarters: 4,
  quarterUnits: 720 * UNITS_PER_SECOND,
  overtimeUnits: 300 * UNITS_PER_SECOND,
  maxOvertimes: 6,
  // The shot clock: 24 seconds, 14 after an offensive rebound.
  shotClockUnits: 24 * UNITS_PER_SECOND,
  shotClockAfterOffensiveRebound: 14 * UNITS_PER_SECOND,
  // Timeouts: 1 per quarter, 2 in the last quarter, 1 per overtime (5 in regulation); changed at the league meeting and by a new-game setting.
  timeoutsPerQuarter: 1,
  timeoutsLastQuarter: 2,
  timeoutsPerOvertime: 1,
  // The foul floor (league rule, 0 to 3; CALL-10): 0 calls every contact, 1 skips the incidental ones, 2 and 3 call only fouls judged hard or worse (2: hard, 3: flagrant).
  foulFloor: 0,
  // Fouls to foul out (the league rule `foulLimit`, 5 to 7): a man with this many personal fouls leaves at once.
  personalFoulLimit: 6,
  // The coach's challenge: one per game, free (no timeout cost, none lost on a failed one) and no break from it.
  challengesPerGame: 1,
  // The most units one player may play in a game (the Rotation Test), or null for no cap.
  playerUnitsCap: null,
});
