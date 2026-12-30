import { COURT_RUN_FEET_PER_SECOND, COURT_MOTION, COURT_WHISTLE, COURT_FREE_THROW, COURT_MOVE, COURT_TIP, COURT_BALL } from "./courtViewConfigV1.js";

// The ball and the players in motion on the court view (Ola: draw everything). The picture is a snapshot after each event (see makeFrame in
// js/match/possession.js); this draws what happens on the way to it: the ball in flight (a pass, a shot, a miss off the rim, a rebound, a steal, a block), the
// shooter and the rebounder jumping. It only draws; it changes no result and uses no random numbers (a miss bounces to a place made from the ids).
// Everything is in the picture's units (feet, y down). Animations are Web Animations on the ball and the token groups, so they can be cancelled at the next picture.

function hashNumber(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 4294967296;
}

// The frames of a flight from one point to another: a straight line on the floor, a rise (up the picture) and a growing ball in the middle.
function flight(from, to, arcFeet, scale) {
  const frames = [];
  for (let step = 0; step <= COURT_MOTION.samples; step++) {
    const t = step / COURT_MOTION.samples;
    const height = 4 * t * (1 - t);
    frames.push({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t - arcFeet * height, scale: 1 + (scale - 1) * height });
  }
  return frames;
}

// The arc of a pass follows its length (Ola: define the arc): a share of the distance, between a floor and a ceiling, and never more than a fifth of the distance, so the rise
// cannot come down faster than the ball travels (a short pass up the picture would otherwise go backwards at the end). The ball grows with the arc.
export function getPassArc(from, to) {
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  const arc = Math.min(Math.max(distance * COURT_MOTION.passArcShare, COURT_MOTION.passArcMinFeet), COURT_MOTION.passArcMaxFeet, distance * COURT_MOTION.passArcMaxShare);
  return { arcFeet: arc, scale: 1 + (COURT_MOTION.passScale - 1) * Math.min(1, arc / COURT_MOTION.passArcFeet) };
}

function passFlight(from, to) {
  const arc = getPassArc(from, to);
  return flight(from, to, arc.arcFeet, arc.scale);
}

function toKeyframes(frames) {
  return frames.map((frame) => ({ transform: "translate(" + frame.x + "px, " + frame.y + "px) scale(" + frame.scale + ")" }));
}

// The ball's animation: the pieces after each other (each { frames, ms }), ending where the last one ends.
function playBall(court, pieces) {
  const all = [];
  let total = 0;
  for (const piece of pieces) {
    total += piece.ms;
  }
  // The first piece starts where the ball is seen and eases into its own path.
  if (ballSeen !== undefined && pieces.length > 0) {
    const first = pieces[0].frames;
    const dx = ballSeen.x - first[0].x;
    const dy = ballSeen.y - first[0].y;
    if (Math.hypot(dx, dy) > 0.3) {
      pieces[0].frames = first.map((frame, index) => ({ ...frame, x: frame.x + dx * (1 - index / (first.length - 1)), y: frame.y + dy * (1 - index / (first.length - 1)) }));
    }
  }
  let elapsed = 0;
  for (const piece of pieces) {
    const offsetStart = elapsed / total;
    elapsed += piece.ms;
    const frames = piece.frames;
    frames.forEach((frame, index) => {
      all.push({ transform: "translate(" + frame.x + "px, " + frame.y + "px) scale(" + frame.scale + ")", offset: offsetStart + (index / (frames.length - 1)) * (piece.ms / total) });
    });
  }
  // Keep the offsets strictly rising and end at 1.
  const keyframes = [];
  for (const frame of all) {
    if (keyframes.length > 0 && frame.offset <= keyframes[keyframes.length - 1].offset) {
      frame.offset = Math.min(1, keyframes[keyframes.length - 1].offset + 0.0001);
    }
    keyframes.push(frame);
  }
  keyframes[0].offset = 0;
  keyframes[keyframes.length - 1].offset = 1;
  const animation = court.ball.animate(keyframes, { duration: total, easing: "linear", fill: "both", delay: motionDelay });
  animation.startTime = document.timeline.currentTime;
  court.ballBusy = true;
  court.ballMs = Math.max(court.ballMs || 0, total + motionDelay);
  court.ballAnimations.push(animation);
  return animation;
}

// How long the motion of the event waits before it starts (a court that turns first, see drawCourt); set while one event is drawn.
let motionDelay = 0;
// Where the ball is seen when this event starts (it may still be on its way from the picture before): the ball's own motion starts there, so it never jumps.
let ballSeen;

// A token's own animation (a jump, a path): its slide to the new place (a CSS transition) is switched off while it plays, because a transition would win over the animation;
// the token stays at the place it already has in the style, so when the animation ends (or is cancelled by the next picture) it is where it should be.
function animateToken(court, id, keyframes, options) {
  const group = court.tokens.get(String(id)) || court.tokens.get(id);
  if (group === undefined) {
    return undefined;
  }
  group.style.transition = "none";
  const animation = group.animate(keyframes, { ...options, delay: (options.delay || 0) + motionDelay });
  animation.startTime = document.timeline.currentTime;
  const restore = () => {
    group.style.transition = "";
  };
  animation.onfinish = restore;
  animation.oncancel = restore;
  court.ballAnimations.push(animation);
  return animation;
}

// A player jumps: up the picture and back.
// Where a glide with this easing is after a share of its time (0 to 1): "linear", or CSS ease-in-out (cubic-bezier .42 0 .58 1), for the places where a moving figure will be.
export function easedShare(share, easing) {
  if (easing === "linear" || share <= 0 || share >= 1) {
    return Math.min(1, Math.max(0, share));
  }
  const bezier = (u, a, b) => 3 * (1 - u) * (1 - u) * u * a + 3 * (1 - u) * u * u * b + u * u * u;
  let low = 0;
  let high = 1;
  for (let step = 0; step < 24; step++) {
    const mid = (low + high) / 2;
    if (bezier(mid, 0.42, 0.58) < share) {
      low = mid;
    } else {
      high = mid;
    }
  }
  return bezier((low + high) / 2, 0, 1);
}

// How long the ball is in the air on a shot: a long shot takes the whole time, a shot at the rim a part of it (it must not look like the ball hangs at the rim).
function getShotMs(event) {
  const share = COURT_MOTION.shotShare[event.kind];
  return Math.round(COURT_MOTION.shotMs * (share === undefined ? 1 : share));
}

function jump(court, id, place, feet, delay = 0) {
  if (place === undefined) {
    return;
  }
  animateToken(court, id, [
    { transform: "translate(0px, 0px) scale(1)" },
    { transform: "translate(0px, " + -feet + "px) scale(1.22)", offset: 0.45 },
    { transform: "translate(0px, 0px) scale(1)" },
  ], { duration: COURT_MOTION.jumpMs, easing: "ease-in-out", composite: "add", delay });
}

// A player walks a path (the points in the picture, the first where he was, the last where he is now) in ms, after waiting a share of the time (delay, 0 to 1). The time goes by the
// length of each part.
function moveToken(court, id, points, ms, delay = 0) {
  if (points.length < 2) {
    return;
  }
  const lengths = [0];
  for (let index = 1; index < points.length; index++) {
    lengths.push(lengths[index - 1] + Math.hypot(points[index].x - points[index - 1].x, points[index].y - points[index - 1].y));
  }
  const total = lengths[lengths.length - 1] || 1;
  const frames = [];
  if (delay > 0) {
    frames.push({ transform: "translate(" + points[0].x + "px, " + points[0].y + "px)", offset: 0 });
  }
  points.forEach((point, index) => {
    frames.push({ transform: "translate(" + point.x + "px, " + point.y + "px)", offset: delay + (1 - delay) * (lengths[index] / total) });
  });
  frames[0].offset = 0;
  frames[frames.length - 1].offset = 1;
  for (let index = 1; index < frames.length; index++) {
    if (frames[index].offset <= frames[index - 1].offset) {
      frames[index].offset = Math.min(1, frames[index - 1].offset + 0.0001);
    }
  }
  // Nobody runs faster than a runner can, also on a drive or a cut (the fastest moment of an ease-in-out run is 1.5 times its average).
  const time = Math.max(ms, ((total * 1.5) / COURT_RUN_FEET_PER_SECOND) * 1000);
  animateToken(court, id, frames, { duration: time, easing: "ease-in-out", fill: "forwards" });
}

// The points of a curve through waypoints (a quadratic curve for three points; a polyline for more), sampled evenly in length, for the ball to follow a dribbler.
function sample(points, count) {
  const lengths = [0];
  for (let index = 1; index < points.length; index++) {
    lengths.push(lengths[index - 1] + Math.hypot(points[index].x - points[index - 1].x, points[index].y - points[index - 1].y));
  }
  const total = lengths[lengths.length - 1] || 1;
  const result = [];
  for (let step = 0; step <= count; step++) {
    const at = (step / count) * total;
    let part = 1;
    while (part < points.length - 1 && lengths[part] < at) {
      part++;
    }
    const share = (at - lengths[part - 1]) / ((lengths[part] - lengths[part - 1]) || 1);
    result.push({ x: points[part - 1].x + (points[part].x - points[part - 1].x) * share, y: points[part - 1].y + (points[part].y - points[part - 1].y) * share });
  }
  return result;
}

// A bend from one place to another: through a point beside the middle (share of the distance, to the side given), as eight points.
function curve(from, to, bulge, side) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  const control = { x: (from.x + to.x) / 2 + (-dy / length) * bulge * length * side, y: (from.y + to.y) / 2 + (dx / length) * bulge * length * side };
  const points = [];
  for (let step = 0; step <= 8; step++) {
    const t = step / 8;
    points.push({ x: (1 - t) * (1 - t) * from.x + 2 * (1 - t) * t * control.x + t * t * to.x, y: (1 - t) * (1 - t) * from.y + 2 * (1 - t) * t * control.y + t * t * to.y });
  }
  return points;
}

function unit(from, to) {
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  return { x: (to.x - from.x) / length, y: (to.y - from.y) / length };
}

// The ball goes with a dribbler along his path: it bounces (a little bigger and smaller) as it goes.
function dribble(court, points, ms) {
  if (court.ballBusy === true) {
    return;
  }
  const along = sample(points, 18).map((point, index, all) => ({
    x: point.x + COURT_BALL.offsetXFeet,
    y: point.y + COURT_BALL.offsetYFeet,
    scale: 1 + 0.3 * Math.abs(Math.sin((index / (all.length - 1)) * Math.PI * 4)),
  }));
  playBall(court, [{ frames: along, ms }]);
}

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

function svgElement(tag, attributes) {
  const element = document.createElementNS(SVG_NAMESPACE, tag);
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, value);
  }
  return element;
}

// A whistle above a referee's head: a little whistle and three lines of sound; it rises and fades.
function showWhistle(court, place) {
  const size = COURT_WHISTLE.size;
  const group = svgElement("g", { class: "court__whistle" });
  group.style.transform = "translate(" + (place.x + 2.3) + "px, " + (place.y - 4.6) + "px)";
  group.append(
    svgElement("circle", { cx: 0, cy: 0, r: size * 0.62, fill: "#f4efe6", stroke: "#1f1b3a", "stroke-width": 0.25 }),
    svgElement("rect", { x: size * 0.4, y: -size * 0.22, width: size * 0.8, height: size * 0.44, rx: size * 0.16, fill: "#f4efe6", stroke: "#1f1b3a", "stroke-width": 0.25 }),
    svgElement("circle", { cx: 0, cy: 0, r: size * 0.2, fill: "#1f1b3a" }),
    svgElement("path", { d: "M" + size * 1.5 + "," + -size * 0.5 + " l" + size * 0.45 + "," + -size * 0.3 + " M" + size * 1.6 + ",0 h" + size * 0.55 + " M" + size * 1.5 + "," + size * 0.5 + " l" + size * 0.45 + "," + size * 0.3, stroke: "#f4efe6", "stroke-width": 0.3, "stroke-linecap": "round", fill: "none" }),
  );
  court.svg.append(group);
  const animation = group.animate([
    { opacity: 1, transform: "translate(" + (place.x + 2.3) + "px, " + (place.y - 4.6) + "px)" },
    { opacity: 1, offset: 0.6, transform: "translate(" + (place.x + 2.3) + "px, " + (place.y - 4.6 - COURT_WHISTLE.riseFeet * 0.6) + "px)" },
    { opacity: 0, transform: "translate(" + (place.x + 2.3) + "px, " + (place.y - 4.6 - COURT_WHISTLE.riseFeet) + "px)" },
  ], { duration: COURT_WHISTLE.ms, easing: "ease-out" });
  const remove = () => group.remove();
  animation.onfinish = remove;
  animation.oncancel = remove;
  court.ballAnimations.push(animation);
}

// A player is hit: a quick shake side to side.
function shake(court, id, place) {
  if (place === undefined) {
    return;
  }
  const at = (dx) => "translate(" + dx + "px, 0px)";
  const d = COURT_WHISTLE.shakeFeet;
  animateToken(court, id, [{ transform: at(0) }, { transform: at(d) }, { transform: at(-d) }, { transform: at(d * 0.6) }, { transform: at(0) }], { duration: COURT_WHISTLE.shakeMs, composite: "add" });
}

// A defender lunges toward a point (a gamble for the ball or the lane) and back.
function lunge(court, id, place, target, feet) {
  if (place === undefined || target === undefined) {
    return;
  }
  const direction = unit(place, target);
  const out = { x: place.x + direction.x * feet, y: place.y + direction.y * feet };
  animateToken(court, id, [
    { transform: "translate(0px, 0px)" },
    { transform: "translate(" + (out.x - place.x) + "px, " + (out.y - place.y) + "px)", offset: 0.45 },
    { transform: "translate(0px, 0px)" },
  ], { duration: COURT_MOVE.lungeMs, easing: "ease-in-out", composite: "add" });
}

// How long what an event does takes to play (ms): the replay waits this long before it shows the next picture.
export function isMoveEvent(event) {
  return ["drive", "offBall", "pickAndRoll", "lowPost", "highPost", "gamble"].includes(event.type);
}

export function getMotionMs(event, next) {
  switch (event.type) {
    case "pass":
    case "inbound":
      return COURT_MOTION.passMs;
    case "shot":
      return event.blocked ? COURT_MOTION.blockMs + COURT_MOTION.missBounceMs : getShotMs(event) + (event.made ? COURT_MOTION.netMs : COURT_MOTION.missBounceMs + (next !== undefined && next.type === "rebound" ? Math.round(COURT_MOTION.jumpMs * 0.55) : 0));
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

// Cancels what is still playing from the picture before.
export function stopMotion(court) {
  for (const animation of court.ballAnimations) {
    animation.cancel();
  }
  court.ballAnimations = [];
  court.ballBusy = false;
  for (const [, group] of court.tokens) {
    group.style.transition = "";
    if (group._glide !== undefined) {
      group._glide.cancel();
      group._glide = undefined;
    }
  }
  if (court.ball._glide !== undefined) {
    court.ball._glide.cancel();
    court.ball._glide = undefined;
  }
}

// Every move to a new picture is an animation that starts where the figure is seen now (a CSS transition would be cancelled each time the figures are re-sorted for depth, and
// they would jump). The element already has its new transform in the style; from: the transform it was seen with (see seeTransforms).
// delay: the glide waits at where it starts (the court is turning, see drawCourt). Returns how long it takes in all (delay included).
export function glide(group, from, ms, easing = "ease-in-out", speedFactor = 1, delay = 0) {
  if (from === undefined) {
    return 0;
  }
  const to = getComputedStyle(group).transform;
  if (to === from) {
    return 0;
  }
  // Nobody runs faster than a runner can (Ola: it looked like teleporting): a long way takes longer than the usual time.
  const feet = Math.hypot(new DOMMatrix(to).e - new DOMMatrix(from).e, new DOMMatrix(to).f - new DOMMatrix(from).f);
  // (An ease-in-out run is fastest in the middle, 1.5 times its average, so the limit is for the fastest moment.)
  const peak = easing === "linear" ? 1 : 1.5;
  const time = Math.max(ms, ((feet * peak) / (COURT_RUN_FEET_PER_SECOND * speedFactor)) * 1000);
  group._glide = group.animate([{ transform: from }, { transform: to }], { duration: time, easing, delay, fill: "backwards" });
  // (Set to start at once: an animation that is still waiting to start shows the end for a frame when there is a second one on the same figure.)
  group._glide.startTime = document.timeline.currentTime;
  return delay + time;
}

// A referee's glide when the court turns: he stays where he is while it turns (faded with the benches), then is where he is after it (turned end for end) and runs on from there.
export function glideAfterTurn(group, seen, after, ms, easing, delay) {
  if (seen === undefined || after === undefined) {
    return 0;
  }
  const to = getComputedStyle(group).transform;
  const feet = Math.hypot(new DOMMatrix(to).e - new DOMMatrix(after).e, new DOMMatrix(to).f - new DOMMatrix(after).f);
  const peak = easing === "linear" ? 1 : 1.5;
  const time = Math.max(ms, ((feet * peak) / COURT_RUN_FEET_PER_SECOND) * 1000);
  const total = delay + time;
  const split = delay / total;
  group._glide = group.animate([
    { transform: seen, offset: 0, easing: "linear" },
    { transform: seen, offset: split, easing: "linear" },
    { transform: after, offset: split, easing },
    { transform: to, offset: 1 },
  ], { duration: total, fill: "both" });
  group._glide.startTime = document.timeline.currentTime;
  return total;
}

// The transforms the figures are seen with right now (a running animation included), by element.
export function seeTransforms(court) {
  const seen = new Map();
  for (const group of [...court.tokens.values(), court.ball]) {
    seen.set(group, getComputedStyle(group).transform);
  }
  return seen;
}

// The ball goes to a new holder without an event of its own (the rebounder passes it on after the court has turned, a new picture has another man with it): it is thrown to him,
// to where he will be when it gets there, and goes on with him from there. ctx: as for playEventMotion, with glideMs (how long the figures take to their places).
export function passToHolder(court, ctx, holderId) {
  const ball = ballSeen;
  const holder = ctx.places.get(String(holderId));
  if (ball === undefined || holder === undefined) {
    return;
  }
  const final = ctx.rest(holderId);
  const distance = Math.hypot(final.x - ball.x, final.y - ball.y);
  if (distance < COURT_MOTION.passMinFeet) {
    return;
  }
  const ms = Math.max(COURT_MOTION.passMs, (distance / COURT_MOTION.passFeetPerSecond) * 1000);
  const seen = ctx.visible !== undefined ? ctx.visible.get(String(holderId)) : undefined;
  const holderMs = ctx.glideOf === undefined ? ctx.glideMs : ctx.glideOf(holderId);
  const share = easedShare(Math.min(1, ms / Math.max(1, holderMs)), ctx.glideEasing);
  const from = seen === undefined ? final : { x: seen.x + (final.x - holder.x), y: seen.y + (final.y - holder.y) };
  const meet = { x: from.x + (final.x - from.x) * share, y: from.y + (final.y - from.y) * share };
  const pieces = [{ frames: passFlight(ball, meet), ms }];
  if (holderMs > ms + 30) {
    pieces.push({ frames: [{ ...meet, scale: 1 }, { ...final, scale: 1 }], ms: holderMs - ms });
  }
  playBall(court, pieces);
  court.ballRest = final;
}

// Plays what the event did. ctx: { places: Map(id -> { x, y }) the figures' places in the picture, rest(id): where the ball is when this player holds it, hoop: { x, y },
// rimElement: the rim to flash }. Returns where the ball ends if it ends away from the holder (a made shot, a miss), else undefined.
export function playEventMotion(court, event, ctx) {
  const rest = ctx.rest;
  motionDelay = ctx.delay || 0;
  ballSeen = ctx.ballSeen;
  if (event === undefined) {
    return undefined;
  }
  const previous = ctx.previous;
  // Where a player is seen now (he may still be on his way from the picture before) is where his move starts, so nobody jumps.
  const was = (id) => (previous === undefined || id === undefined || id === null ? undefined : (ctx.visible !== undefined && ctx.visible.get(String(id))) || previous.get(String(id)));
  const now = (id) => (id === undefined || id === null ? undefined : ctx.places.get(String(id)));
  const moved = (id) => was(id) !== undefined && now(id) !== undefined && Math.hypot(now(id).x - was(id).x, now(id).y - was(id).y) >= COURT_MOVE.minMoveFeet;
  // A defender follows: straight from where he was to where he is, after waiting a share of the time.
  const follow = (id, ms, delay) => {
    if (moved(id)) {
      moveToken(court, id, [was(id), now(id)], ms, delay);
    }
  };
  if (event.type === "tip") {
    // The two jumpers go up, the ball is tossed between them and tapped to the winner's side.
    jump(court, event.playerId, now(event.playerId), COURT_TIP.jumpFeet);
    jump(court, event.loserId, now(event.loserId), COURT_TIP.jumpFeet);
    const center = ctx.center;
    const winner = now(event.playerId);
    const side = winner !== undefined && winner.x < center.x ? -1 : 1;
    // Tapped to the player who has the ball first (the tip event's toId), else toward the winner's side.
    const tap = event.toId !== undefined && event.toId !== null && ctx.places.has(String(event.toId)) ? rest(event.toId) : { x: center.x + side * COURT_TIP.tapFeet, y: center.y + 1 };
    playBall(court, [
      { frames: flight(center, center, 0, COURT_TIP.scale), ms: COURT_TIP.ms - COURT_TIP.tapMs },
      { frames: flight(center, tap, 1.5, 1.3), ms: COURT_TIP.tapMs },
    ]);
    court.ballRest = tap;
    return undefined;
  }
  if (event.type === "drive" && moved(event.playerId)) {
    // The driver bends around his defender toward the basket, the ball bouncing with him; the defender trails him, the helper steps over a moment later, the rotator after.
    const from = was(event.playerId);
    const to = now(event.playerId);
    const guard = was(event.defenderId);
    const direction = unit(from, to);
    const side = guard === undefined ? 1 : ((guard.x - from.x) * -direction.y + (guard.y - from.y) * direction.x) > 0 ? -1 : 1;
    const path = curve(from, to, COURT_MOVE.driveBulge, side);
    moveToken(court, event.playerId, path, COURT_MOVE.driveMs);
    dribble(court, path.map((point) => ({ x: point.x, y: point.y })), COURT_MOVE.driveMs);
    follow(event.defenderId, COURT_MOVE.driveMs, COURT_MOVE.trailDelay);
    follow(event.helperId, COURT_MOVE.driveMs, COURT_MOVE.helpDelay);
    follow(event.rotatorId, COURT_MOVE.driveMs, COURT_MOVE.rotateDelay);
    return undefined;
  }
  if (event.type === "offBall" && event.kind === "cut" && moved(event.playerId)) {
    // A cut: a plant and a step to the side, then the dash; the defender follows.
    const from = was(event.playerId);
    const to = now(event.playerId);
    const direction = unit(from, to);
    let perpendicular = { x: -direction.y, y: direction.x };
    if (perpendicular.x * from.x > 0) {
      perpendicular = { x: -perpendicular.x, y: -perpendicular.y };
    }
    const fake = { x: from.x + perpendicular.x * COURT_MOVE.cutFakeFeet - direction.x * 0.8, y: from.y + perpendicular.y * COURT_MOVE.cutFakeFeet - direction.y * 0.8 };
    moveToken(court, event.playerId, [from, fake, ...curve(fake, to, 0.12, -1).slice(1)], COURT_MOVE.cutMs);
    follow(event.defenderId, COURT_MOVE.cutMs, COURT_MOVE.trailDelay * 2);
    return undefined;
  }
  if (event.type === "offBall" && event.kind === "screen" && moved(event.playerId)) {
    // A screen: the screener goes to the screen, the man who uses it brushes by him on the side of his way, and his defender is held up behind the screener.
    const from = was(event.playerId);
    const to = now(event.playerId);
    const screener = now(event.screenerId);
    if (screener !== undefined) {
      follow(event.screenerId, COURT_MOVE.screenMs * 0.6, 0);
      const direction = unit(screener, to);
      moveToken(court, event.playerId, [from, { x: screener.x + direction.x * COURT_MOVE.screenGapFeet, y: screener.y + direction.y * COURT_MOVE.screenGapFeet }, to], COURT_MOVE.screenMs, 0.1);
      const guardFrom = was(event.defenderId);
      const guardTo = now(event.defenderId);
      if (guardFrom !== undefined && guardTo !== undefined) {
        moveToken(court, event.defenderId, [guardFrom, { x: screener.x - direction.x * COURT_MOVE.screenGapFeet, y: screener.y - direction.y * COURT_MOVE.screenGapFeet }, guardTo], COURT_MOVE.screenMs, COURT_MOVE.screenedDelay);
      }
    } else {
      follow(event.playerId, COURT_MOVE.screenMs, 0);
    }
    return undefined;
  }
  if (event.type === "pickAndRoll" && (moved(event.playerId) || moved(event.screenerId) || moved(event.defenderId))) {
    // A pick and roll: the screener walks up to the handler's defender, the handler comes off him (with the ball, if he goes anywhere), the defender is held up, the screener rolls or pops.
    const handlerFrom = was(event.playerId);
    const handlerTo = now(event.playerId);
    const screenerFrom = was(event.screenerId);
    const screenerTo = now(event.screenerId);
    const guardFrom = was(event.defenderId);
    const guardTo = now(event.defenderId);
    if (handlerFrom !== undefined && screenerFrom !== undefined && screenerTo !== undefined && guardFrom !== undefined && guardTo !== undefined) {
      const toGuard = unit(handlerFrom, guardFrom);
      const spot = { x: handlerFrom.x + toGuard.x * COURT_MOVE.screenGapFeet * 1.2, y: handlerFrom.y + toGuard.y * COURT_MOVE.screenGapFeet * 1.2 };
      const away = unit(spot, screenerTo);
      moveToken(court, event.screenerId, [screenerFrom, spot, screenerTo], COURT_MOVE.pickMs, 0);
      if (moved(event.playerId)) {
        const handlerPath = [handlerFrom, { x: spot.x + away.x * COURT_MOVE.screenGapFeet, y: spot.y + away.y * COURT_MOVE.screenGapFeet }, handlerTo];
        moveToken(court, event.playerId, handlerPath, COURT_MOVE.pickMs, 0.12);
        dribble(court, handlerPath, COURT_MOVE.pickMs * 0.88);
      }
      moveToken(court, event.defenderId, [guardFrom, { x: spot.x - away.x * COURT_MOVE.screenGapFeet, y: spot.y - away.y * COURT_MOVE.screenGapFeet }, guardTo], COURT_MOVE.pickMs, COURT_MOVE.screenedDelay);
    } else {
      follow(event.playerId, COURT_MOVE.pickMs, 0);
    }
    return undefined;
  }
  if ((event.type === "lowPost" || event.type === "highPost") && event.doubledBy !== undefined) {
    // The double team comes a moment later.
    follow(event.doubledBy, COURT_MOVE.driveMs, COURT_MOVE.helpDelay);
    return undefined;
  }
  if (event.type === "gamble" && now(event.defenderId) !== undefined) {
    // A gamble for the ball: a lunge at the handler (for the ball) or into the lane (a pass).
    const handler = now(event.playerId);
    const target = event.kind === "lane" && now(event.manId) !== undefined && handler !== undefined ? { x: (handler.x + now(event.manId).x) / 2, y: (handler.y + now(event.manId).y) / 2 } : handler;
    lunge(court, event.defenderId, now(event.defenderId), target, Math.min(COURT_MOVE.lungeMaxFeet, event.outFeet === undefined ? COURT_MOVE.lungeMaxFeet : event.outFeet));
    return undefined;
  }
  if ((event.type === "pass" || event.type === "inbound") && ctx.places.has(String(event.playerId)) && ctx.places.has(String(event.toId))) {
    // From where the ball is seen to where the receiver will be when it gets there (he is still on his way to his place, see passToHolder), then on with him.
    const from = ballSeen !== undefined ? ballSeen : rest(event.playerId);
    const to = rest(event.toId);
    const distance = Math.hypot(to.x - from.x, to.y - from.y);
    const ms = Math.max(COURT_MOTION.passMs, (distance / COURT_MOTION.passFeetPerSecond) * 1000);
    const holder = ctx.places.get(String(event.toId));
    const seen = ctx.visible !== undefined ? ctx.visible.get(String(event.toId)) : undefined;
    const start = seen === undefined ? to : { x: seen.x + (to.x - holder.x), y: seen.y + (to.y - holder.y) };
    const receiverMs = ctx.glideOf === undefined ? ctx.glideMs : ctx.glideOf(event.toId);
    const share = easedShare(Math.min(1, ms / Math.max(1, receiverMs)), ctx.glideEasing);
    const meet = { x: start.x + (to.x - start.x) * share, y: start.y + (to.y - start.y) * share };
    const pieces = [{ frames: passFlight(from, meet), ms }];
    if (receiverMs > ms + 30) {
      pieces.push({ frames: [{ ...meet, scale: 1 }, { ...to, scale: 1 }], ms: receiverMs - ms });
    }
    playBall(court, pieces);
    court.ballRest = to;
    return undefined;
  }
  if (event.type === "shot" && ctx.places.has(String(event.playerId))) {
    const shotMs = getShotMs(event);
    const from = rest(event.playerId);
    const shooter = ctx.places.get(String(event.playerId));
    jump(court, event.playerId, shooter, COURT_MOTION.shooterJumpFeet[event.kind] === undefined ? COURT_MOTION.jumpFeet : COURT_MOTION.shooterJumpFeet[event.kind]);
    if (event.blocked && event.blockerId !== null && ctx.places.has(String(event.blockerId))) {
      const blocker = ctx.places.get(String(event.blockerId));
      jump(court, event.blockerId, blocker, COURT_MOTION.jumpFeet);
      const swat = { x: blocker.x + (blocker.x >= ctx.hoop.x ? 1 : -1) * COURT_MOTION.blockAwayFeet, y: blocker.y - (ctx.flip || 1) * 1 };
      playBall(court, [
        { frames: flight(from, { x: blocker.x, y: blocker.y - (ctx.flip || 1) * 1.5 }, COURT_MOTION.rimShotArcFeet, 1.2), ms: COURT_MOTION.blockMs },
        { frames: flight({ x: blocker.x, y: blocker.y - (ctx.flip || 1) * 1.5 }, swat, COURT_MOTION.rimShotArcFeet, 1.2), ms: COURT_MOTION.missBounceMs },
      ]);
      court.ballRest = swat;
      return swat;
    }
    const arc = event.kind === "rim" || event.kind === "post" ? COURT_MOTION.rimShotArcFeet : COURT_MOTION.shotArcFeet;
    // A miss that is rebounded next goes straight to the one who gets the rebound (Ola: the ball must not change its mind in the air).
    const next = ctx.nextEvent;
    const rebounder = next !== undefined && next.type === "rebound" && ctx.places.has(String(next.playerId)) ? rest(next.playerId) : undefined;
    const toRim = flight(from, ctx.hoop, arc, COURT_MOTION.shotScale);
    if (event.made) {
      const under = { x: ctx.hoop.x, y: ctx.hoop.y + COURT_MOTION.netDropFeet };
      playBall(court, [
        { frames: toRim, ms: shotMs },
        { frames: [{ ...ctx.hoop, scale: 1 }, { x: under.x, y: under.y, scale: 0.9 }], ms: COURT_MOTION.netMs },
      ]);
      if (ctx.rimElement !== undefined) {
        ctx.rimElement.animate([{ strokeWidth: "0.5", stroke: "#ffffff" }, { strokeWidth: "0.9", stroke: "#ffffff", offset: 0.5 }, { strokeWidth: "0.5" }], { duration: shotMs + COURT_MOTION.netMs });
      }
      court.ballRest = under;
      return under;
    }
    // A miss: off the rim and away, to a place made from the shooter and the possession (nothing random).
    const angle = hashNumber(String(event.playerId) + "|" + String(event.possession)) * Math.PI;
    const [near, far] = COURT_MOTION.missBounceFeet;
    const distance = near + (far - near) * hashNumber(String(event.possession) + "|" + String(event.playerId));
    const away = { x: ctx.hoop.x + Math.cos(angle + Math.PI / 2) * distance * (hashNumber(String(event.playerId)) < 0.5 ? 1 : -1), y: ctx.hoop.y - (ctx.flip || 1) * Math.sin(angle) * distance };
    if (rebounder === undefined) {
      playBall(court, [
        { frames: toRim, ms: shotMs },
        { frames: flight(ctx.hoop, away, COURT_MOTION.missBounceArcFeet, 1.25), ms: COURT_MOTION.missBounceMs },
      ]);
      court.ballRest = away;
      return away;
    }
    // The ball bounces to where the one who wins the rebound stands (Ola: he does not run to the basket); he and the man on him jump for it, the one who wins it highest and
    // at the right moment, and the ball comes down in his hands.
    const jumpFeet = COURT_MOTION.jumpFeet;
    const apex = { x: rebounder.x, y: rebounder.y - jumpFeet };
    const descentMs = Math.round(COURT_MOTION.jumpMs * 0.55);
    const jumpDelay = Math.max(0, shotMs + COURT_MOTION.missBounceMs - Math.round(COURT_MOTION.jumpMs * 0.45));
    jump(court, next.playerId, ctx.places.get(String(next.playerId)), jumpFeet, jumpDelay);
    const rival = ctx.opponentOf === undefined ? undefined : ctx.opponentOf(next.playerId);
    if (rival !== undefined && ctx.places.has(String(rival))) {
      jump(court, rival, ctx.places.get(String(rival)), jumpFeet * 0.85, Math.max(0, jumpDelay - Math.round(COURT_MOTION.jumpMs * 0.08)));
    }
    playBall(court, [
      { frames: toRim, ms: shotMs },
      { frames: flight(ctx.hoop, apex, COURT_MOTION.missBounceArcFeet, 1.25), ms: COURT_MOTION.missBounceMs },
      { frames: flight(apex, rebounder, 0.4, 1), ms: descentMs },
    ]);
    court.reboundDone = { id: String(next.playerId), possession: event.possession };
    court.ballRest = rebounder;
    return rebounder;
  }
  if ((event.type === "foul" || event.type === "inboundFoul") && ctx.places.has(String(event.playerId))) {
    const fouled = ctx.places.get(String(event.playerId));
    shake(court, event.playerId, fouled);
    let nearest;
    for (const referee of ctx.refereePlaces || []) {
      if (nearest === undefined || Math.hypot(referee.x - fouled.x, referee.y - fouled.y) < Math.hypot(nearest.x - fouled.x, nearest.y - fouled.y)) {
        nearest = referee;
      }
    }
    if (nearest !== undefined) {
      showWhistle(court, nearest);
    }
    return undefined;
  }
  if (event.type === "freeThrows" && ctx.places.has(String(event.playerId))) {
    // One shot after the other from the line: up to the rim, through it or off it, and the ball comes back to the shooter.
    const from = rest(event.playerId);
    const made = [];
    const order = Array.from({ length: event.attempts }, (_, index) => index).sort((a, b) => hashNumber(String(event.possession) + "|" + a) - hashNumber(String(event.possession) + "|" + b));
    order.forEach((index, rank) => {
      made[index] = rank < event.made;
    });
    const pieces = [];
    for (let attempt = 0; attempt < event.attempts; attempt++) {
      pieces.push({ frames: flight(from, ctx.hoop, COURT_FREE_THROW.arcFeet, COURT_MOTION.shotScale), ms: COURT_FREE_THROW.attemptMs });
      if (made[attempt]) {
        pieces.push({ frames: [{ ...ctx.hoop, scale: 1 }, { x: ctx.hoop.x, y: ctx.hoop.y + COURT_MOTION.netDropFeet, scale: 0.9 }], ms: COURT_MOTION.netMs });
      } else {
        pieces.push({ frames: flight(ctx.hoop, { x: ctx.hoop.x + (hashNumber(String(event.possession) + "m" + attempt) < 0.5 ? -4 : 4), y: ctx.hoop.y + (ctx.flip || 1) * 3 }, COURT_MOTION.missBounceArcFeet, 1.2), ms: COURT_MOTION.missBounceMs * 0.6 });
      }
      pieces.push({ frames: flight(pieces[pieces.length - 1].frames[pieces[pieces.length - 1].frames.length - 1], from, 1, 1.1), ms: COURT_FREE_THROW.returnMs });
    }
    playBall(court, pieces);
    jump(court, event.playerId, ctx.places.get(String(event.playerId)), COURT_MOTION.jumpFeet * 0.5);
    return undefined;
  }
  if (event.type === "rebound" && ctx.places.has(String(event.playerId))) {
    const to = rest(event.playerId);
    // The shot before it already took the ball to him and made him jump (see the miss above).
    if (court.reboundDone !== undefined && court.reboundDone.id === String(event.playerId) && court.reboundDone.possession === event.possession) {
      court.reboundDone = undefined;
      court.ballRest = to;
      return undefined;
    }
    const from = court.ballRest === undefined ? ctx.hoop : court.ballRest;
    jump(court, event.playerId, ctx.places.get(String(event.playerId)), COURT_MOTION.jumpFeet);
    playBall(court, [{ frames: flight(from, to, COURT_MOTION.reboundArcFeet, 1.2), ms: COURT_MOTION.reboundMs }]);
    court.ballRest = to;
    return undefined;
  }
  if (event.type === "turnover" && event.stealerId !== undefined && event.stealerId !== null && ctx.places.has(String(event.stealerId)) && ctx.places.has(String(event.playerId))) {
    const handler = ctx.places.get(String(event.playerId));
    const stealerPlace = ctx.places.get(String(event.stealerId));
    const stealerFrom = was(event.stealerId) || stealerPlace;
    const receiver = event.receiverId !== undefined && event.receiverId !== null ? ctx.places.get(String(event.receiverId)) : undefined;
    const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const intercept = receiver !== undefined && dist(stealerPlace, receiver) < dist(stealerPlace, handler);
    const offset = { x: rest(event.playerId).x - handler.x, y: rest(event.playerId).y - handler.y };
    if (intercept) {
      // An interception (Ola): the ball heads for where the pass goes and the defender moves into the middle of the line of the pass, setting off before the pass if it is a long
      // way for him (the pass waits for him a moment).
      const passFrom = was(event.playerId) || handler;
      const meet = { x: passFrom.x + (receiver.x - passFrom.x) * 0.55, y: passFrom.y + (receiver.y - passFrom.y) * 0.55 };
      const flightMs = Math.round(COURT_MOTION.passMs * 0.55);
      const moveMs = Math.max(COURT_MOTION.interceptMs, ((dist(stealerFrom, meet) * 1.5) / COURT_RUN_FEET_PER_SECOND) * 1000);
      const lead = Math.max(0, moveMs - flightMs);
      moveToken(court, event.stealerId, [stealerFrom, meet], moveMs, 0);
      const throwFrom = rest(event.playerId);
      const catchAt = { x: meet.x + offset.x, y: meet.y + offset.y };
      const pieces = [];
      if (lead > 0) {
        pieces.push({ frames: [{ ...throwFrom, scale: 1 }, { ...throwFrom, scale: 1 }], ms: lead });
      }
      pieces.push({ frames: passFlight(throwFrom, catchAt), ms: flightMs });
      playBall(court, pieces);
      jump(court, event.stealerId, meet, COURT_MOTION.jumpFeet * 0.6, Math.max(0, lead + flightMs - Math.round(COURT_MOTION.jumpMs * 0.45)));
      court.ballRest = catchAt;
      return undefined;
    }
    // A steal from the one with the ball (Ola): the defender gets on top of him, takes it, and ends either on the other side of him (when he is ahead, toward the basket he now
    // attacks, the near one) or, if he is not, back toward the basket with the ball.
    // (The basket the stealer's team attacks now is the near one: the way down the picture when the far basket is the one that was attacked, see ctx.flip.)
    const down = -(ctx.flip || 1);
    const toward = (stealerFrom.y - handler.y) * down >= -0.5 ? 1 : 0;
    const side = stealerFrom.x >= handler.x ? 1 : -1;
    const above = stealerFrom.y >= handler.y ? 1 : -1;
    const contact = { x: handler.x + side * COURT_MOTION.stealContactFeet * 0.5, y: handler.y + above * COURT_MOTION.stealContactFeet * 0.8 };
    const past = { x: handler.x - side * COURT_MOTION.stealContactFeet * 0.3, y: handler.y + down * COURT_MOTION.stealPastFeet };
    const path = toward ? [stealerFrom, contact, past] : [stealerFrom, contact];
    const closeMs = COURT_MOTION.stealCloseMs;
    moveToken(court, event.stealerId, path, closeMs + (toward ? COURT_MOTION.stealPastMs : 0), 0);
    const holdMs = Math.round(closeMs * 0.62);
    const takeMs = closeMs - holdMs;
    const takeFrom = rest(event.playerId);
    const takeAt = { x: contact.x + offset.x, y: contact.y + offset.y };
    const pieces = [
      { frames: [{ ...takeFrom, scale: 1 }, { ...takeFrom, scale: 1 }], ms: holdMs },
      { frames: flight(takeFrom, takeAt, 1, 1.15), ms: takeMs },
    ];
    if (toward) {
      pieces.push({ frames: [{ ...takeAt, scale: 1 }, { x: past.x + offset.x, y: past.y + offset.y, scale: 1 }], ms: COURT_MOTION.stealPastMs });
    }
    playBall(court, pieces);
    shake(court, event.playerId, handler);
    court.ballRest = toward ? { x: past.x + offset.x, y: past.y + offset.y } : takeAt;
    return undefined;
  }
  return undefined;
}
