import { zones } from "../../../data/match/zones.js";
import { OFF_BALL_NEIGHBOURS } from "../../../data/match/offBallConfig.js";
import * as config from "../../../data/match3/offBeatConfig.js";
import * as timeConfig from "../../../data/match3/timeConfig.js";
import { chooseOption } from "../core/decide.js";
import { getRating } from "../core/ratings.js";
import { getPassiveCardOn } from "./cardRating.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { distanceBetween, distanceToRim, stepToward, zoneOf } from "../movers/geometry.js";
import { getSecondsToRun } from "../movers/moverSpeed.js";
import { clearOfOthers, planChoreography, applyChoreography, writeChoreography } from "../movers/choreography.js";
import { snapshotFloor } from "../movers/moverModel.js";
import { addFrame, pushEvent } from "../events/eventWriter.js";
import { getFollowIntention } from "../drive/drivePlan.js";
import { getHandoff, isHandoffSpot } from "./handoffValue.js";
import { getDefendersNow } from "../movers/defendersNow.js";
import { getScreenGapFeet } from "./ballScreen.js";
import { getEffectiveLevel } from "../rules/coachSettings.js";
import { runScreenFoul, runOffBallHoldFoul } from "../fouls/playFouls.js";
import { runDenyPicks } from "./deny.js";
import { getCatchValue } from "./catchValue.js";
import { runOffBallSwitch } from "../coverage/coverageChoice.js";
import * as denyConfig from "../../../data/match3/denyConfig.js";
import { ZONE_LEVEL } from "../../../data/match3/handoffConfig.js";
import { getOptionChances } from "../core/decide.js";
import { PASS_VALUE_FACTOR } from "../../../data/match/outcomeConfig.js";

// Rules (rule-inventory): POS-11.
// The off-ball beat (26 Dec; docs/planned/engine-v3-design.md "Off-ball beat, build plan"). Before every handler pick the men without the ball may move: one step to a free neighbouring
// zone (a cut or a relocation), with or without a teammate's screen. A move is worth the catch value after it minus before it (POS-27), the catch value being the handler's
// pass to him completed times his catch-and-shoot chance times the points; his defender follows as far as his speed takes him, held back by the screen's gap. Each man decides
// for himself through chooseOption with his offBallIQ; the moves run alongside the handler's action and cost no clock.


// How much of a screen the mover gets from this teammate: 0 when the screener does not stand next to his start or end zone, else 1 on the mover's path to 0 at the reach.
function getScreenShare(context, moverMover, toPlace, toZone, screenerMover) {
  const screenerZone = zoneOf(screenerMover);
  const next = OFF_BALL_NEIGHBOURS[zoneOf(moverMover)].includes(screenerZone) || OFF_BALL_NEIGHBOURS[toZone].includes(screenerZone);
  if (!next || screenerZone === toZone) {
    return 0;
  }
  const dx = toPlace.x - moverMover.x;
  const dy = toPlace.y - moverMover.y;
  const length = Math.hypot(dx, dy) || 1;
  const along = Math.min(1, Math.max(0, ((screenerMover.x - moverMover.x) * dx + (screenerMover.y - moverMover.y) * dy) / (length * length)));
  const gap = distanceBetween(screenerMover, { x: moverMover.x + dx * along, y: moverMover.y + dy * along });
  return Math.max(0, 1 - gap / config.OFF_BEAT_SCREEN_REACH_FEET);
}

// Where a man would stand after a step to a zone, how long it takes him, and how his defender follows (before any screen holds him back).
function getCutBase(context, moverId, toZone) {
  const mover = context.offense.byId[moverId];
  const moverMover = context.floor.byId[moverId];
  const place = clearOfOthers({ x: zones[toZone].x, y: zones[toZone].y }, context.floor, [moverId]);
  const seconds = getSecondsToRun(mover, distanceBetween(moverMover, place), true, context.ratingContext);
  // A cut toward the rim behind a defender who is denying (the back door): he reacts late.
  const backdoor = context.denying !== undefined && context.denying[context.matchup[moverId]] === true && distanceToRim(place) < distanceToRim(moverMover);
  return { place, seconds, follow: getFollowIntention(context, moverId, place, Math.max(0, seconds - (backdoor ? denyConfig.DENY_BACKDOOR_DELAY_SECONDS : 0)), distanceBetween(moverMover, place) / Math.max(seconds, 0.01)) };
}

// Where his defender ends when something holds him back `gap` feet (a screen, the cutter card).
function getHeldEnd(base, defenderMover, gap) {
  return gap > 0 ? stepToward(base.follow.to, defenderMover, gap) : base.follow.to;
}

// The moves one man could make: each free neighbouring zone, plain or off each teammate's screen. Returns the options of chooseOption with the plan in `detail`.
function getMoves(context, moverId, busy, defendersNow) {
  const floor = context.floor;
  const moverMover = floor.byId[moverId];
  const mover = context.offense.byId[moverId];
  const defenderId = context.matchup[moverId];
  const defender = context.defense.byId[defenderId];
  const defenderMover = floor.byId[defenderId];
  const from = zoneOf(moverMover);
  const list = [];
  // What he is worth where he stands: the catch, or the handoff the handler could make to him (Ola, 27 Dec: a step into a handoff spot is worth the handoff).
  const handoffAt = function (place, fromZone) { return isHandoffSpot(context, moverId, place, fromZone) ? getHandoff(context, moverId, place, defendersNow).value : 0; };
  const beforeValue = Math.max(getCatchValue(context, moverId, moverMover, distanceBetween(defenderMover, moverMover), defendersNow), handoffAt(moverMover, context.cameFrom[moverId]));
  const drift = config.OFF_BEAT_DRIFT_SCALE[getEffectiveLevel(mover, context.offense.settings, "drift")];
  for (const toZone of OFF_BALL_NEIGHBOURS[from]) {
    const taken = floor.movers.some(function (m) { return m.side === "offense" && m.id !== moverId && zoneOf(m) === toZone; });
    if (taken || zones[toZone] === undefined || context.cameFrom[moverId] === toZone) {
      continue;
    }
    const base = getCutBase(context, moverId, toZone);
    const { place, seconds, follow } = base;
    const screeners = [null].concat(floor.movers.filter(function (m) { return m.side === "offense" && m.id !== moverId && m.id !== context.handlerId && !busy.includes(m.id); }).map(function (m) { return m.id; }));
    for (const screenerId of screeners) {
      let share = 0;
      let gap = 0;
      if (screenerId !== null) {
        share = getScreenShare(context, moverMover, place, toZone, floor.byId[screenerId]);
        if (share === 0) {
          continue;
        }
        // The screen's gap, and what the offScreenShooter card adds to it (Ola, 27 Dec: the card gets him open off a screen; the shot bonus is the spot-up card's).
        // The card's feet only count when he comes off the screen to a mid-range or three-point zone (Ola, 27 Dec), not to the rim or the blocks.
        const shooterFeet = ZONE_LEVEL[toZone] >= config.OFF_SCREEN_SHOOTER_MIN_LEVEL ? config.OFF_SCREEN_SHOOTER_FEET * getPassiveCardOn(mover, "offScreenShooter") : 0;
        gap = (getScreenGapFeet(context.offense.byId[screenerId], defender, context.ratingContext) + shooterFeet) * share;
      }
      // The cutter card (Ola, 27 Dec; POS-24): a cut to the rim holds his defender back by feet that grow with the card.
      if (toZone === "rim") {
        gap += config.CUTTER_FEET * getPassiveCardOn(mover, "cutter");
      }
      const heldEnd = getHeldEnd(base, defenderMover, gap);
      const separation = distanceBetween(heldEnd, place);
      const catchAfter = getCatchValue(context, moverId, place, separation, defendersNow);
      const handoffAfter = handoffAt(place, from);
      const gain = Math.max(catchAfter, handoffAfter) - beforeValue - config.OFF_BEAT_COST;
      const scale = drift * (screenerId === null ? 1 : config.OFF_BEAT_SCREENING_SCALE[getEffectiveLevel(context.offense.byId[screenerId], context.offense.settings, "screening")]);
      list.push({ id: "move:" + moverId + ":" + toZone + ":" + (screenerId === null ? "-" : screenerId), value: gain * scale, detail: { moverId, toZone, place, seconds, follow, heldEnd, screenerId, gap, gain, from, after: Math.max(catchAfter * PASS_VALUE_FACTOR, handoffAfter) } });
    }
  }
  return list;
}

// Writes and applies one move: the man walks to the zone, his defender follows (held back by the screen), the event carries what each did. Returns the end of the possession when an
// illegal screen was called, else null.
function makeMove(context, helpers, option) {
  const { moverId, toZone, place, seconds, follow, heldEnd, screenerId, gap, gain, from } = option.detail;
  const { log } = helpers;
  const frameBefore = addFrame(log, snapshotFloor(context.floor, log.attackDir));
  const plan = planChoreography(context, [{ id: moverId, kind: "cut", to: place, minSeconds: seconds }, { ...follow, to: heldEnd }], [], { settle: true });
  const event = pushEvent(log, "offBall", moverId, { kind: screenerId === null ? "cut" : "offScreen", fromZone: from, toZone, screenerId, defenderId: context.matchup[moverId], gapFeet: Math.round(gap * 10) / 10, gain: Math.round(gain * 1000) / 1000 });
  event.fromFrameId = frameBefore;
  event.moves = writeChoreography(log, plan);
  applyChoreography(context.floor, plan);
  event.openFeet = Math.round(distanceBetween(context.floor.byId[event.defenderId], context.floor.byId[moverId]) * 10) / 10;
  event.frameId = addFrame(log, snapshotFloor(context.floor, log.attackDir));
  context.cameFrom[moverId] = from;
  // His defender, chasing him, may hold or bump him (30 Dec, Ola: B); the foul ends the beat.
  const held = runOffBallHoldFoul(context, helpers, context.defense.byId[event.defenderId], moverId);
  if (held !== null) {
    return held;
  }
  // A man who came off a screen: the screener may have moved into his defender (an illegal screen, an offensive foul by him).
  if (screenerId === null) {
    return null;
  }
  const foul = runScreenFoul(context, helpers, context.offense.byId[screenerId], context.defense.byId[event.defenderId]);
  event.switched = foul === null && runOffBallSwitch(context, moverId, screenerId);
  return foul;
}

// What a beat could add to the handler's best option `best` (27 Dec, the wait): per man the chance-weighted amount by which the option he opens (the pass to him, or the handoff)
// is worth more than `best`, the chances being his own (the softmax of his moves against staying, with his offBallIQ); the potential is the largest of these, not the sum, since
// the men would overlap. 0 when the beat would not run (no clock for it, or switched off).
export function getBeatPotential(context, shotClockAfter, best) {
  if (context.offBeat === false || shotClockAfter < config.OFF_BEAT_MIN_SHOT_CLOCK) {
    return 0;
  }
  const defendersNow = getDefendersNow(context);
  let potential = 0;
  for (const m of context.floor.movers.filter(function (x) { return x.side === "offense" && !getBeatBusyIds(context).includes(x.id); })) {
    const worth = getMoves(context, m.id, [context.handlerId], defendersNow).filter(function (o) { return o.value >= config.OFF_BEAT_MIN_GAIN; });
    if (worth.length === 0) {
      continue;
    }
    const chances = getOptionChances(worth.concat([{ id: "stay", value: 0 }]), getRating(context.offense.byId[m.id], "offBallIQ", context.ratingContext));
    const expected = worth.reduce(function (sum, o, i) { return sum + chances[i] * Math.max(0, o.detail.after - best); }, 0);
    potential = Math.max(potential, expected);
  }
  return potential;
}

// The men the beat leaves alone (29 Dec, Ola: when a screen happens the men in it finish the whole screen process): the handler, and the screener while his screen is live (set at the screen,
// plays/ballScreen.js; it ends when the handler passes or does anything but drive or wait, plays/pickPlay.js). He does not cut away, and not back to where he screened from.
export function getBeatBusyIds(context) {
  return context.liveScreen !== undefined && context.afterScreenerId !== undefined ? [context.handlerId, context.afterScreenerId] : [context.handlerId];
}

// The beat. Returns { made (the moves), end (the end of the possession when an illegal screen was called, else null) }.
export function runOffBeat(context, helpers) {
  // Within one action a man does not step straight back to the zone he just left (Ola, 27 Dec: he moves, and then is back in the same zone in the same action); every beat starts
  // clean, and the handoff reads the zones the men came from in this beat (plays/handoff.js).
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
