// Every named roll of match3, in one file (decided 25 Dec). A rule asks for its roll by one of these names, so a typo is an import error and
// a rule added or removed never moves another rule's roll. Add a name here, then use it.
export const ROLL_NAMES = Object.freeze({
  // Choices
  PICK_OPTION: "pickOption",
  SET_SIDE: "setSide",
  PICK_PASS_TARGET: "pickPassTarget",
  OFFBALL_PICK: "offBallPick",
  SCREENER_PICK: "screenerPick",
  PRESS_READ: "pressRead",
  INBOUND_PICK: "inboundPick",
  DENY_PICK: "denyPick",
  FIVE_SECOND: "fiveSecond",
  COVERAGE_ON_BALL: "coverageOnBall",
  COVERAGE_SCREENER: "coverageScreener",
  HELP_DECISION: "helpDecision",
  HELP_ROTATE_DECISION: "helpRotateDecision",
  // Where the handler starts (slice only)
  START_ZONE: "startZone",
  // Drive and kick
  DRIVE_BEAT: "driveBeat",
  DRIVE_TURNOVER: "driveTurnover",
  // Getting into the set
  CARRY_TURNOVER: "carryTurnover",
  BREAK_SWITCH: "breakSwitch",
  // The tip-off: the luck added to a jumper's score
  TIP_LUCK: "tipLuck",
  // Passing
  PASS_COMPLETE: "passComplete",
  PASS_STEAL: "passSteal",
  // The pass play: the vision roll (one per pass decision, the same every time the decision is read)
  VISION: "vision",
  // Shots
  SHOT_BLOCK: "shotBlock",
  SHOT_BLOCKER: "shotBlocker",
  SHOT_CONTACT: "shotContact",
  SHOT_MAKE: "shotMake",
  // Fouls and free throws
  FOUL_MISSED: "foulMissed",
  FOUL_LEVEL: "foulLevel",
  FOUL_JUDGED: "foulJudged",
  FREE_THROW: "freeThrow",
  // Gambles: the defender's choice, the steal, the side a miss leaves him on
  GAMBLE_CHOICE: "gambleChoice",
  GAMBLE_STEAL: "gambleSteal",
  GAMBLE_SIDE: "gambleSide",
  // The other fouls: the chance at a spot, the man who fouls on the boards, the man who is fouled
  SPOT_FOUL: "spotFoul",
  BOARD_FOULER: "boardFouler",
  BOARD_VICTIM: "boardVictim",
  // Isolation: does it work, which way (offset or room), which side of an offset
  ISO_SUCCESS: "isoSuccess",
  ISO_BRANCH: "isoBranch",
  ISO_SIDE: "isoSide",
  STEPBACK_SUCCESS: "stepbackSuccess",
  // The dribbling actions (isolation, low post): the ball lost, and who takes it
  DRIBBLE_TURNOVER: "dribbleTurnover",
  DRIBBLE_STEAL: "dribbleSteal",
  // The coach's idea of a man's energy
  COACH_ENERGY_READ: "coachEnergyRead",
  TIMEOUT_NOISE: "timeoutNoise",
  SCHEME_READ: "schemeRead",
  // The coach's decisions a human may answer (flow/coachDoor.js): the timeout, the changes at a stop, the scheme
  COACH_TIMEOUT: "coachTimeout",
  COACH_SUBS: "coachSubs",
  // A defender's own calls (29 Dec): the off-ball stance of a locked defender, and whether the doubler leaves his man
  STANCE_PICK: "stancePick",
  DOUBLE_CALL: "doubleCall",
  COACH_SCHEME: "coachScheme",
  COACH_SETTINGS: "coachSettings",
  DOUBLE_READ: "doubleRead",
  FLOP: "flop",
  FLOP_FOOLED: "flopFooled",
  FOUL_RATE_READ: "foulRateRead",
  LATE_FIT_READ: "lateFitRead",
  INJURY_CHANCE: "injuryChance",
  INJURY_SEVERITY: "injurySeverity",
  // Rebounds
  REBOUND_CALL: "reboundCall",
  REBOUND_SIDE: "reboundSide",
  REBOUND_WHO: "reboundWho",
  REBOUND_SPOT: "reboundSpot",
});

const NAME_SET = new Set(Object.values(ROLL_NAMES));

export function isRollName(name) {
  return NAME_SET.has(name);
}
