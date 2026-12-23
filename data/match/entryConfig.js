// Getting into the set: the bring-up and the entry pass. All first guesses, to tune. See docs/planned/match.md (getting into the set).

// Where the ball is when the possession starts, in feet (x sideways from the middle, y from the baseline). Half court is the start of the carry.
export const HALF_COURT_POINT = { x: 0, y: 47 };

// Where the bring-up man passes from, for each entry zone (the zone of the player who gets the first touch). The same for every set.
// A zone id, or "halfCourt" (the top cannot be passed to from itself). Open (Ola to edit): the rim has no entry of its own, it uses the top.
export const ENTRY_PASS_POSITIONS = {
  cornerLeft: "wingLeft",
  cornerRight: "wingRight",
  wingLeft: "top",
  wingRight: "top",
  top: "halfCourt",
  elbowLeft: "top",
  elbowRight: "top",
  highPost: "top",
  blockLeft: "wingLeft",
  blockRight: "wingRight",
  rim: "top",
};

// The carry (from half court to the zone where the carrier stands): difficulty = feet * CARRY_FEET_WEIGHT + CARRY_INSIDE_PENALTY for
// the zones inside the arc in the middle (defenses protect the middle; the top is on the arc and pays nothing).
export const CARRY_FEET_WEIGHT = 0.05;
export const CARRY_INSIDE_PENALTY = 1;
export const CARRY_INSIDE_ZONES = ["elbowLeft", "elbowRight", "highPost", "blockLeft", "blockRight", "rim"];

// The chance of losing the ball on the carry = this * difficulty * the bring-up man's turnover multiplier (his handling, his
// defender's hands, the defensive scheme).
export const CARRY_TURNOVER_PER_DIFFICULTY = 0.004;

// The clock: feet per action for the carry and for the bring-up man's walk from the entry pass position to his own slot
// (the same as a defender's step, DEFENDER_SPEED_FEET). The possession keeps at least this many actions after the entry.
export const CARRY_SPEED_FEET = 12;
export const ENTRY_TRAVEL_SPEED_FEET = 12;
export const ENTRY_MIN_ACTIONS_LEFT = 1;

// How far the bring-up man's defender stands from him on the entry pass (ball pressure, as in the pass difficulty).
export const ENTRY_DEFENDER_DISTANCE_FEET = 4;
