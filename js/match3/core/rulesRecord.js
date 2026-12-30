import { RULES_DEFAULTS } from "../../../data/match3/rulesDefaults.js";

// The rules record reader (decided 25 Dec: every rule the engine reads comes through here, never from the save). readRules(record) fills the
// gaps from RULES_DEFAULTS and refuses a field it does not know or a value of the wrong kind, so a typo in the season layer is an error here.
export function readRules(record) {
  const given = record === undefined || record === null ? {} : record;
  for (const key of Object.keys(given)) {
    if (!(key in RULES_DEFAULTS)) {
      throw new Error("Unknown rule: " + key);
    }
  }
  const rules = { ...RULES_DEFAULTS, ...given };
  for (const key of Object.keys(RULES_DEFAULTS)) {
    const value = rules[key];
    if (key === "playerUnitsCap" && value === null) {
      continue;
    }
    if (!Number.isInteger(value) || value < 0) {
      throw new Error("Rule " + key + " must be a whole number of 0 or more, got " + value);
    }
  }
  if (rules.quarterUnits === 0 || rules.shotClockUnits === 0) {
    throw new Error("quarterUnits and shotClockUnits must be above 0");
  }
  return Object.freeze(rules);
}

// The units in a period. periodIndex 0 to quarters - 1 are the quarters, then the overtimes.
export function getPeriodUnits(rules, periodIndex) {
  return periodIndex < rules.quarters ? rules.quarterUnits : rules.overtimeUnits;
}

export function getPeriodName(rules, periodIndex) {
  return periodIndex < rules.quarters ? "Q" + (periodIndex + 1) : "OT" + (periodIndex - rules.quarters + 1);
}
