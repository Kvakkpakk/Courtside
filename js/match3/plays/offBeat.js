import { getOpenFeet, getHexDistance, getHexKey, pointToHex } from "../hex/hexGrid.js";
import { getContestFeet } from "../movers/contestFeet.js";
import { getSetPlace, getSideTile } from "./screenSpot.js";
import { getCandidatePlaces, makeFollow, getStepPlan } from "./offBallMove.js";
import { getFreePlacesIn } from "./placesIn.js";
import { SCREEN_SET_SECONDS } from "../../../data/match3/ballScreenConfig.js";
import { HELP_REACTION_SECONDS } from "../../../data/match3/driveAndKickConfig.js";
import * as config from "../../../data/match3/offBeatConfig.js";
import { GAP_SHOOTER_REFERENCE_RATING } from "../../../data/match3/moverConfig.js";
import { chooseOption } from "../core/decide.js";
import { getRating } from "../core/ratings.js";
import { getPassiveCardOn } from "./cardRating.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { distanceBetween, zoneOf } from "../movers/geometry.js";
import { getSecondsToRun } from "../movers/moverSpeed.js";
import { planChoreography, applyChoreography, writeChoreography } from "../movers/choreography.js";
import { snapshotFloor, getDefenderStance, getRunStart } from "../movers/moverModel.js";
import { getStanceShell } from "../flow/floorReaders.js";
import { addFrame, pushEvent } from "../events/eventWriter.js";
import { getDefendersNow } from "../movers/defendersNow.js";
import { getScreenGapFeet } from "./ballScreen.js";
import { getEffectiveLevel } from "../rules/coachSettings.js";
import { runScreenFoul, runOffBallHoldFoul } from "../fouls/playFouls.js";
import { runDenyPicks } from "./deny.js";
import { getCatchValue } from "./catchValue.js";
import { getShotKindAt, getShotRatingOf } from "./shotOdds.js";
import { decideOffBallSwitch, makeOffBallSwitch } from "../coverage/coverageChoice.js";
import { ZONE_LEVEL } from "../../../data/match3/handoffConfig.js";
import { getOptionChances } from "../core/decide.js";
import { PASS_VALUE_FACTOR } from "../../../data/match/outcomeConfig.js";

// Rules (rule-inventory): POS-11.
// The off-ball beat. Before every handler pick the men without the ball may move: one step to a free tile
// within OFF_BEAT_REACH_HEXES of him (the best tile of each other zone is his option: a cut or a relocation), with or without a teammate's screen. A move is worth the catch value after it minus before it (POS-27), the catch value being the handler's
// pass to him completed times his catch-and-shoot chance times the points; his defender follows him the way he does in the carry (he aims again every second at the stance against where the man is), held back in seconds by the cutter card. Each man decides
// for himself through chooseOption with his offBallIQ; the moves run alongside the handler's action and cost no clock.


// A zone that won: the tile of it (of the same shot kind as the tile it was scored at) where he gets the most room from his defender (by where the defender ends, by his speed), the shorter run on a tie. When a teammate screens, he walks to the
// line of the new tile (or, with no free tile on it, the move keeps the tile it was scored at).
function chooseTile(context, detail) {
  const { moverId, toZone, gap, startDelay, screenerId } = detail;
  const floor = context.floor;
  const occupied = new Set(floor.movers.map(function (m) { return getHexKey(pointToHex(m)); }));
  const shell = getStanceShell(context, moverId);
  let best = null;
  // Only tiles of the kind of shot he was scored for (a zone is a cell: the corner's cell is mostly inside the three-point line).
  const kind = getShotKindAt(detail.place);
  for (const place of getFreePlacesIn(toZone, occupied, pointToHex(floor.byId[moverId]), config.OFF_BEAT_REACH_HEXES).filter(function (tile) { return getShotKindAt(tile) === kind; })) {
    const plan = getStepPlan(context, moverId, place, gap, startDelay, shell, detail.first);
    const room = getContestFeet(plan.end, place);
    if (best === null || room > best.room + 1e-9 || (Math.abs(room - best.room) <= 1e-9 && plan.seconds < best.seconds)) {
      best = { place, room, seconds: plan.seconds, follow: plan.follow };
    }
  }
  if (best === null) {
    return detail;
  }
  let setPlace = detail.setPlace;
  if (screenerId !== null && setPlace !== null) {
    const defenderMover = floor.byId[context.matchup[moverId]];
    setPlace = getSetPlace(context, floor.byId[screenerId], defenderMover, getDefenderStance(best.place, false, getStanceShell(context, moverId)), config.OFF_BEAT_SCREEN_WALK_HEXES) || setPlace;
  }
  return { ...detail, place: best.place, seconds: best.seconds, follow: best.follow, setPlace };
}

// The screen a teammate gives: he walks to `setPlace` (the time it takes him, and the screen-setting seconds when he walks, is what the man waits before he sets off), the screen's feet (the screener's
// rating against the defender's, the offScreenShooter card's feet to a mid-range or three-point zone), and the cost to the team of the screener leaving his own spot (his catch value there less the one where he stands, and the cost of his walk per hex).
function getScreenOffer(context, { mover, screener, setPlace, place, toZone, cutterFeet, defender, valueAt }) {
  const feet = distanceBetween(screener, setPlace);
  const walkSeconds = feet === 0 ? 0 : getSecondsToRun(context.offense.byId[screener.id], feet, true, context.ratingContext, getRunStart(screener, setPlace)) + SCREEN_SET_SECONDS;
  const shooterFeet = ZONE_LEVEL[toZone] >= config.OFF_SCREEN_SHOOTER_MIN_LEVEL ? config.OFF_SCREEN_SHOOTER_FEET * getPassiveCardOn(mover, "offScreenShooter") : 0;
  const gap = cutterFeet + getScreenGapFeet(context.offense.byId[screener.id], defender, context.ratingContext) + shooterFeet;
  const cost = feet === 0 ? 0 : Math.max(0, valueAt(screener, screener) - valueAt(screener, setPlace)) + config.OFF_BEAT_COST_PER_HEX * getHexDistance(pointToHex(screener), pointToHex(setPlace));
  // His defender runs over the top against a shot he must not give (the man's rating for the shot at the place he goes to, a three or a mid-range shot, at the scheme's reference or better) and under
  // otherwise: against a weak shooter, and against a cut to the rim or the blocks, where the way to stay between him and the basket is behind the screener. The tile he runs to first is beside the screener.
  const kind = getShotKindAt(place);
  const side = (kind === "three" || kind === "mid") && getShotRatingOf(mover, kind, context.ratingContext) >= GAP_SHOOTER_REFERENCE_RATING ? "over" : "under";
  return { screenerId: screener.id, gap, startDelay: walkSeconds, walkSeconds, setPlace: feet === 0 ? null : setPlace, cost, side, first: getSideTile(context, setPlace, side) };
}

// The moves one man could make: the best tile of each zone he can reach, plain or off each teammate's screen. Returns the options of chooseOption with the plan in `detail`.
// The same floor is read again (the last look of a beat, and the wait's look at what the next beat could add), so a possession keeps what it worked out for the floor as it stands: the ten
// places, who has the ball, who guards whom, who denies; per man also who is busy and the zone he came from. The moves read nothing else that changes within a pick.
function getMoves(context, moverId, busy, defendersNow) {
  const floorKey = context.floor.movers.map(function (m) { return m.id + "@" + m.x + "," + m.y; }).join(";") + "|" + context.handlerId + "|" + JSON.stringify(context.matchup) + "|" + Object.keys(context.denying || {}).join(",");
  if (context.beatMoves === undefined || context.beatMoves.floorKey !== floorKey) {
    context.beatMoves = { floorKey, byMan: {} };
  }
  const manKey = moverId + "|" + busy.join(",") + "|" + context.cameFrom[moverId];
  if (context.beatMoves.byMan[manKey] === undefined) {
    context.beatMoves.byMan[manKey] = computeMoves(context, moverId, busy, defendersNow);
  }
  return context.beatMoves.byMan[manKey];
}

function computeMoves(context, moverId, busy, defendersNow) {
  const floor = context.floor;
  const moverMover = floor.byId[moverId];
  const mover = context.offense.byId[moverId];
  const defenderMover = floor.byId[context.matchup[moverId]];
  const from = zoneOf(moverMover);
  // What he is worth where he stands: the catch.
  const beforeValue = getCatchValue(context, moverId, moverMover, distanceBetween(defenderMover, moverMover), defendersNow);
  const drift = config.OFF_BEAT_DRIFT_SCALE[getEffectiveLevel(mover, context.offense.settings, "drift")];
  const defender = context.defense.byId[context.matchup[moverId]];
  const screeners = floor.movers.filter(function (m) { return m.side === "offense" && m.id !== moverId && m.id !== context.handlerId && !busy.includes(m.id); });
  // A teammate's catch value at a point, his own defender where he stands.
  const valueAt = function (screener, point) { return getCatchValue(context, screener.id, point, getContestFeet(floor.byId[context.matchup[screener.id]], point), defendersNow); };
  const bestOf = {};
  for (const place of getCandidatePlaces(context, moverId)) {
    const toZone = zoneOf(place);
    // The cutter card: a cut to the rim holds his defender back by feet that grow with the card.
    const cutterFeet = toZone === "rim" ? config.CUTTER_FEET * getPassiveCardOn(mover, "cutter") : 0;
    const wanted = getDefenderStance(place, false, getStanceShell(context, moverId));
    // The plain move, then the move off each teammate who can walk to the defender's line and screen.
    const offers = [{ screenerId: null, gap: cutterFeet, startDelay: 0, walkSeconds: 0, setPlace: null, cost: 0, side: null, first: null }];
    for (const screener of screeners) {
      const setPlace = getSetPlace(context, screener, defenderMover, wanted, config.OFF_BEAT_SCREEN_WALK_HEXES);
      if (setPlace !== null) {
        offers.push(getScreenOffer(context, { mover, screener, setPlace, place, toZone, cutterFeet, defender, valueAt }));
      }
    }
    for (const offer of offers) {
      const { seconds, follow, end } = getStepPlan(context, moverId, place, offer.gap, offer.startDelay, undefined, offer.first);
      const catchAfter = getCatchValue(context, moverId, place, getContestFeet(end, place), defendersNow);
      const gain = catchAfter - beforeValue - config.OFF_BEAT_COST - config.OFF_BEAT_COST_PER_HEX * getHexDistance(pointToHex(moverMover), pointToHex(place)) - offer.cost;
      const scale = drift * (offer.screenerId === null ? 1 : config.OFF_BEAT_SCREENING_SCALE[getEffectiveLevel(context.offense.byId[offer.screenerId], context.offense.settings, "screening")]);
      const key = toZone + ":" + getShotKindAt(place) + ":" + (offer.screenerId === null ? "-" : offer.screenerId);
      const option = { id: "move:" + moverId + ":" + key, value: gain * scale, detail: { moverId, toZone, shotKind: getShotKindAt(place), place, seconds, follow, screenerId: offer.screenerId, setPlace: offer.setPlace, first: offer.first, side: offer.side, startDelay: offer.startDelay, walkSeconds: offer.walkSeconds, gap: offer.gap, gain, from, after: catchAfter * PASS_VALUE_FACTOR } };
      if (bestOf[key] === undefined || option.value > bestOf[key].value) {
        bestOf[key] = option;
      }
    }
  }
  return Object.values(bestOf);
}

// Writes and applies one move: the man walks to the zone, his defender follows (held back by the screen), the event carries what each did. Returns the end of the possession when an
// illegal screen was called, else null.
function makeMove(context, helpers, option) {
  const { moverId, toZone, place, seconds, follow, screenerId, setPlace, startDelay, walkSeconds, gap, gain, from, side } = chooseTile(context, option.detail);
  const { log } = helpers;
  const frameBefore = addFrame(log, snapshotFloor(context.floor, log.attackDir));
  // The cutter's defender alone decides to switch (he does not chase then: he goes to the screener, and the screener's defender goes after the cutter).
  const switched = screenerId !== null && decideOffBallSwitch(context, moverId, screenerId, helpers.clock);
  const screenerEnd = setPlace === null ? context.floor.byId[screenerId] : setPlace;
  const defenders = switched
    ? [makeFollow(context, screenerId, screenerEnd, HELP_REACTION_SECONDS, walkSeconds, undefined, null, context.matchup[moverId]), makeFollow(context, moverId, place, startDelay + HELP_REACTION_SECONDS, seconds, undefined, null, context.matchup[screenerId])]
    : [follow].concat(setPlace === null ? [] : [makeFollow(context, screenerId, setPlace, HELP_REACTION_SECONDS, walkSeconds)]);
  const plan = planChoreography(context, [{ id: moverId, kind: "move", to: place, minSeconds: seconds, delay: startDelay }].concat(defenders, setPlace === null && !switched ? [] : [{ id: screenerId, kind: "relocate", to: screenerEnd, minSeconds: walkSeconds }]), { settle: true });
  const event = pushEvent(log, "offBall", moverId, { kind: screenerId === null ? "move" : "offScreen", fromZone: from, toZone, screenerId, coverage: switched ? "switch" : side, defenderId: context.matchup[moverId], gapFeet: Math.round(gap * 10) / 10, gain: Math.round(gain * 1000) / 1000 });
  event.fromFrameId = frameBefore;
  event.moves = writeChoreography(log, plan);
  applyChoreography(context.floor, plan);
  event.openFeet = Math.round(getOpenFeet(context.floor.byId[event.defenderId], context.floor.byId[moverId]) * 10) / 10;
  event.frameId = addFrame(log, snapshotFloor(context.floor, log.attackDir));
  context.cameFrom[moverId] = from;
  // His defender, chasing him, may hold or bump him; the foul ends the beat.
  const held = runOffBallHoldFoul(context, helpers, context.defense.byId[event.defenderId], moverId);
  if (held !== null) {
    return held;
  }
  // A man who came off a screen: the screener may have moved into his defender (an illegal screen, an offensive foul by him).
  if (screenerId === null) {
    return null;
  }
  const foul = runScreenFoul(context, helpers, context.offense.byId[screenerId], context.defense.byId[event.defenderId]);
  event.switched = foul === null && switched;
  if (event.switched) {
    makeOffBallSwitch(context, moverId, screenerId);
  }
  return foul;
}

// What a beat could add to the handler's best option `best` (the wait): per man the chance-weighted amount by which the option he opens (the pass to him)
// is worth more than `best`, the chances being his own (the softmax of his moves against staying, with his offBallIQ); the potential is the sum of the best OFF_BEAT_MAX_MOVES of these
// (a beat makes that many moves; the rest of the men would overlap them). 0 when the beat would not run (no clock for it, or switched off).
export function getBeatPotential(context, shotClockAfter, best) {
  if (context.offBeat === false || shotClockAfter < config.OFF_BEAT_MIN_SHOT_CLOCK) {
    return 0;
  }
  const defendersNow = getDefendersNow(context);
  const gains = [];
  for (const m of context.floor.movers.filter(function (x) { return x.side === "offense" && !getBeatBusyIds(context).includes(x.id); })) {
    const worth = getMoves(context, m.id, [context.handlerId], defendersNow).filter(function (o) { return o.value >= config.OFF_BEAT_MIN_GAIN; });
    if (worth.length === 0) {
      continue;
    }
    const chances = getOptionChances(worth.concat([{ id: "stay", value: 0 }]), getRating(context.offense.byId[m.id], "offBallIQ", context.ratingContext));
    const expected = worth.reduce(function (sum, o, i) { return sum + chances[i] * Math.max(0, o.detail.after - best); }, 0);
    gains.push(expected);
  }
  return gains.sort(function (a, b) { return b - a; }).slice(0, config.OFF_BEAT_MAX_MOVES).reduce(function (sum, gain) { return sum + gain; }, 0);
}

// The men the beat leaves alone: the handler, and the screener while his screen is live (set at the screen,
// plays/ballScreen.js; it ends when the handler passes or does anything but drive or wait, plays/pickPlay.js). He does not cut away, and not back to where he screened from.
export function getBeatBusyIds(context) {
  return context.liveScreen !== undefined && context.afterScreenerId !== undefined ? [context.handlerId, context.afterScreenerId] : [context.handlerId];
}

// The beat. Returns { made (the moves), end (the end of the possession when an illegal screen was called, else null) }.
export function runOffBeat(context, helpers) {
  // Within one action a man does not step straight back to the zone he just left; every beat starts
  // clean.
  context.cameFrom = {};
  if (context.offBeat === false || helpers.clock.shotClock < config.OFF_BEAT_MIN_SHOT_CLOCK) {
    return { made: 0, end: null };
  }
  runDenyPicks(context, helpers);
  const busy = getBeatBusyIds(context);
  let made = 0;
  while (made < config.OFF_BEAT_MAX_MOVES) {
    const defendersNow = getDefendersNow(context);
    // The man with the best move decides first; each decides for himself.
    const movers = context.floor.movers.filter(function (m) { return m.side === "offense" && !busy.includes(m.id); }).map(function (m) { return { id: m.id, moves: getMoves(context, m.id, busy, defendersNow) }; });
    movers.sort(function (a, b) { return Math.max(0, ...b.moves.map(function (o) { return o.value; })) - Math.max(0, ...a.moves.map(function (o) { return o.value; })); });
    let moved = false;
    for (const entry of movers) {
      const worth = entry.moves.filter(function (o) { return o.value >= config.OFF_BEAT_MIN_GAIN; });
      if (worth.length === 0) {
        continue;
      }
      context.step += 1;
      const choice = chooseOption(worth.concat([{ id: "stay", value: 0 }]), { seed: context.seed, door: context.door, possession: context.possession, actorId: entry.id, step: context.step, iq: getRating(context.offense.byId[entry.id], "offBallIQ", context.ratingContext), rollName: ROLL_NAMES.OFFBALL_PICK });
      busy.push(entry.id);
      if (choice.id !== "stay") {
        const foulEnd = makeMove(context, helpers, choice);
        if (foulEnd !== null) {
          return { made: made + 1, end: foulEnd };
        }
        if (choice.detail.screenerId !== null) { busy.push(choice.detail.screenerId); }
        made++;
        moved = true;
        break;
      }
    }
    if (!moved) {
      break;
    }
  }
  return { made, end: null };
}
