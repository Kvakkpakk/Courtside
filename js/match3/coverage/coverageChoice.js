import { getProfile } from "../core/playerProfile.js";
import { getRating } from "../core/ratings.js";
import { getOptionChances, chooseOption } from "../core/decide.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { getStealChance } from "../drive/gamble.js";
import { getStatValue } from "../../generation/size.js";
import { getThreatOfKind } from "../drive/matchupTable.js";
import { getShotKindAt } from "../plays/shotOdds.js";
import { MIN_RATING, MAX_RATING } from "../../../data/player/playerConfig.js";
import * as config from "../../../data/match3/coverageConfig.js";

// The coverage of a ball screen (docs/planned/basketball-logic.md section 4): the on-ball defender goes over or switches, the screener's defender drops, hedges or switches. Each picks
// his own option through the one decision rule (core/decide.js) with his defensive IQ; a switch happens only when both pick it (Ola, 27 Dec). If only the screener's defender picked
// it he drops; if only the on-ball defender picked it he goes over. The handler does not know the picks, only how likely each coverage is (getCoverageChances).

function normalize(rating) {
  return Math.min(1, Math.max(0, (rating - MIN_RATING) / (MAX_RATING - MIN_RATING)));
}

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

// The same as 0 to 1 (the hedge's strength).
export function getFitShare(player, optionId, rc) {
  return normalize(getFit(player, optionId, rc));
}

// What the switch is worth to the defence: the offence's threat with the old pairings less with the new ones, less the swap gap. The handler's threat is the shot of his zone, the screener's a mix of the
// rim (the roll) and the kind of the zone he would pop to (a three).
function getSwitchValue(context, screen) {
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
  return (before - after) * config.SWITCH_THREAT_WEIGHT - config.SWITCH_GAP_COST;
}

function getNudge(context, optionId) {
  const scheme = context.defense.scheme;
  if (scheme === undefined) {
    return 0;
  }
  return config.SCHEME_COVERAGE[scheme] === optionId || (optionId === "under" && config.SCHEME_UNDER.includes(scheme)) ? config.SCHEME_NUDGE : 0;
}

// What going under concedes: the handler's three-point shot against this defender (above the reference), in points.
function getUnderCost(context, onBall) {
  const handler = context.offense.byId[context.handlerId];
  return (getThreatOfKind(handler, onBall, "three", context.ratingContext) - config.UNDER_THREAT_REFERENCE) * config.UNDER_SHOOTER_WEIGHT;
}

function getValueOf(context, defender, optionId) {
  return (getFit(defender, optionId, context.ratingContext) - config.COVERAGE_REFERENCE_RATING) * config.COVERAGE_POINTS_PER_RATING + getNudge(context, optionId);
}

// The two defenders' option lists (the same values the picks roll on).
function getLists(context, screen) {
  const onBall = context.defense.byId[context.matchup[context.handlerId]];
  const screenerDefender = context.defense.byId[context.matchup[screen.screenerId]];
  const switchValue = getSwitchValue(context, screen);
  return {
    onBall,
    screenerDefender,
    onBallList: [{ id: "over", value: getValueOf(context, onBall, "over") }, { id: "under", value: getValueOf(context, onBall, "under") - getUnderCost(context, onBall) }, { id: "ice", value: getValueOf(context, onBall, "ice") - config.ICE_COST_POINTS }, { id: "switch", value: switchValue + getNudge(context, "switch") }],
    screenerList: [{ id: "drop", value: getValueOf(context, screenerDefender, "drop") }, { id: "hedge", value: getValueOf(context, screenerDefender, "hedge") }, { id: "blitz", value: getValueOf(context, screenerDefender, "blitz") - config.BLITZ_COST_POINTS }, { id: "switch", value: switchValue + getNudge(context, "switch") }],
  };
}

function getIq(context, defender) {
  return getRating(defender, "defensiveIQ", context.ratingContext);
}

// How likely each coverage is: [{ id: "drop" | "hedge" | "switch", chance }], those under COVERAGE_MIN_CHANCE left out and the rest renormalised.
export function getCoverageChances(context, screen) {
  const { onBall, screenerDefender, onBallList, screenerList } = getLists(context, screen);
  const onBallChances = getOptionChances(onBallList, getIq(context, onBall));
  const screenerChances = getOptionChances(screenerList, getIq(context, screenerDefender));
  const [over, under, ice, onBallSwitch] = onBallChances;
  const [drop, hedge, blitz, screenerSwitch] = screenerChances;
  // The coverage follows from the two picks (chooseCoverage): a switch needs both; a blitz is the screener's alone; an under comes from the on-ball defender (the screener's man drops); else the screener's pick.
  const all = [
    { id: "drop", chance: drop * (1 - under - ice) + screenerSwitch * over },
    { id: "hedge", chance: hedge * (1 - under - ice) },
    { id: "blitz", chance: blitz },
    { id: "under", chance: under * (1 - blitz) },
    { id: "ice", chance: ice * (1 - blitz) },
    { id: "switch", chance: onBallSwitch * screenerSwitch },
  ];
  const kept = all.filter(function (entry) { return entry.chance >= config.COVERAGE_MIN_CHANCE; });
  const total = kept.reduce(function (sum, entry) { return sum + entry.chance; }, 0);
  return kept.map(function (entry) { return { id: entry.id, chance: entry.chance / total }; });
}

// The coverage the two picks make: a switch needs both; a blitz is the screener's alone; an under comes from the on-ball defender (the screener's man drops); else the screener's pick.
export function getCoverageOf(onBallPick, screenerPick) {
  if (screenerPick === "switch" && onBallPick === "switch") {
    return "switch";
  }
  if (screenerPick === "blitz") {
    return "blitz";
  }
  if (onBallPick === "under" || onBallPick === "ice") {
    return onBallPick;
  }
  return screenerPick === "switch" ? "drop" : screenerPick;
}

// The picks of this screen, rolled: each defender picks his own, and the coverage follows from the two. Returns { coverage, onBallPick, screenerPick }.
export function chooseCoverage(context, screen) {
  const { onBall, screenerDefender, onBallList, screenerList } = getLists(context, screen);
  context.step += 1;
  const onBallPick = chooseOption(onBallList, { seed: context.seed, door: context.door, possession: context.possession, actorId: onBall.id, step: context.step, iq: getIq(context, onBall), rollName: ROLL_NAMES.COVERAGE_ON_BALL }).id;
  context.step += 1;
  const screenerPick = chooseOption(screenerList, { seed: context.seed, door: context.door, possession: context.possession, actorId: screenerDefender.id, step: context.step, iq: getIq(context, screenerDefender), rollName: ROLL_NAMES.COVERAGE_SCREENER }).id;
  const coverage = getCoverageOf(onBallPick, screenerPick);
  return { coverage, onBallPick, screenerPick };
}

// The switch on a handoff (27 Dec): after the exchange the receiver's defender and the giver's defender each pick to stay or to switch men, by the value of the swap (the same value as on a
// ball screen), with the defensive IQ of each; the switch happens only when both pick it, as on a screen. `context.handlerId` is the receiver. Returns true when they switched (the men are
// swapped for the rest of the possession: makeSwitch).
export function runHandoffSwitch(context, giverId) {
  const receiverId = context.handlerId;
  const list = [{ id: "stay", value: 0 }, { id: "switch", value: getSwitchValue(context, { screenerId: giverId }) + getNudge(context, "switch") }];
  const picks = [[context.matchup[receiverId], ROLL_NAMES.COVERAGE_ON_BALL], [context.matchup[giverId], ROLL_NAMES.COVERAGE_SCREENER]].map(function ([defenderId, rollName]) {
    context.step += 1;
    const defender = context.defense.byId[defenderId];
    return chooseOption(list, { seed: context.seed, door: context.door, possession: context.possession, actorId: defenderId, step: context.step, iq: getIq(context, defender), rollName }).id;
  });
  if (picks[0] !== "switch" || picks[1] !== "switch") {
    return false;
  }
  makeSwitch(context, giverId);
  return true;
}

// The switch on an off-ball screen (27 Dec): the same pick as on a handoff, for the man who came off the screen and the screener, by the value of the swap with the mover's zone and his
// shot there. Returns true when they switched.
export function runOffBallSwitch(context, moverId, screenerId) {
  const real = context.handlerId;
  context.handlerId = moverId;
  try {
    return runHandoffSwitch(context, screenerId);
  } finally {
    context.handlerId = real;
  }
}

// The context with the two men swapped (for the handler's valuation of a switch: the plan reads the matchup).
function getSwitchedContext(context, screen) {
  return { ...context, matchup: { ...context.matchup, [context.handlerId]: context.matchup[screen.screenerId], [screen.screenerId]: context.matchup[context.handlerId] } };
}

// The screen and the context as the coverage makes them: a drop is the screen as it is; a hedge takes feet off the gap (the handler gets less room) and delays the screener's defender back
// to the roller; a switch has no gap and no detour round the screener (`switched`: drive/drivePlan.js) and the men swapped.
// The chance the trap takes the ball.
export function getBlitzStealChance(context, screen) {
  return getStealChance(context.defense.byId[context.matchup[screen.screenerId]], "ball", config.BLITZ_GAP_FEET, context.ratingContext) * config.BLITZ_STEAL_SCALE;
}

export function getUnderFeet(context, screen) {
  const onBall = context.defense.byId[context.matchup[context.handlerId]];
  return config.UNDER_EXTRA_FEET * (1 - getFitShare(onBall, "under", context.ratingContext));
}

export function applyCoverage(context, screen, coverage) {
  if (coverage === "hedge") {
    const share = getFitShare(context.defense.byId[context.matchup[screen.screenerId]], "hedge", context.ratingContext);
    return { context, screen: { ...screen, coverage, gapFeet: Math.max(0, screen.gapFeet - config.HEDGE_SAVE_FEET * share), followDelay: config.HEDGE_RECOVER_SECONDS * (1 - share) } };
  }
  if (coverage === "blitz") {
    const share = getFitShare(context.defense.byId[context.matchup[screen.screenerId]], "blitz", context.ratingContext);
    return { context, screen: { ...screen, coverage, gapFeet: Math.max(0, screen.gapFeet - config.BLITZ_SAVE_FEET * share), followDelay: config.BLITZ_RECOVER_SECONDS * (1 - 0.5 * share) } };
  }
  if (coverage === "ice") {
    const share = getFitShare(context.defense.byId[context.matchup[context.handlerId]], "ice", context.ratingContext);
    return { context, screen: { ...screen, coverage, ice: true, gapFeet: -config.ICE_HEAD_START_FEET * share } };
  }
  if (coverage === "under") {
    return { context, screen: { ...screen, coverage, under: true, gapFeet: 0 } };
  }
  if (coverage === "switch") {
    return { context: getSwitchedContext(context, screen), screen: { ...screen, coverage, gapFeet: 0, switched: true } };
  }
  return { context, screen: { ...screen, coverage: "drop" } };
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
