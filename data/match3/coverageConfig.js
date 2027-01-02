// The coverage of a ball screen. First guesses, not tuned.
// The on-ball defender alone picks: over, under or switch. The screener's defender goes with his man.

// The stats of each option, by weight (the stat names of the rating accessor; "height" and "wingspan" are sizes read as ratings; "speed" stands for the recovery speed of the hedge).
export const COVERAGE_STAT_WEIGHTS = {
  over: { screenNavigation: 0.4, perimeterDefense: 0.25, lateralQuickness: 0.2, strength: 0.15 },
  under: { lateralQuickness: 0.35, perimeterDefense: 0.35, speed: 0.3 },
};
// An option's value for the defence, in points it saves: its weighted rating above the reference times the second number (an average defender: 0).
export const COVERAGE_REFERENCE_RATING = 55;
export const COVERAGE_POINTS_PER_RATING = 0.004;
// The switch is worth what the two new pairings take from the offence against the old ones (the open shot each would get, the handler's by his zone, the screener's a mix of the
// roll to the rim and the pop), times the first number, less the cost of the swap (the gap while they change men).
export const SWITCH_THREAT_WEIGHT = 1;
// The pick of a coverage (over, under, switch on a ball screen; stay or switch off the ball) is one defender's, and its values are a few hundredths of a point, so the usual pick temperature made
// nearly every pick a coin flip: this one is sharper. First guess.
export const COVERAGE_PICK_TEMPERATURE = 0.01;
export const SWITCH_POP_SHARE = 0.5;
export const SWITCH_GAP_COST = 0.03;
// A coverage with a smaller chance than this is left out of the handler's valuation (the rest is renormalised).
export const COVERAGE_MIN_CHANCE = 0.03;
// The team's defensive scheme (data/match/schemes.js) as a nudge on the matching option, in points (the scheme is a weight, not a command). Not wired to the match3 teams yet: it is read from
// `context.defense.scheme` when it is there.
export const SCHEME_NUDGE = 0.03;
export const SCHEME_COVERAGE = { switch: "switch" };

// Under (docs/planned/basketball-logic.md section 4): the on-ball defender goes under the screen. The screen costs him nothing (no detour, no gap), the screener's man drops, and the handler
// gets a pull-up. The defender weighs what that concedes: the handler's three-point threat against him above UNDER_THREAT_REFERENCE, times UNDER_SHOOTER_WEIGHT, comes off the value of going under.
export const UNDER_THREAT_REFERENCE = 1.0;
export const UNDER_SHOOTER_WEIGHT = 1.0;
