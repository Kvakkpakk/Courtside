// The ball's path of one shot in the half court's picture, in 3D.
// Space is the picture's own, around the rim's centre: `u` sideways, `v` toward the court (in front of the rim, the shooter's side), `w` the height as a share of the rim's height (1 the rim's
// plane). A share is `COURT3_RAISED_HOOP.lift` picture feet high, so a ball and a ring can be measured in one unit (feet): the ring's radius is `rimRx`, the ball's `COURT3_BALL.radius`.
// planShot picks what the shot does (swish, bank, rim in, front rim, back rim, glass) from its id, kind, result and where the miss lands (court3/gameRecord.js has that from the rebound), builds
// the path in two parts (`flightAt` to the first touch of the rim or the glass, `afterAt` from there) and tests the whole path against the ring and the glass (getClip), so nothing clips.
import { COURT3_BALL, COURT3_RAISED_HOOP as H, COURT3_SHOT_FLIGHT as FLIGHT, COURT3_REBOUND_JUMP as JUMP, COURT3_SHOT_BANK as BANK } from "../../data/match3/court3ViewConfig.js";
import { getArcRoll } from "./shotArc.js";

export const RING_RADIUS = H.rimRx;
// How far to one side of the ring's middle a miss off the rim touches it (feet).
const RING_REACH = 1.3;
export const BALL_RADIUS = COURT3_BALL.radius;
// The ring is drawn as a tube of this thickness (hoop3.js: its real thickness); the ball's surface stays out of it, and a touch rests on it.
const TUBE = H.ringStroke / 2;
// The planner keeps `PLAN_MARGIN` off the tube, and a touch rests that far and a little more from it.
const TOUCH_GAP = 0.07;
// The glass stands behind the ring (the real board is 6 in from the ring's back; the picture's ring is bigger than real, so the gap is scaled with it).
export const BOARD_V = -(RING_RADIUS + 1.0);
const FEET = H.lift;
// The board is drawn centred on the rim's height (hoop3.js: its centre is `boardY - lift` on the screen, the rim's plane too).
const BOARD_LOW = 1 - H.boardHalfHeight / FEET;
const BOARD_HIGH = 1 + H.boardHalfHeight / FEET;
const clamp = function (value, low, high) { return Math.min(high, Math.max(low, value)); };

function ringPoint(angle) {
  return { u: RING_RADIUS * Math.sin(angle), v: RING_RADIUS * Math.cos(angle) };
}

// The first moment the ball goes up through the ring from below, or its centre is closer than a ball's radius to the ring's wire (a torus of radius RING_RADIUS in the plane w = 1) or behind the glass, or null. `path` is a function of
// the progress 0..1 giving { u, v, w }. A touch (a distance of exactly the radius) is no clip.
export function getClip(path, steps = 240, margin = 0) {
  let before = null;
  for (let i = 0; i <= steps; i++) {
    const p = path(i / steps);
    const d = Math.hypot(p.u, p.v);
    // Up through the ring from below (a ball under the basket going up through the net and the ring).
    if (before !== null && before.w < 1 && p.w >= 1 && d < RING_RADIUS) { return { at: i / steps, what: "below" }; }
    before = { w: p.w };
    const near = Math.hypot(d - RING_RADIUS, (p.w - 1) * FEET);
    if (near < BALL_RADIUS + TUBE + margin - 1e-6) { return { at: i / steps, what: "ring" }; }
    // The glass: as wide as the drawn board, from its bottom to its top in height (shares of the rim's height, from the picture's board), the ball's centre a radius in front of its face.
    if (p.v < BOARD_V + BALL_RADIUS - 1e-6 && Math.abs(p.u) < H.boardHalfWidth + BALL_RADIUS && p.w > BOARD_LOW && p.w < BOARD_HIGH) { return { at: i / steps, what: "glass" }; }
  }
  return null;
}

function chooseVariant(kind, id, made, start, landing, dunk) {
  const roll = getArcRoll(id * 13 + 5);
  const sideways = Math.abs(start.u) / (Math.abs(start.v) + 1);
  if (made) {
    if (dunk !== true && BANK[kind] !== undefined && sideways > BANK.sideways && roll < BANK[kind]) { return "bank"; }
    return roll < 0.72 ? "swish" : "rimIn";
  }
  if (landing === null) { return roll < 0.5 ? "frontRim" : "backRim"; }
  if (landing.v < 0.5) { return roll < 0.7 ? "glass" : "backRim"; }
  return roll < 0.4 ? "frontRim" : roll < 0.75 ? "backRim" : "glass";
}

// The touch point (the ball's centre) of each variant, and where the ball is after it.
function getTouch(variant, id, start) {
  const roll = function (n) { return getArcRoll(id * 31 + n); };
  const lean = (roll(1) - 0.5) * 0.9;
  const lift = (20 + roll(2) * 30) * Math.PI / 180;
  const flat = (BALL_RADIUS + TUBE + TOUCH_GAP) * Math.cos(lift);
  const up = 1 + ((BALL_RADIUS + TUBE + TOUCH_GAP) * Math.sin(lift)) / FEET;
  if (variant === "swish") {
    const angle = roll(3) * Math.PI * 2;
    const reach = roll(4) * 0.45;
    return { u: reach * Math.sin(angle), v: reach * Math.cos(angle), w: 1 };
  }
  if (variant === "rimIn") {
    const front = roll(5) < 0.55;
    const wire = ringPoint(front ? lean : Math.PI + lean);
    const inward = (RING_RADIUS - flat) / RING_RADIUS;
    return { u: wire.u * inward, v: wire.v * inward, w: up };
  }
  if (variant === "frontRim") {
    const wire = ringPoint(lean);
    const outward = (RING_RADIUS + flat) / RING_RADIUS;
    return { u: wire.u * outward, v: wire.v * outward, w: up };
  }
  if (variant === "backRim") {
    const wire = ringPoint(Math.PI + lean);
    const inward = (RING_RADIUS - flat) / RING_RADIUS;
    return { u: wire.u * inward, v: wire.v * inward, w: up };
  }
  return { u: clamp(start.u * 0.12 + (roll(6) - 0.5) * 1.2, -1.2, 1.2), v: BOARD_V + BALL_RADIUS, w: 1.2 + roll(7) * 0.35 };
}

// The flight: a straight line over the floor to the point `FLIGHT.entryFeet` short of the touch point while the height rises in an arc to the peak, then the last `entryShare` of the time falls
// from the peak into the touch point (so the ball comes down on the ring from above, never up from under it). A shot from inside the ring's reach (a lay-up) leaves the hand at the rim's height or
// over it (`jumpW`): the man is under the ring there and the ball could not pass its plane any other way.
function makeFlight(start, touch, peak, from) {
  const split = 1 - FLIGHT.entryShare;
  const distance = Math.hypot(start.u - touch.u, start.v - touch.v);
  const share = distance === 0 ? 0 : Math.min(1, FLIGHT.entryFeet / distance);
  const entry = { u: touch.u + (start.u - touch.u) * share, v: touch.v + (start.v - touch.v) * share };
  return function (progress) {
    if (progress <= split) {
      const rise = progress / split;
      return { u: start.u + (entry.u - start.u) * rise, v: start.v + (entry.v - start.v) * rise, w: from + (Math.max(peak, from) - from) * Math.sin(rise * Math.PI / 2) };
    }
    const down = (progress - split) / FLIGHT.entryShare;
    return { u: entry.u + (touch.u - entry.u) * down, v: entry.v + (touch.v - entry.v) * down, w: touch.w + (Math.max(peak, from) - touch.w) * (1 - down * down) };
  };
}

// The flight as it is drawn, so the planner tests what the picture shows.
// `hit` is { u, v, w }; `onRing` is a front-rim or back-rim miss (the others are drawn as planned).
export function getDrawnFlight(plan, hit, onRing) {
  const smooth = function (x) { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };
  return function (progress) {
    const at = plan.flightAt(progress);
    if (!onRing) { return at; }
    const blend = smooth((progress - 0.8) / 0.2);
    const along = Math.pow(progress, 1.6);
    // A touch of height (a few inches, at the end of the flight) keeps the ball clear of the ring's near tube on the way.
    const clear = progress > 0.6 && progress < 0.95 ? JUMP.ringClearShare * Math.sin((Math.PI * (progress - 0.6)) / 0.35) : 0;
    return { u: at.u + (hit.u - at.u) * along, v: at.v + (hit.v - at.v) * along, w: at.w + (hit.w - at.w) * blend + clear };
  };
}

// What happens after the touch: a made shot goes to the middle and falls straight down to the floor (the first `settle` of the time slides it there); a miss bounces off to the landing with
// an upward kick of `kick` (a share of the rim's height per unit time) and falls.
function makeAfter(variant, touch, landing, kick) {
  if (variant === "swish") {
    return function (progress) { return { u: touch.u, v: touch.v, w: Math.max(0, 1 - progress) }; };
  }
  if (variant === "rimIn" || variant === "bank") {
    const settle = variant === "bank" ? 0.4 : 0.3;
    return function (progress) {
      const q = clamp(progress / settle, 0, 1);
      const slide = q * q * (3 - 2 * q);
      const slideW = touch.w + (1 - touch.w) * slide;
      const fall = progress <= settle ? 0 : (progress - settle) / (1 - settle);
      return { u: touch.u * (1 - slide), v: touch.v * (1 - slide), w: Math.max(0, slideW * (1 - fall)) };
    };
  }
  // A ball that came down under the ring's reach would have to fall through the wire: it comes down just outside it (`drop`) and rolls the rest of the way on the floor.
  const reach = RING_RADIUS + BALL_RADIUS + TUBE + 0.3;
  const away = Math.hypot(landing.u, landing.v);
  const drop = away >= reach ? landing : away === 0 ? { u: reach, v: 0 } : { u: landing.u * reach / away, v: landing.v * reach / away };
  const rolls = away < reach;
  return function (progress) {
    if (rolls && progress > 0.85) {
      const roll = (progress - 0.85) / 0.15;
      return { u: drop.u + (landing.u - drop.u) * roll, v: drop.v + (landing.v - drop.v) * roll, w: 0 };
    }
    const own = rolls ? progress / 0.85 : progress;
    const q = 1 - Math.pow(1 - own, 2.2);
    const w = touch.w * (1 - own) + kick * Math.sin(Math.PI * own) * (1 - own);
    return { u: touch.u + (drop.u - touch.u) * q, v: touch.v + (drop.v - touch.v) * q, w: Math.max(0, w) };
  };
}

// `start` and `landing` are { u, v } around the rim (landing null for a made shot or when there is none). Returns { variant, touch, flightAt, afterAt, clip } (clip null: the path is clean).
export function planShot({ kind, id, made, start, landing, peak, dunk }) {
  const chosen = chooseVariant(kind, id, made, start, landing, dunk);
  const order = made ? [chosen, "swish", "rimIn"] : [chosen, "frontRim", "glass", "backRim"];
  const target = function (touch) { return made ? { u: 0, v: 0 } : landing === null ? { u: touch.u * 2.5, v: touch.v * 2.5 + 2 } : landing; };
  let last = null;
  for (const variant of order) {
    const touch = getTouch(variant, id, start);
    for (const from of [FLIGHT.releaseHeight, 0.6, 0.9, 1.15, 1.4, 1.7]) {
      // A miss off the ring is flown to the point where it meets the ring (one straight line along the ground: a putback's line is not flown elsewhere first).
      const hit = getRingHit(variant, touch);
      const flightAt = makeFlight({ u: start.u, v: start.v, w: from }, hit === null ? touch : hit, peak, from);
      // What the picture draws (getDrawnFlight) is what is tested: a miss off the ring is drawn to its hit point along one line, which is not the line the flight was built on.
      const drawn = hit !== null ? getDrawnFlight({ flightAt }, hit, true) : flightAt;
      if (getClip(drawn, 480, 0.06) !== null) { continue; }
      for (const kick of [0.4, 0.8, 1.3, 2, 3, 4.5, 6]) {
        const afterAt = makeAfter(variant, touch, target(touch), kick);
        last = { variant, touch, hit, flightAt, afterAt, clip: getClip(afterAt, 480, 0.06), from };
        if (last.clip === null) { return last; }
      }
    }
  }
  if (last === null) {
    const touch = getTouch("swish", id, start);
    const flightAt = makeFlight({ u: start.u, v: start.v, w: 1.7 }, touch, peak, 1.7);
    return { variant: "swish", touch, hit: null, flightAt, afterAt: makeAfter("swish", touch, { u: 0, v: 0 }, 0), clip: getClip(flightAt), from: 1.7 };
  }
  return last;
}

// Where a miss off the ring meets it, { u, v, w } (null for the other variants): across the ring at most `RING_REACH` from the middle, on its near line (front rim) or far line (back rim).
export function getRingHit(variant, touch) {
  if (variant !== "frontRim" && variant !== "backRim") { return null; }
  const across = clamp(touch.u, -RING_REACH, RING_REACH);
  return { u: across, v: 0, w: getRingRest(variant === "frontRim", across) };
}

// The height (share of the rim's) of a ball resting on the ring's tube at `across` feet from the middle, straight in front of it or behind it (`near`: the front half of the drawn ring;): the ball's
// bottom sits on the top of the drawn outline, and no lower than the planner's ring (a circle of radius `rimRx`) allows, so the ball's surface stays out of the tube.
export function getRingRest(near, across) {
  const edge = H.rimRy * Math.sqrt(Math.max(0, 1 - (across / H.rimRx) * (across / H.rimRx)));
  const picture = (near ? BALL_RADIUS - edge : BALL_RADIUS + edge) + TUBE;
  const reach = BALL_RADIUS + TUBE;
  const model = Math.sqrt(Math.max(0, reach * reach - (RING_RADIUS - Math.abs(across)) ** 2)) + 0.002;
  return 1 + Math.max(picture, model) / FEET;
}
