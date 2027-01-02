import { getRating } from "../core/ratings.js";
import { getDefenseEffect } from "../core/defenseCards.js";
import { spend, toUnits } from "../core/clock.js";
import { DRIVE_TARGETS, DRIVE_POST_MOVE_NAMES } from "../../../data/match/driveConfig.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { getOptionChances, chooseOption } from "../core/decide.js";
import { getProfile } from "../core/playerProfile.js";
import { getPassiveCardOn } from "./cardRating.js";
import { getCoverageChances, chooseCoverage, applyCoverage, makeSwitch } from "../coverage/coverageChoice.js";
import * as config from "../../../data/match3/ballScreenConfig.js";
import * as timeConfig from "../../../data/match3/timeConfig.js";
import { distanceBetween, distanceToRim, zoneOf } from "../movers/geometry.js";
import { getHexKey, pointToHex } from "../hex/hexGrid.js";
import { getZonesInReach } from "../hex/zoneTiles.js";
import { getFreePlacesByKind } from "./placesIn.js";
import { getShotKindAt } from "./shotOdds.js";
import { getSecondsToRun, getTopSpeedOf } from "../movers/moverSpeed.js";
import { planChoreography, applyChoreography, writeChoreography } from "../movers/choreography.js";
import { snapshotFloor, getRunStart } from "../movers/moverModel.js";
import { addFrame, pushEvent } from "../events/eventWriter.js";
import { getPlayers, getFollowIntention } from "../drive/drivePlan.js";
import { planExpectedDrive } from "../drive/helpChain.js";
import { getShootAfterValue } from "./afterScreen.js";
import { getDriveTarget } from "../drive/driveTarget.js";
import { getSetPlace } from "./screenSpot.js";
import { pickNext } from "./nextPick.js";

// Rules (rule-inventory): POS-25, POS-10.
// The ball screen (slice). Basketball rules and what is left out: docs/planned/basketball-logic.md sections 2 to 5. A teammate walks to the on-ball defender and sets a screen on the side the handler goes; the handler drives past
// it, the defender runs round the screener and loses the feet the screen costs him (more with a strong screener, less with good screen navigation), and the
// screener rolls to the rim. After that it is the drive of drive-and-kick: the same race, the same finish and kick-out. Left out of the slice: the pop and the
// slip, the coverage of the screener's man (he stays where he stands: a drop), switches, hedges and the screener's own choice.

// The screener card's strength (data/player/playtypes.js) as 0 to 1, from the player's profile.
function getScreenerStrength(player, context) {
  return getProfile(player, context).strength("screener");
}

// The feet the screen costs the on-ball defender.
export function getScreenGapFeet(screener, defender, context) {
  const navigation = (getRating(defender, "screenNavigation", context) + getDefenseEffect(defender, "screenNavigator", "navigation") - config.SCREEN_NAVIGATION_REFERENCE) * config.SCREEN_NAVIGATION_FEET_PER_RATING;
  const card = config.SCREEN_CARD_FEET * getPassiveCardOn(screener, "screener");
  return Math.max(0, config.SCREEN_BASE_FEET + config.SCREEN_SCREENER_FEET * getScreenerStrength(screener, context) + card - navigation);
}

// Where the screener can end: the tile he stays on (a pop where he stands) and, for every zone within BALL_SCREEN_STEP_HEXES hexes of the screen that no teammate stands in, the free tile nearest the
// zone's centre for each kind of shot the zone holds. A roll is an end for a shot at the rim or on the block, a pop any other. Rolls first, then pops, then the stay.
function getEnds(context, screenerId, point) {
  const floor = context.floor;
  const from = zoneOf(point);
  const occupied = new Set(floor.movers.filter(function (m) { return m.id !== screenerId; }).map(function (m) { return getHexKey(pointToHex(m)); }));
  const teammateZones = floor.movers.filter(function (m) { return m.side === "offense" && m.id !== screenerId; }).map(function (m) { return zoneOf(m); });
  const rolls = [];
  const pops = [];
  for (const zone of getZonesInReach(from, config.BALL_SCREEN_STEP_HEXES)) {
    if (teammateZones.includes(zone)) {
      continue;
    }
    for (const spot of getFreePlacesByKind(zone, occupied, pointToHex(point), config.BALL_SCREEN_STEP_HEXES)) {
      const kind = getShotKindAt(spot);
      (kind === "rim" || kind === "post" ? rolls : pops).push({ role: kind === "rim" || kind === "post" ? "roll" : "pop", zone, kind, spot });
    }
  }
  rolls.sort(function (a, c) { return distanceToRim(a.spot) - distanceToRim(c.spot); });
  return rolls.concat(pops, [{ role: "pop", zone: from, kind: getShotKindAt(point), spot: point, stays: true }]);
}

// The screen with the screener's end chosen: the spot he goes to after the screen (the drive's roll spot).
function withEnd(screen, end) {
  if (end.role === "slip") {
    return { ...screen, rollSpot: end.spot, end, slip: true, switched: false, delaySeconds: 0, followDelay: config.SLIP_FOLLOW_DELAY_SECONDS, setSeconds: Math.max(0, screen.setSeconds - config.SCREEN_SET_SECONDS), setUnits: timeConfig.MIN_ACTION_UNITS };
  }
  return { ...screen, rollSpot: end.spot, end };
}

// Where the screen would be set and where the screener goes after it, or null when this screener cannot screen for this handler.
export function getScreen(context, screenerId) {
  const floor = context.floor;
  const { handler, defender } = getPlayers(context);
  const handlerMover = floor.byId[handler.id];
  const defenderMover = floor.byId[defender.id];
  const screenerMover = floor.byId[screenerId];
  const targets = DRIVE_TARGETS[zoneOf(handlerMover)];
  // A screen is for a drive; on a block his steps are post moves, with his back to the basket, and no screen is set there.
  if (targets === undefined || DRIVE_POST_MOVE_NAMES[zoneOf(handlerMover)] !== undefined) {
    return null;
  }
  const wanted = screenerMover.x < handlerMover.x ? "left" : "right";
  const key = targets[wanted] !== undefined ? wanted : targets.center !== undefined ? "center" : null;
  if (key === null) {
    return null;
  }
  const targetZone = targets[key];
  const occupied = floor.movers.some(function (mover) {
    return mover.side === "offense" && mover.id !== handler.id && mover.id !== screenerId && zoneOf(mover) === targetZone;
  });
  if (occupied) {
    return null;
  }
  const target = getDriveTarget(context, targetZone);
  // The screener sets the screen on a tile of the line the defender has to run to stay with the handler (plays/screenSpot.js), the same place as off the ball.
  const point = getSetPlace(context, screenerMover, defenderMover, target, config.BALL_SCREEN_WALK_HEXES);
  if (point === null) {
    return null;
  }
  // After the screen he goes one step: a roll to a free zone toward the rim, or a pop to a free zone level with him or farther out, or he
  // pops where he stands. The screener picks among these (getScreenEnds, chooseEnd).
  const ends = getEnds(context, screenerId, point);
  const screener = context.offense.byId[screenerId];
  const setSeconds = getSecondsToRun(screener, distanceBetween(screenerMover, point), true, context.ratingContext, getRunStart(screenerMover, point)) + config.SCREEN_SET_SECONDS;
  return { key, screenerId, screener: point, point, ends, rollSpot: ends[0].spot, delaySeconds: getScreenGapFeet(screener, defender, context.ratingContext) / getTopSpeedOf(defender, context.ratingContext), setSeconds, setUnits: Math.max(timeConfig.MIN_ACTION_UNITS, toUnits(setSeconds)) };
}

// What the drive is worth with the screener's end `end`: the part he always sees (own) and the whole (value).
function getEndValue(context, screen, end) {
  const withIt = withEnd(screen, end);
  const plan = planExpectedDrive(context, screen.key, withIt);
  // What the drive is worth if he gets past, the part he always sees; the defender stopping it is the situation (core/decide.js).
  const beaten = plan.stopped ? planExpectedDrive(context, screen.key, withIt, true).value : plan.value;
  return { value: plan.value, own: Math.max(plan.value, beaten), plan };
}

// The screener's pick of his end: the engine's own value of each, a softmax with a temperature that falls with his offBallIQ (the screener's own choice, like the handler's).
// Where the screener ends, the drive played as planned: no nearer than END_CLEAR_FEET to anyone else's end.
function isEndClear(context, screen, entry) {
  const mine = entry.plan.after(screen.screenerId);
  return mine === null || context.floor.movers.every(function (mover) {
    if (mover.id === screen.screenerId) {
      return true;
    }
    const place = entry.plan.after(mover.id) || mover;
    return distanceBetween(mine, place) >= config.END_CLEAR_FEET;
  });
}

// The slip ends: the roll ends again, as a break before the screen, when the two switch. They are valued on the floor as it is before any switch.
function getSlipEnds(screen) {
  return screen.coverage === "switch" ? screen.ends.filter(function (end) { return end.role === "roll"; }).map(function (end) { return { ...end, role: "slip" }; }) : [];
}

export function getEndId(end) {
  return end.zone + ":" + end.role + ":" + end.kind + (end.stays === true ? ":stays" : "");
}

// `only` (optional): the ids of the ends worth valuing. The handler's estimate of a screen values the first config.ESTIMATE_ENDS ends of the screener (the end moves the value by under 0.03
// points at the 90th percentile, a drive off the screen is the same drive whichever end he takes); a slip end is valued when the roll it repeats is.
function getEndChances(context, screen, plainContext, only) {
  const screener = context.offense.byId[screen.screenerId];
  const idOf = getEndId;
  const entryOf = function (end) { return { id: idOf(end), end, ...getEndValue(end.role === "slip" ? plainContext : context, screen, end) }; };
  const wanted = function (end) { return only === undefined || only.includes(idOf(end)) || (end.role === "slip" && only.includes(end.zone + ":roll:" + end.kind)); };
  const all = screen.ends.concat(getSlipEnds(screen)).filter(wanted).map(entryOf);
  // An end where the drive would leave him on top of somebody (the handler's finish, a defender at the end of his move) is not one he can take; if none is clear, all stay.
  const clear = all.filter(function (entry) { return isEndClear(context, screen, entry); });
  const list = clear.length > 0 ? clear : all;
  return { list, chances: getOptionChances(list, getRating(screener, "offBallIQ", context.ratingContext)) };
}

// What the screen is worth under one coverage, over the screener's ends: the mixture of their values and the plan of the likeliest end.
export function getCoverageValue(context, screen, coverage, only) {
  const covered = applyCoverage(context, screen, coverage);
  const { list, chances } = getEndChances(covered.context, covered.screen, context, only);
  let value = 0;
  let own = 0;
  let likeliest = 0;
  list.forEach(function (entry, i) {
    value += chances[i] * entry.value;
    own += chances[i] * entry.own;
    likeliest = chances[i] > chances[likeliest] ? i : likeliest;
  });
  // After the screen he can also shoot from where he stands (the pass to the screener is valued when he picks again).
  const shootAfter = getShootAfterValue(context);
  value = Math.max(value, shootAfter);
  own = Math.max(own, shootAfter);
  return { value, own, plan: list[likeliest].plan, end: list[likeliest].end };
}

// The units of the screener's step after the screen, for the slowest of his ends: the end is picked when the screen is played, so the clock must hold the longest of them, or a possession
// ran 25 units on a 24 clock (a screen and a roll of 3 units each from a clock of 6, then the shot).
function getLongestRollUnits(context, mover, screen) {
  let longest = timeConfig.MIN_ACTION_UNITS;
  for (const end of screen.ends) {
    const seconds = getSecondsToRun(context.offense.byId[mover.id], distanceBetween(screen.point, end.spot), false, context.ratingContext);
    longest = Math.max(longest, toUnits(seconds));
  }
  return longest;
}

// The handler does not know the coverage the defenders will pick, only how likely each is (coverage/coverageChoice.js): his value of the screen is the mixture.
export function getScreenOption(context, mover, screen) {
  // Only the likeliest ESTIMATE_COVERAGES coverages are valued, their chances renormalised, each over the first ESTIMATE_ENDS ends of the screener.
  const likeliest = getCoverageChances(context, screen).sort(function (a, b) { return b.chance - a.chance; }).slice(0, config.ESTIMATE_COVERAGES);
  const share = likeliest.reduce(function (sum, entry) { return sum + entry.chance; }, 0);
  const chances = likeliest.map(function (entry) { return { ...entry, chance: entry.chance / share }; });
  const only = screen.ends.slice(0, config.ESTIMATE_ENDS).map(getEndId);
  const coverages = chances.map(function (entry) { return { ...entry, ...getCoverageValue(context, screen, entry.id, only) }; });
  const main = coverages.reduce(function (best, entry) { return entry.chance > best.chance ? entry : best; });
  const value = coverages.reduce(function (sum, entry) { return sum + entry.chance * entry.value; }, 0);
  const own = coverages.reduce(function (sum, entry) { return sum + entry.chance * entry.own; }, 0);
  return {
    id: "screen:" + mover.id + ":" + screen.key, value, own: Math.max(value, own),
    cost: screen.setUnits + getLongestRollUnits(context, mover, screen),
    detail: { screenerId: mover.id, side: screen.key, stopped: main.plan.stopped, delaySeconds: Math.round(screen.delaySeconds * 100) / 100, separation: main.plan.separation },
  };
}

function options(context) {
  // A screen that is live has not been finished: no new screen is on
  // offer until the handler has used it (a shot, a drive) or left it (a pass or anything else ends it, plays/pickPlay.js).
  if (context.liveScreen !== undefined) {
    return [];
  }
  const list = [];
  for (const mover of context.floor.movers) {
    const screen = mover.side === "offense" && mover.id !== context.handlerId ? getScreen(context, mover.id) : null;
    if (screen === null) {
      continue;
    }
    const entry = getScreenOption(context, mover, screen);
    // The handler takes the best screener for each side, so many screeners are not many options in the pick.
    const same = list.findIndex(function (o) { return o.detail.side === screen.key; });
    if (same === -1) {
      list.push(entry);
    } else if (entry.value > list[same].value) {
      list[same] = entry;
    }
  }
  return list;
}

function resolve(context, optionId, helpers) {
  const [, screenerText, key] = optionId.split(":");
  return playScreen(context, helpers, Number(screenerText), key);
}

// The screen played: the on-ball defender's coverage, the screener's end, his walk to the screen, the switch and the roll, then the handler picks again with the screen live. The
// handoff (plays/handoff.js) plays it too, with the man who got the ball as the handler and the man who handed it over as the screener.
export function playScreen(context, helpers, screenerId, key) {
  const { log, clock } = helpers;
  const { handler, defender } = getPlayers(context);
  const picked = getScreen(context, screenerId);
  // The on-ball defender picks the coverage (over, under or switch), then the screener picks where he goes after the screen (a roll or a pop), by the value of each end under it,
  // noisy with his offBallIQ.
  const picks = chooseCoverage(context, picked);
  const { context: covered, screen: base } = applyCoverage(context, picked, picks.coverage);
  const { list } = getEndChances(covered, base, context);
  context.step += 1;
  const chosen = chooseOption(list, { seed: context.seed, door: context.door, possession: context.possession, actorId: screenerId, step: context.step, iq: getRating(context.offense.byId[screenerId], "offBallIQ", context.ratingContext), rollName: ROLL_NAMES.SCREENER_PICK });
  const end = chosen.end;
  const screen = withEnd(base, end);
  const screenerFrom = zoneOf(context.floor.byId[screenerId]);
  context.afterScreenerId = screenerId;
  const frameBefore = addFrame(log, snapshotFloor(context.floor, log.attackDir));
  spend(clock, screen.setUnits);
  // He walks to the screen and ends in contact with the on-ball defender; his own defender goes with him.
  const slipping = screen.slip === true;
  const intentions = [{ id: screenerId, kind: "screen", to: slipping ? end.spot : screen.point, exact: true, minSeconds: screen.setSeconds }, getFollowIntention(context, screenerId, slipping ? end.spot : screen.point, screen.setSeconds)];
  const plan = planChoreography(context, intentions);
  const event = pushEvent(log, "screen", screenerId, { handlerId: handler.id, side: key, delaySeconds: Math.round(screen.delaySeconds * 100) / 100, contactWithId: slipping || screen.under === true ? null : defender.id, role: end.role, screenerFrom, screenerTo: end.zone, coverage: picks.coverage });
  event.moves = writeChoreography(log, plan);
  applyChoreography(context.floor, plan);
  event.fromFrameId = frameBefore;
  event.frameId = addFrame(log, snapshotFloor(context.floor, log.attackDir));
  // The switch is made at the screen: from here the two men stay swapped for the rest of the possession.
  if (picks.coverage === "switch" && !slipping) {
    makeSwitch(context, screenerId);
  }
  runRoll(context, helpers, screen, screenerId);
  // The screen has changed the floor; the handler picks again from every play (a drive on this side is planned with the screen).
  context.liveScreen = { handlerId: context.handlerId, key, screen: { ...screen, followDelay: 0 } };
  return pickNext(context, helpers);
}

// The screener's step after the screen (a roll or a pop, `end`), his man following him. A slip went there already. Written as a `roll` event.
function runRoll(context, helpers, screen, screenerId) {
  const end = screen.end;
  const mover = context.floor.byId[screenerId];
  if (screen.slip === true || distanceBetween(mover, end.spot) < config.END_CLEAR_FEET / 4) {
    return;
  }
  const seconds = getSecondsToRun(context.offense.byId[screenerId], distanceBetween(mover, end.spot), false, context.ratingContext);
  const intentions = [{ id: screenerId, kind: "roll", to: end.spot, minSeconds: seconds }, getFollowIntention(context, screenerId, end.spot, seconds)];
  const plan = planChoreography(context, intentions);
  spend(helpers.clock, Math.max(timeConfig.MIN_ACTION_UNITS, toUnits(seconds)));
  const frameBefore = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
  const event = pushEvent(helpers.log, "roll", screenerId, { handlerId: context.handlerId, role: end.role, screenerTo: end.zone });
  event.moves = writeChoreography(helpers.log, plan);
  applyChoreography(context.floor, plan);
  event.fromFrameId = frameBefore;
  event.frameId = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
}

export const ballScreen = {
  id: "ballScreen",
  requires: function (context) {
    return DRIVE_TARGETS[zoneOf(context.floor.byId[context.handlerId])] !== undefined && context.floor.movers.some(function (mover) {
      return mover.side === "offense" && mover.id !== context.handlerId;
    });
  },
  options,
  resolve,
  moves: function (result) {
    return result.moves || [];
  },
  events: ["screen", "drive", "pass", "turnover", "shot", "rebound"],
};
