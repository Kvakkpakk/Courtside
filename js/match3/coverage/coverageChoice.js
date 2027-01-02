import { getProfile } from "../core/playerProfile.js";
import { getRating } from "../core/ratings.js";
import { getOptionChances, chooseOption } from "../core/decide.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { getStatValue } from "../../generation/size.js";
import { getThreatOfKind } from "../drive/matchupTable.js";
import { getShotKindAt } from "../plays/shotOdds.js";
import * as config from "../../../data/match3/coverageConfig.js";

// The coverage of a ball screen (docs/planned/basketball-logic.md section 4): the on-ball defender alone picks over, under or switch, through the one decision rule (core/decide.js) with
// his defensive IQ. The screener's defender goes with his man (he is not a choice). The handler does not know the pick, only how likely each is (getCoverageChances).

// A defender's rating at an option: the weighted mix of its stats.
export function getFit(player, optionId, rc) {
  const profile = getProfile(player, rc);
  const weights = config.COVERAGE_STAT_WEIGHTS[optionId];
  let total = 0;
  for (const stat of Object.keys(weights)) {
    const value = stat === "wingspan" ? getStatValue(player, "wingspan") : profile.get(stat);
    total += weights[stat] * (value === undefined ? config.COVERAGE_REFERENCE_RATING : value);
  }
  return total;
}

// What the switch is worth to the defence: the offence's threat with the old pairings less with the new ones, less the swap gap. The handler's threat is the shot of his zone, the screener's a mix of the
// rim (the roll) and the kind of the zone he would pop to (a three). `clockShare` (1 when the clock is not in it): what the swap costs the defence, the mismatch it makes and the gap while they change
// men, counts only as far as the offence has the time to use it (the share of the shot clock that is left).
// The share of the shot clock that is left (1 when there is no clock in the context).
function getClockShare(clock) {
  return clock === undefined ? 1 : Math.max(0, Math.min(1, clock.shotClock / clock.rules.shotClockUnits));
}

function getSwitchValue(context, screen, clockShare = 1) {
  const rc = context.ratingContext;
  const handler = context.offense.byId[context.handlerId];
  const screener = context.offense.byId[screen.screenerId];
  const onBall = context.defense.byId[context.matchup[context.handlerId]];
  const screenerDefender = context.defense.byId[context.matchup[screen.screenerId]];
  const handlerKind = getShotKindAt(context.floor.byId[context.handlerId]);
  const screenerThreat = function (defender) {
    return (1 - config.SWITCH_POP_SHARE) * getThreatOfKind(screener, defender, "rim", rc) + config.SWITCH_POP_SHARE * getThreatOfKind(screener, defender, "three", rc);
  };
  const before = getThreatOfKind(handler, onBall, handlerKind, rc) + screenerThreat(screenerDefender);
  const after = getThreatOfKind(handler, screenerDefender, handlerKind, rc) + screenerThreat(onBall);
  const net = (before - after) * config.SWITCH_THREAT_WEIGHT;
  return (net < 0 ? net * clockShare : net) - config.SWITCH_GAP_COST * clockShare;
}

function getNudge(context, optionId) {
  const scheme = context.defense.scheme;
  if (scheme === undefined) {
    return 0;
  }
  return config.SCHEME_COVERAGE[scheme] === optionId ? config.SCHEME_NUDGE : 0;
}

// What going under concedes: the handler's three-point shot against this defender (above the reference), in points.
function getUnderCost(context, onBall) {
  const handler = context.offense.byId[context.handlerId];
  return (getThreatOfKind(handler, onBall, "three", context.ratingContext) - config.UNDER_THREAT_REFERENCE) * config.UNDER_SHOOTER_WEIGHT;
}

function getValueOf(context, defender, optionId) {
  return (getFit(defender, optionId, context.ratingContext) - config.COVERAGE_REFERENCE_RATING) * config.COVERAGE_POINTS_PER_RATING + getNudge(context, optionId);
}

// The on-ball defender's options (the same values the pick rolls on).
function getOptions(context, screen) {
  const onBall = context.defense.byId[context.matchup[context.handlerId]];
  return {
    onBall,
    list: [
      { id: "over", value: getValueOf(context, onBall, "over") },
      { id: "under", value: getValueOf(context, onBall, "under") - getUnderCost(context, onBall) },
      { id: "switch", value: getSwitchValue(context, screen, getClockShare(context.clock)) + getNudge(context, "switch") },
    ],
  };
}

function getIq(context, defender) {
  return getRating(defender, "defensiveIQ", context.ratingContext);
}

// How likely each coverage is: [{ id: "over" | "under" | "switch", chance }], those under COVERAGE_MIN_CHANCE left out and the rest renormalised.
export function getCoverageChances(context, screen) {
  const { onBall, list } = getOptions(context, screen);
  const chances = getOptionChances(list, getIq(context, onBall), config.COVERAGE_PICK_TEMPERATURE);
  const kept = list.map(function (option, index) { return { id: option.id, chance: chances[index] }; }).filter(function (entry) { return entry.chance >= config.COVERAGE_MIN_CHANCE; });
  const total = kept.reduce(function (sum, entry) { return sum + entry.chance; }, 0);
  return kept.map(function (entry) { return { id: entry.id, chance: entry.chance / total }; });
}

// The pick of this screen, rolled: the on-ball defender alone. Returns { coverage } ("over", "under" or "switch").
export function chooseCoverage(context, screen) {
  const { onBall, list } = getOptions(context, screen);
  context.step += 1;
  const coverage = chooseOption(list, { seed: context.seed, door: context.door, possession: context.possession, actorId: onBall.id, step: context.step, iq: getIq(context, onBall), rollName: ROLL_NAMES.COVERAGE_ON_BALL, temperature: config.COVERAGE_PICK_TEMPERATURE }).id;
  return { coverage };
}

// The switch on an off-ball screen is the choice of one man: the defender of the man who comes off the screen picks to stay with him (over or under the screen) or to switch, by the value of the swap
// (as on a handoff, with the mover's place and his shot there; the mismatch and the swap cost count by the shot clock that is left: a late switch is cheap) and his defensive IQ. The screener's defender goes along. Returns true when he switches.
export function decideOffBallSwitch(context, moverId, screenerId, clock) {
  const clockShare = getClockShare(clock);
  const defenderId = context.matchup[moverId];
  const real = context.handlerId;
  context.handlerId = moverId;
  try {
    const list = [{ id: "stay", value: 0 }, { id: "switch", value: getSwitchValue(context, { screenerId }, clockShare) + getNudge(context, "switch") }];
    context.step += 1;
    return chooseOption(list, { seed: context.seed, door: context.door, possession: context.possession, actorId: defenderId, step: context.step, iq: getIq(context, context.defense.byId[defenderId]), rollName: ROLL_NAMES.COVERAGE_ON_BALL, temperature: config.COVERAGE_PICK_TEMPERATURE }).id === "switch";
  } finally {
    context.handlerId = real;
  }
}

// The two defenders change men for the rest of the possession (after the off-ball screen).
export function makeOffBallSwitch(context, moverId, screenerId) {
  const real = context.handlerId;
  context.handlerId = moverId;
  try {
    makeSwitch(context, screenerId);
  } finally {
    context.handlerId = real;
  }
}

// The context with the two men swapped (for the handler's valuation of a switch: the plan reads the matchup).
function getSwitchedContext(context, screen) {
  return { ...context, matchup: { ...context.matchup, [context.handlerId]: context.matchup[screen.screenerId], [screen.screenerId]: context.matchup[context.handlerId] } };
}

// The screen and the context as the coverage makes them: over is the screen as it is; an under has no detour round the screener (`under`) and no gap; a switch has no gap and no detour
// (`switched`: drive/drivePlan.js) and the men swapped.
export function applyCoverage(context, screen, coverage) {
  if (coverage === "under") {
    return { context, screen: { ...screen, coverage, under: true, delaySeconds: 0 } };
  }
  if (coverage === "switch") {
    return { context: getSwitchedContext(context, screen), screen: { ...screen, coverage, delaySeconds: 0, switched: true } };
  }
  return { context, screen: { ...screen, coverage: "over" } };
}

// A switch made for real: the matchup and the defenders' assignments swap for the rest of the possession.
export function makeSwitch(context, screenerId) {
  const handlerId = context.handlerId;
  const onBallId = context.matchup[handlerId];
  const screenerDefenderId = context.matchup[screenerId];
  context.matchup[handlerId] = screenerDefenderId;
  context.matchup[screenerId] = onBallId;
  context.floor.byId[screenerDefenderId].assignment = { kind: "man", manId: handlerId };
  context.floor.byId[onBallId].assignment = { kind: "man", manId: screenerId };
}
