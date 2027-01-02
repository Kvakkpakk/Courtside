// The ball in the two plays where a defender takes it: a blocked shot, swatted away at the top of the shooter's jump, and a steal on the ball, where the ball is knocked loose and
// picked up. Both are for the picture only: they take the ball's place, height (0 the floor, 1 the rim) and `handShare` (1 held, 0 free) between two court keys.
import { COURT3_BLOCK as BLOCK, COURT3_STEAL as STEAL, COURT3_LOOSE_BALL as LOOSE, COURT3_SHOT_FLIGHT as FLIGHT, COURT3_PASS_ARC as PASS, COURT3_BALL as BALL, COURT3_RAISED_HOOP as HOOP } from "../../data/match3/court3ViewConfig.js";

function smooth(t) { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); }
function between(from, to, k) { return { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k }; }

// A blocked shot: the ball rises in the shooter's hand for `contactMs`, the blocker's hand meets it (`rise` over the release height), then it goes to where it comes down, falling to the floor.
// `lift` is the shooter's lift in rim units at the time; `from` the ball in his hand, `to` where it lands; `elapsed` and `total` the time in the segment.
export function getBlockBall(from, to, lift, elapsed, total) {
  const contact = Math.min(BLOCK.contactMs, total / 2);
  if (elapsed < contact) {
    return { ...from, height: FLIGHT.releaseHeight + lift + BLOCK.rise * smooth(elapsed / contact), handShare: 1 };
  }
  const u = Math.min(1, (elapsed - contact) / Math.max(1, total - contact));
  const top = FLIGHT.releaseHeight + lift + BLOCK.rise;
  return { ...between(from, to, u), height: top * (1 - u * u), handShare: 1 - smooth(u / BLOCK.freeShare) };
}

// A steal on the ball: it stays in the handler's hand until the last `swipeMs` of the segment, is knocked out (it drops to the floor and hops), goes to the thief and rises into his hand.
export function getStealBall(from, to, elapsed, total) {
  const start = Math.max(0, total - STEAL.swipeMs);
  if (elapsed < start) { return { ...from, height: FLIGHT.releaseHeight, handShare: 1 }; }
  const u = Math.min(1, (elapsed - start) / Math.max(1, total - start));
  const go = 1 - (1 - u) * (1 - u);
  const drop = FLIGHT.releaseHeight * (1 - smooth(u / 0.35)), hop = Math.abs(Math.sin(Math.PI * 1.5 * u)) * STEAL.hop * (1 - u) * smooth(u / 0.35);
  return { ...between(from, to, go), height: drop + hop + FLIGHT.releaseHeight * smooth((u - 0.7) / 0.3), handShare: Math.min(1, 1 - smooth(u / 0.2) + smooth((u - 0.7) / 0.3)) };
}

// A loose ball that a man picks up: from where it came down it bounces and rolls to him over the whole time it lies (`time` 0 to 1), slowing as it
// goes with `hops` hops, each lower, and rises into his hand over the last `riseShare` (`endHeight`: his hand, rim units).
export function getLooseBall(from, to, time, endHeight) {
  const along = 1 - (1 - time) * (1 - time), rise = smooth((time - (1 - LOOSE.riseShare)) / LOOSE.riseShare);
  const hop = Math.abs(Math.sin(Math.PI * LOOSE.hops * time)) * LOOSE.hopHeight * (1 - time);
  return { ...between(from, to, along), height: hop * (1 - rise) + endHeight * rise, handShare: rise };
}

// The height of a completed pass by kind (share of the rim's height, 0 the floor) at `share` of its flight: it leaves his hand at the release height and comes to the catcher's hands, `catchLift` (his jump, in the same
// unit) over the release height. A chest pass is flat, an entry pass and a lob arc over the defence (the lob to the man in the air), a bounce pass hits the floor at `bounceAt` and comes up into the hands.
export function getPassHeight(kind, share, catchLift) {
  const release = FLIGHT.releaseHeight, arc = 4 * share * (1 - share);
  if (kind === "entry") { return release + (PASS.entryPeak - release) * arc; }
  if (kind === "lob") { return release + catchLift * smooth(share) + (PASS.lobPeak - release) * arc; }
  if (kind === "bounce") {
    // Falling under gravity (fastest at the floor) and rising out of the bounce, slowing into the hands; the ball's centre is a radius over the floor at the bounce.
    const floor = BALL.radius / HOOP.lift, up = (share - PASS.bounceAt) / (1 - PASS.bounceAt), down = share / PASS.bounceAt;
    return share <= PASS.bounceAt ? floor + (release - floor) * (1 - down * down) : floor + (release - floor) * up * (2 - up);
  }
  return release;
}

// The spin of a completed pass (degrees turned `share` of the way through it): whole turns, so the ball is not turned when it comes to rest in the catcher's hands.
export function getPassSpin(share, flightMs) {
  return 360 * Math.max(1, Math.round(flightMs / PASS.spinTurnMs)) * share;
}
