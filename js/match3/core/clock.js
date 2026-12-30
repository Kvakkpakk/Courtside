import { getPeriodUnits, getPeriodName } from "./rulesRecord.js";

// Rules (rule-inventory): POS-42, GAME-07.
// The integer clock (decided 25 Dec). Whole units only, no float sums. Dead time (free throws, timeouts, dead-ball stops) is never spent, so it costs nothing;
// ball action is charged through spend(); off-ball moves run alongside and cost nothing extra.
//
// The clock counts down in the period (unitsLeft) and up in the game (second = units played so far, the number every event carries).

export function createClock(rules) {
  return { rules, periodIndex: 0, unitsLeft: getPeriodUnits(rules, 0), shotClock: rules.shotClockUnits, played: 0 };
}

// The game second now: all the units of earlier periods plus those used in this one.
export function getSecond(clock) {
  return clock.played;
}

export function getPeriod(clock) {
  return getPeriodName(clock.rules, clock.periodIndex);
}

// The buzzer rule: no new action starts at 0 units.
export function canStart(clock) {
  return clock.unitsLeft > 0;
}

// The shot clock is off when the period has no more time than the clock itself (decided 25 Dec); then only the period clock counts.
export function isShotClockOn(clock) {
  return clock.unitsLeft > clock.shotClock;
}

// Charges an action. Returns { spent, cutOff, shotClockExpired }: cutOff when the action needed more units than the period had left (the period ends, the
// action stops there), shotClockExpired when the shot clock ran out during it. The caller decides what that means for the action (a forced shot, a violation).
export function spend(clock, units) {
  if (!Number.isInteger(units) || units < 0) {
    throw new Error("spend needs a whole number of units, got " + units);
  }
  const spent = Math.min(units, clock.unitsLeft);
  const shotClockWasOn = isShotClockOn(clock);
  clock.unitsLeft -= spent;
  clock.played += spent;
  clock.shotClock = Math.max(0, clock.shotClock - spent);
  return { spent, cutOff: spent < units, shotClockExpired: shotClockWasOn && clock.shotClock === 0 };
}

// A new possession starts a full shot clock; an offensive rebound that hits the rim gives the shorter one.
export function resetShotClock(clock, afterOffensiveRebound) {
  clock.shotClock = afterOffensiveRebound ? clock.rules.shotClockAfterOffensiveRebound : clock.rules.shotClockUnits;
}

// A foul that only stops the play: the shot clock goes on from `left` (what it showed), but at least the short clock.
export function keepShotClock(clock, left) {
  clock.shotClock = Math.max(left, clock.rules.shotClockAfterOffensiveRebound);
}

export function isPeriodOver(clock) {
  return clock.unitsLeft === 0;
}

// Moves to the next period. The shot clock starts fresh.
export function startNextPeriod(clock) {
  clock.periodIndex += 1;
  clock.unitsLeft = getPeriodUnits(clock.rules, clock.periodIndex);
  clock.shotClock = clock.rules.shotClockUnits;
}
