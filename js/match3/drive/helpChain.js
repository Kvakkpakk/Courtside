import { getRating } from "../core/ratings.js";
import { chooseOption, getOptionChances } from "../core/decide.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import * as config from "../../../data/match3/driveAndKickConfig.js";
import { GUARD_FEET } from "../../../data/match3/moverConfig.js";
import { distanceBetween } from "../movers/geometry.js";
import { getReachInSeconds } from "../movers/moverSpeed.js";
import { getTileToward } from "../movers/tileToward.js";
import { getGeometry, composeNone, extendPlan, getOrderedCandidates, getGuardSpot } from "./drivePlan.js";
import { getPlanValue } from "./driveValue.js";
import { getThreat } from "./matchupTable.js";

// Rules (rule-inventory): HELP-01, HELP-02, HELP-03, HELP-04, HELP-05.
// The defence's choices on a drive (slice 2, adjustment 3; docs/planned/basketball-logic.md section 6): who helps, and who covers the man he leaves, and who covers the man
// that one leaves, until someone stays or the chain has HELP_CHAIN_MAX_LINKS links (the NBA's sink and fill). Every link is the same decision by the shared rule
// (core/decide.js): the value of an option is minus the points the offense then gets from the plan with that link and the ones before it; the part he always sees is, for the
// helper, minus the finish alone (what his help does to the shot), and for a defender asked to cover, minus the threat of the man he would leave open (the matchup table:
// his own man if he covers, the man the one before him left if he stays); the rest he sees in proportion to his defensiveIQ. The chain is a plan like any other: every link
// is a move of the choreography, so what is valued is what is drawn.

// The defenders asked to cover the man the last link left, the nearest first: nobody who already has a duty in the plan (`plan.duties`).
function getFillerCandidates(context, geometry, plan, maxLinks) {
  if (plan.links.length >= maxLinks) {
    return [];
  }
  const last = plan.links[plan.links.length - 1];
  const left = plan.after(last.man) || context.floor.byId[last.man];
  const order = plan.links.length;
  const delay = config.HELP_REACTION_SECONDS + order * config.HELP_CHAIN_STEP_SECONDS;
  const wanted = getGuardSpot(context, left, config.COVER_BALL_LEAN, GUARD_FEET);
  const list = [];
  for (const mover of context.floor.movers) {
    if (mover.side !== "defense" || plan.duties[mover.id] !== undefined) {
      continue;
    }
    const reach = getReachInSeconds(context.defense.byId[mover.id], Math.max(0, geometry.totalSeconds - delay), false, context.ratingContext);
    list.push({ id: mover.id, man: mover.assignment.manId, covers: last.man, kind: "cover", order, to: getTileToward(context, mover, wanted, reach), near: distanceBetween(mover, left) });
  }
  return list.sort(function (a, b) { return a.near - b.near; }).slice(0, config.HELP_CHAIN_CANDIDATES);
}

// `maxLinks`: how long the chain may be: the played chain's (HELP_CHAIN_MAX_LINKS) or, for the handler's estimate, the shorter ESTIMATE_HELP_LINKS.
function getCandidates(context, geometry, plan, maxLinks) {
  if (plan.links.length === 0) {
    return geometry.stopped ? [] : getOrderedCandidates(context, geometry, plan);
  }
  return getFillerCandidates(context, geometry, plan, maxLinks);
}

// The two options of a defender asked to act: the first is "help" or "cover", the second "stay". `planned` is the value of the plan as it is, `withLink` of the plan with him.
function getOptions(context, plan, planned, candidate, withLink) {
  if (candidate.kind === "help") {
    return [{ id: "help", value: -withLink.value, own: -withLink.finish.value }, { id: "stay", value: -planned.value, own: -planned.finish.value }];
  }
  const leaver = plan.links[plan.links.length - 1];
  return [
    { id: "cover", value: -withLink.value, own: -getThreat(context, candidate.man, candidate.id) },
    { id: "stay", value: -planned.value, own: -getThreat(context, candidate.covers, leaver.id) },
  ];
}

function getIq(context, candidate) {
  return getRating(context.defense.byId[candidate.id], "defensiveIQ", context.ratingContext);
}

// What the handler expects of the plan (slice 2, fix 1): the defence's decisions are not rolled, he knows only how likely each is (getOptionChances, the numbers the roll
// uses). The value is the sum over the candidates in order: the chance this one acts and the ones before did not, times the value of what follows with him in the plan; and
// what is left over, the plan as it is. Below EXPECT_MIN_SHARE he stops. Nothing is rolled and nothing on the floor changes.
function expectFrom(context, geometry, plan, planned, root, links) {
  let rest = 1;
  const sum = { value: 0, finish: 0, kick: 0 };
  let likely = null;
  for (const candidate of getCandidates(context, geometry, plan, links)) {
    if (rest < config.EXPECT_MIN_SHARE) {
      break;
    }
    const extended = extendPlan(context, geometry, plan, candidate);
    const withLink = getPlanValue(context, extended);
    const chance = getOptionChances(getOptions(context, plan, planned, candidate, withLink), getIq(context, candidate))[0];
    const next = expectFrom(context, geometry, extended, withLink, false, links);
    sum.value += rest * chance * next.value;
    sum.finish += rest * chance * next.finish;
    sum.kick += rest * chance * next.kick;
    if (root && (likely === null || rest * chance > likely.share)) {
      likely = { id: candidate.id, share: rest * chance, chance };
    }
    rest *= 1 - chance;
  }
  sum.value += rest * planned.value;
  sum.finish += rest * planned.finish.value;
  sum.kick += rest * (planned.bestKick === null ? 0 : planned.bestKick.value);
  if (root) {
    sum.helperId = likely === null ? null : likely.id;
    sum.helperChance = 1 - rest;
    // His own chance to act when he is asked: `helperChance` is the whole chain's, which also moves when the men asked before him change their minds.
    sum.helperAskedChance = likely === null ? 0 : likely.chance;
  }
  return sum;
}

// The actual choices, rolled: used when the drive is played. The candidates in order, each rolls his decision; the first to act adds his link and the chain goes on from him.
function chooseFrom(context, geometry, plan, planned) {
  for (const candidate of getCandidates(context, geometry, plan, config.HELP_CHAIN_MAX_LINKS)) {
    const extended = extendPlan(context, geometry, plan, candidate);
    const withLink = getPlanValue(context, extended);
    const options = getOptions(context, plan, planned, candidate, withLink);
    const chosen = chooseOption(options, {
      seed: context.seed, door: context.door, possession: context.possession, actorId: candidate.id, step: context.step + plan.links.length, iq: getIq(context, candidate),
      rollName: candidate.kind === "help" ? ROLL_NAMES.HELP_DECISION : ROLL_NAMES.HELP_ROTATE_DECISION,
    });
    if (chosen === options[0]) {
      return chooseFrom(context, geometry, extended, withLink);
    }
  }
  return plan;
}

// Plans a drive from the handler's place toward the zone on this side, as it is played. An optional screen (see plays/ballScreen.js) is a body in the on-ball defender's way
// and costs him gapFeet more feet. `unopposed` plans what the drive is worth if he gets past (the part of its value he always sees, core/decide.js).
export function planDrive(context, side, screen, unopposed, chosenTarget) {
  const geometry = getGeometry(context, side, screen, unopposed, chosenTarget);
  const none = composeNone(context, geometry);
  return geometry.stopped ? none : chooseFrom(context, geometry, none, getPlanValue(context, none));
}

// `links` (optional): the longest chain the handler counts on (default ESTIMATE_HELP_LINKS; a check passes the played chain's length to compare).
export function planExpectedDrive(context, side, screen, unopposed, links = config.ESTIMATE_HELP_LINKS) {
  const geometry = getGeometry(context, side, screen, unopposed);
  const none = composeNone(context, geometry);
  const expected = expectFrom(context, geometry, none, getPlanValue(context, none), true, links);
  return { stopped: geometry.stopped, seconds: none.seconds, separation: none.separation, value: expected.value, finish: expected.finish, kick: expected.kick, helperId: expected.helperId, helperChance: expected.helperChance, helperAskedChance: expected.helperAskedChance, after: none.after };
}
