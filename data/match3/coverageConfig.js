// The coverage of a ball screen (27 Dec; docs/planned/basketball-logic.md section 4, decided 26 Dec, and Ola 08:29: a switch needs both defenders to pick it). First guesses, not tuned.
// Each defender picks his own option: the on-ball defender goes over or switches; the screener's defender drops, hedges or switches. Drop is how the screen played before.

// The stats of each option, by weight (the stat names of the rating accessor; "height" and "wingspan" are sizes read as ratings; "speed" stands for the recovery speed of the hedge).
export const COVERAGE_STAT_WEIGHTS = {
  over: { screenNavigation: 0.4, perimeterDefense: 0.25, lateralQuickness: 0.2, strength: 0.15 },
  drop: { rimProtection: 0.45, height: 0.35, wingspan: 0.2 },
  under: { lateralQuickness: 0.35, perimeterDefense: 0.35, speed: 0.3 },
  blitz: { hands: 0.3, lateralQuickness: 0.25, perimeterDefense: 0.2, speed: 0.15, wingspan: 0.1 },
  ice: { lateralQuickness: 0.4, perimeterDefense: 0.3, strength: 0.15, speed: 0.15 },
  hedge: { lateralQuickness: 0.35, perimeterDefense: 0.25, speed: 0.15, wingspan: 0.15, passingLanes: 0.1 },
};
// An option's value for the defence, in points it saves: its weighted rating above the reference times the second number (an average defender: 0).
export const COVERAGE_REFERENCE_RATING = 55;
export const COVERAGE_POINTS_PER_RATING = 0.004;
// The switch is worth what the two new pairings take from the offence against the old ones (the open shot each would get, the handler's by his zone, the screener's a mix of the
// roll to the rim and the pop), times the first number, less the cost of the swap (the gap while they change men).
export const SWITCH_THREAT_WEIGHT = 1;
export const SWITCH_POP_SHARE = 0.5;
export const SWITCH_GAP_COST = 0.03;
// A coverage with a smaller chance than this is left out of the handler's valuation (the rest is renormalised).
export const COVERAGE_MIN_CHANCE = 0.03;
// The hedge: the screener's defender steps out at the handler. With a fit of 1 he takes this many feet off what the screen costs the on-ball defender (the handler gets less room);
// with a fit of 0 he is this many seconds late back to the roller (the roller gets more).
export const HEDGE_SAVE_FEET = 1.5;
export const HEDGE_RECOVER_SECONDS = 0.6;
// The team's defensive scheme (data/match/schemes.js) as a nudge on the matching option, in points (the scheme is a weight, not a command). Not wired to the match3 teams yet: it is read from
// `context.defense.scheme` when it is there.
export const SCHEME_NUDGE = 0.03;
export const SCHEME_COVERAGE = { drop: "drop", hedge: "hedge", switch: "switch", trap: "blitz" };

// Under (27 Dec; docs/planned/basketball-logic.md section 4): the on-ball defender goes under the screen. The screen costs him nothing (no detour, no gap), the screener's man drops, and the handler
// gets a pull-up. The defender weighs what that concedes: the handler's three-point threat against him above UNDER_THREAT_REFERENCE, times UNDER_SHOOTER_WEIGHT, comes off the value of going under.
// The pull-up opens by the feet the defender is behind (UNDER_EXTRA_FEET at a fit of 0, none at 1) on top of where he stands after the screen.
export const UNDER_THREAT_REFERENCE = 1.0;
export const UNDER_SHOOTER_WEIGHT = 1.0;
export const UNDER_EXTRA_FEET = 4;
// The schemes that nudge the on-ball defender toward going under (a drop scheme pairs with it).
export const SCHEME_UNDER = ["drop"];

// Blitz (27 Dec; basketball-logic.md section 4): the screener's man and the on-ball defender both attack the handler. The handler gets no room (BLITZ_SAVE_FEET at a fit of 1, off the gap), the roller is
// left open for BLITZ_RECOVER_SECONDS (less by half of the fit), and the trap may take the ball: the steal chance of the screener's man at BLITZ_GAP_FEET (js/match3/drive/gamble.js) times
// BLITZ_STEAL_SCALE. The handler values the screen less by that chance.
export const BLITZ_SAVE_FEET = 3;
export const BLITZ_RECOVER_SECONDS = 1.4;
export const BLITZ_GAP_FEET = 2;
export const BLITZ_STEAL_SCALE = 0.5;
// What a blitz gives up before anything else (the open roller and the weak side short of men), in points off its value.
export const BLITZ_COST_POINTS = 0.09;

// Ice (27 Dec; basketball-logic.md section 4): the on-ball defender sits on the screen side and pushes the handler away from it, the screener's man drops. The screen does not make him go round
// (no detour), and he starts ICE_HEAD_START_FEET ahead on that side at a fit of 1 (the gap is negative: the drive on the screen's side is cut off). The cost is what the push gives away (the open
// side and the roller with a dropping man), in points off his value.
export const ICE_HEAD_START_FEET = 2.5;
export const ICE_COST_POINTS = 0.03;
