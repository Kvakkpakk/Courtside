// The rules record's default values (match3). The season layer builds the record from the save and the game (`getRules(save, game)`); anything it leaves out comes from here.
// Time is whole-second units (decided 25 Dec): a quarter 720, an overtime 300, so a game is 2,880 units and the old 12 and 5 minutes read as 12 x 60 and 5 x 60.
export const RULES_DEFAULTS = Object.freeze({
  quarters: 4,
  quarterUnits: 720,
  overtimeUnits: 300,
  maxOvertimes: 6,
  // The shot clock: 24 units, 14 after an offensive rebound.
  shotClockUnits: 24,
  shotClockAfterOffensiveRebound: 14,
  // Timeouts (decided 25 Dec): 1 per quarter, 2 in the last quarter, 1 per overtime (5 in regulation); changed at the league meeting and by a new-game setting.
  timeoutsPerQuarter: 1,
  timeoutsLastQuarter: 2,
  timeoutsPerOvertime: 1,
  // The coach's challenge: one per game, free (no timeout cost, none lost on a failed one) and no break from it (decided 25 Dec; wording to confirm).
  challengesPerGame: 1,
  // The most units one player may play in a game (the Rotation Test), or null for no cap.
  playerUnitsCap: null,
});
