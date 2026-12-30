import { toPictureY } from "../view/diagram.js";
import { COURT_BALL, COURT_MOTION, COURT_WHISTLE, COURT_FREE_THROW, COURT_MOVE, COURT_TIP } from "../../data/match/courtViewConfig.js";
import { distance, unit, curve, getPassArc, flightAt, hashNumber } from "./courtPaths.js";

// What each kind of event does on the court (the per-event builders of courtTimeline.js's addScene): the walks, jumps, shakes and ball pieces of a drive, a cut, a screen, a pick and
// roll, a post double team, a gamble, a pass, a shot, a foul, free throws, a rebound, a steal and the jump ball. playEvent(m, event, main) gets the scene being built as m (see addScene:
// the clock S, the places before and after, and the functions that add walks, effects and ball pieces) and sets m.ballProgram when it moved the ball.

const OFFSET = { x: COURT_BALL.offsetXFeet, y: COURT_BALL.offsetYFeet };
const key = (id) => String(id);

// How long what an event does takes to play (ms): the scene lasts at least this long.
export function isMoveEvent(event) {
  return ["drive", "offBall", "pickAndRoll", "lowPost", "highPost", "gamble"].includes(event.type);
}

export function shotMsOf(event) {
  const share = COURT_MOTION.shotShare[event.kind];
  return Math.round(COURT_MOTION.shotMs * (share === undefined ? 1 : share));
}

export function getMotionMs(event, next) {
  switch (event.type) {
    case "pass":
    case "inbound":
      return COURT_MOTION.passMs;
    case "shot":
      return event.blocked ? COURT_MOTION.blockMs + COURT_MOTION.missBounceMs : shotMsOf(event) + (event.made ? COURT_MOTION.netMs : COURT_MOTION.missBounceMs + (next !== undefined && next.type === "rebound" ? Math.round(COURT_MOTION.jumpMs * 0.55) : 0));
    case "foul":
    case "inboundFoul":
      return COURT_WHISTLE.ms;
    case "freeThrows":
      return event.attempts * (COURT_FREE_THROW.attemptMs + COURT_MOTION.netMs + COURT_FREE_THROW.returnMs);
    case "rebound":
      return COURT_MOTION.reboundMs;
    case "turnover":
      return event.stealerId !== undefined && event.stealerId !== null ? (event.receiverId !== undefined && event.receiverId !== null ? COURT_MOTION.interceptMs + 500 : COURT_MOTION.stealCloseMs + COURT_MOTION.stealPastMs) : 0;
    case "drive":
      return COURT_MOVE.driveMs;
    case "pickAndRoll":
      return COURT_MOVE.pickMs;
    case "offBall":
      return event.kind === "screen" ? COURT_MOVE.screenMs : event.kind === "cut" ? COURT_MOVE.cutMs : 0;
    case "gamble":
      return COURT_MOVE.lungeMs;
    case "tip":
      return COURT_TIP.ms;
    default:
      return 0;
  }
}


export function playEvent(m, ev, main) {
  const { tl, S, first, entries, target, walks, canMove, hoop, flip, nextEvent, carryState, tip, stoppage, now, was, moved, placeAt, walkEndOf, follow, setWalk, effect, jump, ballNow, addPiece, held, rest, flight, withBall, throwTo, carryPiece, pieceBall, expect } = m;
  if (ev === undefined) {
    return;
  }
  const spotOf = (id) => now(id);
  const restOf = (id) => (now(id) === undefined ? undefined : withBall(now(id)));
  if (ev.type === "tip") {
    // The ball stays with whoever had it until everyone is in the circle, then goes to the middle, is thrown up and tapped.
    const center = { x: 0, y: toPictureY(COURT_TIP.centerY) };
    const start = withBall(center);
    const centerBall = { x: start.x, y: start.y };
    let base = S;
    for (const walk of walks.values()) {
      base = Math.max(base, walk.t1);
    }
    if (!first && carryPiece(S, base) !== undefined) {
      const carried = carryPiece(S, base);
      addPiece(carried);
      const from = pieceBall(carried, base);
      const ms = Math.max(350, (distance(from, centerBall) / 55) * 1000);
      flight(from, centerBall, 2, 1.2, base, ms);
      base += ms;
    }
    jump(ev.playerId, COURT_TIP.jumpFeet, base);
    jump(ev.loserId, COURT_TIP.jumpFeet, base);
    const winner = now(ev.playerId);
    const side = winner !== undefined && winner.x < center.x ? -1 : 1;
    const toss = COURT_TIP.ms - COURT_TIP.tapMs;
    addPiece({ kind: "flight", t0: base, t1: base + toss, f: (u) => flightAt(centerBall, centerBall, 0, COURT_TIP.scale, u) });
    const tapId = ev.toId !== undefined && ev.toId !== null && target.has(key(ev.toId)) ? ev.toId : undefined;
    const t = base + toss;
    if (tapId !== undefined) {
      const to = withBall(placeAt(tapId, t + COURT_TIP.tapMs));
      flight(centerBall, to, 1.5, 1.3, t, COURT_TIP.tapMs);
      held(tapId, t + COURT_TIP.tapMs, t + COURT_TIP.tapMs);
    } else {
      const to = { x: center.x + side * COURT_TIP.tapFeet, y: center.y + 1 };
      flight(centerBall, to, 1.5, 1.3, t, COURT_TIP.tapMs);
      rest(to, t + COURT_TIP.tapMs, t + COURT_TIP.tapMs);
    }
    m.ballProgram = true;
    return;
  }
  if (ev.type === "drive" && canMove && moved(ev.playerId)) {
    const from = was(ev.playerId);
    const to = now(ev.playerId);
    const guard = was(ev.defenderId);
    const direction = unit(from, to);
    const side = guard === undefined ? 1 : ((guard.x - from.x) * -direction.y + (guard.y - from.y) * direction.x) > 0 ? -1 : 1;
    const path = curve(from, to, COURT_MOVE.driveBulge, side);
    setWalk(ev.playerId, path, COURT_MOVE.driveMs);
    follow(ev.defenderId, COURT_MOVE.driveMs, COURT_MOVE.trailDelay);
    follow(ev.helperId, COURT_MOVE.driveMs, COURT_MOVE.helpDelay);
    follow(ev.rotatorId, COURT_MOVE.driveMs, COURT_MOVE.rotateDelay);
    return;
  }
  if (ev.type === "offBall" && ev.kind === "cut" && canMove && moved(ev.playerId)) {
    const from = was(ev.playerId);
    const to = now(ev.playerId);
    const direction = unit(from, to);
    let perpendicular = { x: -direction.y, y: direction.x };
    if (perpendicular.x * from.x > 0) {
      perpendicular = { x: -perpendicular.x, y: -perpendicular.y };
    }
    const fake = { x: from.x + perpendicular.x * COURT_MOVE.cutFakeFeet - direction.x * 0.8, y: from.y + perpendicular.y * COURT_MOVE.cutFakeFeet - direction.y * 0.8 };
    setWalk(ev.playerId, [from, fake, ...curve(fake, to, 0.12, -1).slice(1)], COURT_MOVE.cutMs);
    follow(ev.defenderId, COURT_MOVE.cutMs, COURT_MOVE.trailDelay * 2);
    return;
  }
  if (ev.type === "offBall" && ev.kind === "screen" && canMove && moved(ev.playerId)) {
    const from = was(ev.playerId);
    const to = now(ev.playerId);
    const screener = now(ev.screenerId);
    if (screener !== undefined) {
      follow(ev.screenerId, COURT_MOVE.screenMs * 0.6, 0);
      const direction = unit(screener, to);
      setWalk(ev.playerId, [from, { x: screener.x + direction.x * COURT_MOVE.screenGapFeet, y: screener.y + direction.y * COURT_MOVE.screenGapFeet }, to], COURT_MOVE.screenMs, S, 0.1);
      const guardFrom = was(ev.defenderId);
      const guardTo = now(ev.defenderId);
      if (guardFrom !== undefined && guardTo !== undefined) {
        setWalk(ev.defenderId, [guardFrom, { x: screener.x - direction.x * COURT_MOVE.screenGapFeet, y: screener.y - direction.y * COURT_MOVE.screenGapFeet }, guardTo], COURT_MOVE.screenMs, S, COURT_MOVE.screenedDelay);
      }
    } else {
      follow(ev.playerId, COURT_MOVE.screenMs, 0);
    }
    return;
  }
  if (ev.type === "pickAndRoll" && canMove && (moved(ev.playerId) || moved(ev.screenerId) || moved(ev.defenderId))) {
    const handlerFrom = was(ev.playerId);
    const handlerTo = now(ev.playerId);
    const screenerFrom = was(ev.screenerId);
    const screenerTo = now(ev.screenerId);
    const guardFrom = was(ev.defenderId);
    const guardTo = now(ev.defenderId);
    if (handlerFrom !== undefined && screenerFrom !== undefined && screenerTo !== undefined && guardFrom !== undefined && guardTo !== undefined) {
      const toGuard = unit(handlerFrom, guardFrom);
      const spot = { x: handlerFrom.x + toGuard.x * COURT_MOVE.screenGapFeet * 1.2, y: handlerFrom.y + toGuard.y * COURT_MOVE.screenGapFeet * 1.2 };
      const away = unit(spot, screenerTo);
      setWalk(ev.screenerId, [screenerFrom, spot, screenerTo], COURT_MOVE.pickMs, S, 0);
      if (moved(ev.playerId)) {
        setWalk(ev.playerId, [handlerFrom, { x: spot.x + away.x * COURT_MOVE.screenGapFeet, y: spot.y + away.y * COURT_MOVE.screenGapFeet }, handlerTo], COURT_MOVE.pickMs, S, 0.12);
      }
      setWalk(ev.defenderId, [guardFrom, { x: spot.x - away.x * COURT_MOVE.screenGapFeet, y: spot.y - away.y * COURT_MOVE.screenGapFeet }, guardTo], COURT_MOVE.pickMs, S, COURT_MOVE.screenedDelay);
    } else {
      follow(ev.playerId, COURT_MOVE.pickMs, 0);
    }
    return;
  }
  if ((ev.type === "lowPost" || ev.type === "highPost") && ev.doubledBy !== undefined && canMove) {
    follow(ev.doubledBy, COURT_MOVE.driveMs, COURT_MOVE.helpDelay);
    return;
  }
  if (ev.type === "gamble" && canMove && now(ev.defenderId) !== undefined) {
    const handler = now(ev.playerId);
    const man = now(ev.manId);
    const lungeTarget = ev.kind === "lane" && man !== undefined && handler !== undefined ? { x: (handler.x + man.x) / 2, y: (handler.y + man.y) / 2 } : handler;
    if (lungeTarget !== undefined) {
      const place = now(ev.defenderId);
      const out = Math.min(COURT_MOVE.lungeMaxFeet, ev.outFeet === undefined ? COURT_MOVE.lungeMaxFeet : ev.outFeet);
      const direction = unit(place, lungeTarget);
      effect(ev.defenderId, "lunge", S + walkEndOf(ev.defenderId) - S, COURT_MOVE.lungeMs, { dx: direction.x * out, dy: direction.y * out });
    }
    return;
  }
  if ((ev.type === "pass" || ev.type === "inbound") && target.has(key(ev.playerId)) && target.has(key(ev.toId))) {
    throwTo(ev.toId, S);
    m.ballProgram = true;
    if (main && ev.toId !== undefined && ev.toId !== null) {
      expect.push({ kind: "pass", id: ev.toId });
    }
    return;
  }
  if (ev.type === "shot" && target.has(key(ev.playerId))) {
    // The shot goes up when the shooter stands at his place.
    const release = Math.max(S, walkEndOf(ev.playerId));
    const shotMs = shotMsOf(ev);
    const shooterAt = withBall(placeAt(ev.playerId, release));
    const feet = COURT_MOTION.shooterJumpFeet[ev.kind] === undefined ? COURT_MOTION.jumpFeet : COURT_MOTION.shooterJumpFeet[ev.kind];
    jump(ev.playerId, feet, release);
    // (The ball is in the shooter's hands until the release.)
    if (release > S) {
      held(ev.playerId, S, release);
    }
    if (ev.blocked && ev.blockerId !== null && ev.blockerId !== undefined && target.has(key(ev.blockerId))) {
      const blocker = placeAt(ev.blockerId, release);
      jump(ev.blockerId, COURT_MOTION.jumpFeet, release);
      const swat = { x: blocker.x + (blocker.x >= hoop.x ? 1 : -1) * COURT_MOTION.blockAwayFeet, y: blocker.y - flip * 1 };
      const hand = { x: blocker.x, y: blocker.y - flip * 1.5 };
      flight(shooterAt, hand, COURT_MOTION.rimShotArcFeet, 1.2, release, COURT_MOTION.blockMs);
      flight(hand, swat, COURT_MOTION.rimShotArcFeet, 1.2, release + COURT_MOTION.blockMs, COURT_MOTION.missBounceMs);
      rest(swat, release + COURT_MOTION.blockMs + COURT_MOTION.missBounceMs, release + COURT_MOTION.blockMs + COURT_MOTION.missBounceMs);
      m.ballProgram = true;
      return;
    }
    const arc = ev.kind === "rim" || ev.kind === "post" ? COURT_MOTION.rimShotArcFeet : COURT_MOTION.shotArcFeet;
    flight(shooterAt, hoop, arc, COURT_MOTION.shotScale, release, shotMs);
    if (ev.made) {
      const under = { x: hoop.x, y: hoop.y + COURT_MOTION.netDropFeet };
      addPiece({ kind: "flight", t0: release + shotMs, t1: release + shotMs + COURT_MOTION.netMs, f: (u) => ({ x: hoop.x, y: hoop.y + (under.y - hoop.y) * u, scale: 1 + (0.9 - 1) * u }) });
      rest(under, release + shotMs + COURT_MOTION.netMs, release + shotMs + COURT_MOTION.netMs, 0.9);
      effect("rim", "rim", release, shotMs + COURT_MOTION.netMs, { flip });
      if (main) {
        expect.push({ kind: "made", hoop });
      }
      m.ballProgram = true;
      return;
    }
    const rebounder = nextEvent !== undefined && nextEvent.type === "rebound" && target.has(key(nextEvent.playerId)) ? nextEvent.playerId : undefined;
    const hoopAt = { x: hoop.x, y: hoop.y };
    if (rebounder === undefined) {
      const angle = hashNumber(String(ev.playerId) + "|" + String(ev.possession)) * Math.PI;
      const [near, far] = COURT_MOTION.missBounceFeet;
      const length = near + (far - near) * hashNumber(String(ev.possession) + "|" + String(ev.playerId));
      const away = { x: hoop.x + Math.cos(angle + Math.PI / 2) * length * (hashNumber(String(ev.playerId)) < 0.5 ? 1 : -1), y: hoop.y - flip * Math.sin(angle) * length };
      flight(hoopAt, away, COURT_MOTION.missBounceArcFeet, 1.25, release + shotMs, COURT_MOTION.missBounceMs);
      rest(away, release + shotMs + COURT_MOTION.missBounceMs, release + shotMs + COURT_MOTION.missBounceMs);
      m.ballProgram = true;
      return;
    }
    // The ball bounces to the one who wins the rebound; he and the man on him jump for it, the ball comes down in his hands.
    const descentMs = Math.round(COURT_MOTION.jumpMs * 0.55);
    const bounceStart = release + shotMs;
    const arrive = bounceStart + COURT_MOTION.missBounceMs;
    const jumpStart = Math.max(S, arrive - Math.round(COURT_MOTION.jumpMs * 0.45));
    const at = placeAt(nextEvent.playerId, arrive + descentMs);
    const apex = { x: at.x + OFFSET.x, y: at.y + OFFSET.y - COURT_MOTION.jumpFeet };
    jump(nextEvent.playerId, COURT_MOTION.jumpFeet, jumpStart);
    const mine = entries.find((entry) => key(entry.id) === key(nextEvent.playerId));
    let rival;
    if (mine !== undefined) {
      for (const entry of entries) {
        if (entry.bench || entry.referee !== undefined || entry.defense === mine.defense) {
          continue;
        }
        if (rival === undefined || distance(entry.place, mine.place) < distance(rival.place, mine.place)) {
          rival = entry;
        }
      }
    }
    if (rival !== undefined) {
      jump(rival.id, COURT_MOTION.jumpFeet * 0.85, Math.max(S, jumpStart - Math.round(COURT_MOTION.jumpMs * 0.08)));
    }
    flight(hoopAt, apex, COURT_MOTION.missBounceArcFeet, 1.25, bounceStart, COURT_MOTION.missBounceMs);
    const landed = withBall(placeAt(nextEvent.playerId, arrive + descentMs));
    flight(apex, landed, 0.4, 1, arrive, descentMs);
    held(nextEvent.playerId, arrive + descentMs, arrive + descentMs);
    tl.reboundDone = { id: key(nextEvent.playerId), possession: ev.possession };
    m.ballProgram = true;
    return;
  }
  if ((ev.type === "foul" || ev.type === "inboundFoul") && target.has(key(ev.playerId))) {
    const fouled = placeAt(ev.playerId, S);
    effect(ev.playerId, "shake", S, COURT_WHISTLE.shakeMs, { dx: COURT_WHISTLE.shakeFeet });
    let nearest;
    for (const entry of entries) {
      if (entry.referee === undefined || !String(entry.id).startsWith("referee-")) {
        continue;
      }
      if (nearest === undefined || distance(entry.place, fouled) < distance(nearest, fouled)) {
        nearest = entry.place;
      }
    }
    if (nearest !== undefined) {
      effect("whistle", "whistle", S, COURT_WHISTLE.ms, { at: { x: nearest.x, y: nearest.y } });
    }
    return;
  }
  if (ev.type === "freeThrows" && target.has(key(ev.playerId))) {
    const shooter = target.get(key(ev.playerId));
    const from = withBall(shooter);
    const made = [];
    const order = Array.from({ length: ev.attempts }, (_, index) => index).sort((a, b) => hashNumber(String(ev.possession) + "|" + a) - hashNumber(String(ev.possession) + "|" + b));
    order.forEach((index, rank) => {
      made[index] = rank < ev.made;
    });
    let t = Math.max(S, walkEndOf(ev.playerId));
    // The ball comes back to the shooter first (it lay under the hoop or was with another man).
    const carriedBall = ballNow(S);
    if (carriedBall !== undefined && carryState !== undefined && !(carryState.id !== undefined && key(carryState.id) === key(ev.playerId))) {
      t = Math.max(t, throwTo(ev.playerId, S, COURT_MOTION.passMs));
    } else if (t > S) {
      held(ev.playerId, S, t);
    }
    for (let attempt = 0; attempt < ev.attempts; attempt++) {
      flight(from, hoop, COURT_FREE_THROW.arcFeet, COURT_MOTION.shotScale, t, COURT_FREE_THROW.attemptMs);
      jump(ev.playerId, COURT_MOTION.jumpFeet * 0.5, t);
      t += COURT_FREE_THROW.attemptMs;
      let at;
      if (made[attempt]) {
        const under = { x: hoop.x, y: hoop.y + COURT_MOTION.netDropFeet };
        addPiece({ kind: "flight", t0: t, t1: t + COURT_MOTION.netMs, f: (u) => ({ x: hoop.x, y: hoop.y + (under.y - hoop.y) * u, scale: 1 + (0.9 - 1) * u }) });
        effect("rim", "rim", t - 200, COURT_MOTION.netMs + 200, { flip });
        t += COURT_MOTION.netMs;
        at = { x: under.x, y: under.y };
      } else {
        const off = { x: hoop.x + (hashNumber(String(ev.possession) + "m" + attempt) < 0.5 ? -4 : 4), y: hoop.y + flip * 3 };
        const ms = COURT_MOTION.missBounceMs * 0.6;
        flight({ x: hoop.x, y: hoop.y }, off, COURT_MOTION.missBounceArcFeet, 1.2, t, ms);
        t += ms;
        at = off;
      }
      flight(at, from, 1, 1.1, t, COURT_FREE_THROW.returnMs);
      t += COURT_FREE_THROW.returnMs;
    }
    held(ev.playerId, t, t);
    m.ballProgram = true;
    return;
  }
  if (ev.type === "rebound" && target.has(key(ev.playerId))) {
    if (tl.reboundDone !== undefined && tl.reboundDone.id === key(ev.playerId) && tl.reboundDone.possession === ev.possession) {
      tl.reboundDone = undefined;
      if (main) {
        expect.push({ kind: "rebound", id: ev.playerId });
      }
      return;
    }
    const from = ballNow(S) || hoop;
    jump(ev.playerId, COURT_MOTION.jumpFeet, S);
    const arrive = S + COURT_MOTION.reboundMs;
    const to = withBall(placeAt(ev.playerId, arrive));
    flight(from, to, COURT_MOTION.reboundArcFeet, 1.2, S, COURT_MOTION.reboundMs);
    held(ev.playerId, arrive, arrive);
    m.ballProgram = true;
    if (main) {
      expect.push({ kind: "rebound", id: ev.playerId });
    }
    return;
  }
  if (ev.type === "turnover" && ev.stealerId !== undefined && ev.stealerId !== null && target.has(key(ev.stealerId)) && target.has(key(ev.playerId))) {
    const handler = now(ev.playerId);
    const stealerPlace = now(ev.stealerId);
    const stealerFrom = was(ev.stealerId) || stealerPlace;
    const receiver = ev.receiverId !== undefined && ev.receiverId !== null ? now(ev.receiverId) : undefined;
    const handlerOffset = { x: OFFSET.x, y: OFFSET.y };
    const intercept = receiver !== undefined && distance(stealerPlace, receiver) < distance(stealerPlace, handler);
    if (intercept) {
      // An interception: the ball heads for where the pass goes and the defender moves into the middle of the line of the pass, setting off before the pass if it is a long way for him.
      const passFrom = was(ev.playerId) || handler;
      const meet = { x: passFrom.x + (receiver.x - passFrom.x) * 0.55, y: passFrom.y + (receiver.y - passFrom.y) * 0.55 };
      const walk = setWalk(ev.stealerId, [stealerFrom, meet], Math.max(COURT_MOTION.interceptMs, 0));
      const throwFrom0 = ballNow(S) || withBall(passFrom);
      const flightMs = Math.max(Math.round(COURT_MOTION.passMs * 0.55), (distance(throwFrom0, { x: meet.x + handlerOffset.x, y: meet.y + handlerOffset.y }) / 55) * 1000);
      const moveMs = walk.t1 - S;
      const lead = Math.max(0, moveMs - flightMs);
      const throwFrom = ballNow(S) || withBall(passFrom);
      const catchAt = { x: meet.x + handlerOffset.x, y: meet.y + handlerOffset.y };
      if (lead > 0) {
        rest(throwFrom, S, S + lead, 1);
      }
      const arc = getPassArc(throwFrom, catchAt);
      flight(throwFrom, catchAt, arc.arcFeet, arc.scale, S + lead, flightMs);
      jump(ev.stealerId, COURT_MOTION.jumpFeet * 0.6, Math.max(S, S + lead + flightMs - Math.round(COURT_MOTION.jumpMs * 0.45)));
      held(ev.stealerId, S + lead + flightMs, S + lead + flightMs);
      m.ballProgram = true;
      if (main) {
        expect.push({ kind: "steal", id: ev.stealerId });
      }
      return;
    }
    // A steal from the one with the ball: the defender gets on top of him, takes it, and ends on the other side of him (when he is ahead) or, if not, back toward the basket with the ball.
    const down = -flip;
    const toward = (stealerFrom.y - handler.y) * down >= -0.5 ? 1 : 0;
    const side = stealerFrom.x >= handler.x ? 1 : -1;
    const above = stealerFrom.y >= handler.y ? 1 : -1;
    const contact = { x: handler.x + side * COURT_MOTION.stealContactFeet * 0.5, y: handler.y + above * COURT_MOTION.stealContactFeet * 0.8 };
    const past = { x: handler.x - side * COURT_MOTION.stealContactFeet * 0.3, y: handler.y + down * COURT_MOTION.stealPastFeet };
    const path = toward ? [stealerFrom, contact, past] : [stealerFrom, contact];
    const closeMs = COURT_MOTION.stealCloseMs;
    const walk = setWalk(ev.stealerId, path, closeMs + (toward ? COURT_MOTION.stealPastMs : 0));
    const holdMs = Math.round(closeMs * 0.62);
    const takeFromAt = ballNow(S) || withBall(handler);
    rest(takeFromAt, S, S + holdMs, 1);
    // The ball goes to where the defender's hands are when it gets there (he is still on his way), and then is with him.
    let takeMs = Math.max(closeMs - holdMs, 120);
    let takeAt = withBall(placeAt(ev.stealerId, S + holdMs + takeMs));
    for (let round = 0; round < 4; round++) {
      takeMs = Math.max(closeMs - holdMs, (distance(takeFromAt, takeAt) / 55) * 1000);
      takeAt = withBall(placeAt(ev.stealerId, S + holdMs + takeMs));
    }
    flight(takeFromAt, takeAt, 1, 1.15, S + holdMs, takeMs);
    held(ev.stealerId, S + holdMs + takeMs, Math.max(walk.t1, S + holdMs + takeMs));
    effect(ev.playerId, "shake", S, COURT_WHISTLE.shakeMs, { dx: COURT_WHISTLE.shakeFeet });
    m.ballProgram = true;
    if (main) {
      expect.push({ kind: "steal", id: ev.stealerId });
    }
    return;
  }
}
