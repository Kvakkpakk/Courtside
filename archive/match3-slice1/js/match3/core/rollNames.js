// Every named roll of match3, in one file (decided 25 Dec). A rule asks for its roll by one of these names, so a typo is an import error and
// a rule added or removed never moves another rule's roll. Add a name here, then use it.
export const ROLL_NAMES = Object.freeze({
  // Choices
  PICK_OPTION: "pickOption",
  PICK_PASS_TARGET: "pickPassTarget",
  HELP_DECISION: "helpDecision",
  // Where the handler starts (slice only)
  START_ZONE: "startZone",
  // Drive and kick
  DRIVE_BEAT: "driveBeat",
  DRIVE_TURNOVER: "driveTurnover",
  // Passing
  PASS_COMPLETE: "passComplete",
  PASS_STEAL: "passSteal",
  // Shots
  SHOT_BLOCK: "shotBlock",
  SHOT_CONTACT: "shotContact",
  SHOT_MAKE: "shotMake",
  // Rebounds
  REBOUND_SIDE: "reboundSide",
  REBOUND_WHO: "reboundWho",
  REBOUND_SPOT: "reboundSpot",
});

const NAME_SET = new Set(Object.values(ROLL_NAMES));

export function isRollName(name) {
  return NAME_SET.has(name);
}
