import { COURT_MOTION, COURT_WHISTLE, COURT_FREE_THROW, COURT_MOVE, COURT_TIP, COURT_BALL } from "../../data/match/courtViewConfig.js";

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
  const animation = court.ball.animate(keyframes, { duration: total, easing: "linear", fill: "forwards" });
  court.ballBusy = true;
  court.ballAnimations.push(animation);
  return animation;
}

// A token's own animation (a jump, a path): its slide to the new place (a CSS transition) is switched off while it plays, because a transition would win over the animation;
// the token stays at the place it already has in the style, so when the animation ends (or is cancelled by the next picture) it is where it should be.
function animateToken(court, id, keyframes, options) {
  const group = court.tokens.get(String(id)) || court.tokens.get(id);
  if (group === undefined) {
    return undefined;
  }
  group.style.transition = "none";
  const animation = group.animate(keyframes, options);
  const restore = () => {
    group.style.transition = "";
  };
  animation.onfinish = restore;
  animation.oncancel = restore;
  court.ballAnimations.push(animation);
  return animation;
}

// A player jumps: up the picture and back.
function jump(court, id, place, feet) {
  if (place === undefined) {
    return;
  }
  animateToken(court, id, [
    { transform: "translate(" + place.x + "px, " + place.y + "px)" },
    { transform: "translate(" + place.x + "px, " + (place.y - feet) + "px)", offset: 0.45 },
    { transform: "translate(" + place.x + "px, " + place.y + "px)" },
  ], { duration: COURT_MOTION.jumpMs, easing: "ease-out" });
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
  animateToken(court, id, frames, { duration: ms, easing: "ease-in-out" });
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
  const at = (dx) => "translate(" + (place.x + dx) + "px, " + place.y + "px)";
  const d = COURT_WHISTLE.shakeFeet;
  animateToken(court, id, [{ transform: at(0) }, { transform: at(d) }, { transform: at(-d) }, { transform: at(d * 0.6) }, { transform: at(0) }], { duration: COURT_WHISTLE.shakeMs });
}

// A defender lunges toward a point (a gamble for the ball or the lane) and back.
function lunge(court, id, place, target, feet) {
  if (place === undefined || target === undefined) {
    return;
  }
  const direction = unit(place, target);
  const out = { x: place.x + direction.x * feet, y: place.y + direction.y * feet };
  animateToken(court, id, [
    { transform: "translate(" + place.x + "px, " + place.y + "px)" },
    { transform: "translate(" + out.x + "px, " + out.y + "px)", offset: 0.45 },
    { transform: "translate(" + place.x + "px, " + place.y + "px)" },
  ], { duration: COURT_MOVE.lungeMs, easing: "ease-in-out" });
}

// How long what an event does takes to play (ms): the replay waits this long before it shows the next picture.
export function isMoveEvent(event) {
  return ["drive", "offBall", "pickAndRoll", "lowPost", "highPost", "gamble"].includes(event.type);
}

export function getMotionMs(event) {
  switch (event.type) {
    case "pass":
    case "inbound":
      return COURT_MOTION.passMs;
    case "shot":
      return event.blocked ? COURT_MOTION.blockMs + COURT_MOTION.missBounceMs : COURT_MOTION.shotMs + (event.made ? COURT_MOTION.netMs : COURT_MOTION.missBounceMs);
    case "foul":
    case "inboundFoul":
      return COURT_WHISTLE.ms;
    case "freeThrows":
      return event.attempts * (COURT_FREE_THROW.attemptMs + COURT_MOTION.netMs + COURT_FREE_THROW.returnMs);
    case "rebound":
      return COURT_MOTION.reboundMs;
    case "turnover":
      return event.stealerId !== undefined && event.stealerId !== null ? COURT_MOTION.stealMs : 0;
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
  }
}

// Plays what the event did. ctx: { places: Map(id -> { x, y }) the figures' places in the picture, rest(id): where the ball is when this player holds it, hoop: { x, y },
// rimElement: the rim to flash }. Returns where the ball ends if it ends away from the holder (a made shot, a miss), else undefined.
export function playEventMotion(court, event, ctx) {
  const rest = ctx.rest;
  if (event === undefined) {
    return undefined;
  }
  const previous = ctx.previous;
  const was = (id) => (previous === undefined || id === undefined || id === null ? undefined : previous.get(String(id)));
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
    const from = rest(event.playerId);
    const to = rest(event.toId);
    playBall(court, [{ frames: flight(from, to, COURT_MOTION.passArcFeet, COURT_MOTION.passScale), ms: COURT_MOTION.passMs }]);
    court.ballRest = to;
    return undefined;
  }
  if (event.type === "shot" && ctx.places.has(String(event.playerId))) {
    const from = rest(event.playerId);
    const shooter = ctx.places.get(String(event.playerId));
    jump(court, event.playerId, shooter, COURT_MOTION.shooterJumpFeet[event.kind] === undefined ? COURT_MOTION.jumpFeet : COURT_MOTION.shooterJumpFeet[event.kind]);
    if (event.blocked && event.blockerId !== null && ctx.places.has(String(event.blockerId))) {
      const blocker = ctx.places.get(String(event.blockerId));
      jump(court, event.blockerId, blocker, COURT_MOTION.jumpFeet);
      const swat = { x: blocker.x + (blocker.x >= ctx.hoop.x ? 1 : -1) * COURT_MOTION.blockAwayFeet, y: blocker.y - 1 };
      playBall(court, [
        { frames: flight(from, { x: blocker.x, y: blocker.y - 1.5 }, COURT_MOTION.rimShotArcFeet, 1.2), ms: COURT_MOTION.blockMs },
        { frames: flight({ x: blocker.x, y: blocker.y - 1.5 }, swat, COURT_MOTION.rimShotArcFeet, 1.2), ms: COURT_MOTION.missBounceMs },
      ]);
      court.ballRest = swat;
      return swat;
    }
    const arc = event.kind === "rim" || event.kind === "post" ? COURT_MOTION.rimShotArcFeet : COURT_MOTION.shotArcFeet;
    const toRim = flight(from, ctx.hoop, arc, COURT_MOTION.shotScale);
    if (event.made) {
      const under = { x: ctx.hoop.x, y: ctx.hoop.y + COURT_MOTION.netDropFeet };
      playBall(court, [
        { frames: toRim, ms: COURT_MOTION.shotMs },
        { frames: [{ ...ctx.hoop, scale: 1 }, { x: under.x, y: under.y, scale: 0.9 }], ms: COURT_MOTION.netMs },
      ]);
      if (ctx.rimElement !== undefined) {
        ctx.rimElement.animate([{ strokeWidth: "0.5", stroke: "#ffffff" }, { strokeWidth: "0.9", stroke: "#ffffff", offset: 0.5 }, { strokeWidth: "0.5" }], { duration: COURT_MOTION.shotMs + COURT_MOTION.netMs });
      }
      court.ballRest = under;
      return under;
    }
    // A miss: off the rim and away, to a place made from the shooter and the possession (nothing random).
    const angle = hashNumber(String(event.playerId) + "|" + String(event.possession)) * Math.PI;
    const [near, far] = COURT_MOTION.missBounceFeet;
    const distance = near + (far - near) * hashNumber(String(event.possession) + "|" + String(event.playerId));
    const away = { x: ctx.hoop.x + Math.cos(angle + Math.PI / 2) * distance * (hashNumber(String(event.playerId)) < 0.5 ? 1 : -1), y: ctx.hoop.y - Math.sin(angle) * distance };
    playBall(court, [
      { frames: toRim, ms: COURT_MOTION.shotMs },
      { frames: flight(ctx.hoop, away, COURT_MOTION.missBounceArcFeet, 1.25), ms: COURT_MOTION.missBounceMs },
    ]);
    court.ballRest = away;
    return away;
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
        pieces.push({ frames: flight(ctx.hoop, { x: ctx.hoop.x + (hashNumber(String(event.possession) + "m" + attempt) < 0.5 ? -4 : 4), y: ctx.hoop.y + 3 }, COURT_MOTION.missBounceArcFeet, 1.2), ms: COURT_MOTION.missBounceMs * 0.6 });
      }
      pieces.push({ frames: flight(pieces[pieces.length - 1].frames[pieces[pieces.length - 1].frames.length - 1], from, 1, 1.1), ms: COURT_FREE_THROW.returnMs });
    }
    playBall(court, pieces);
    jump(court, event.playerId, ctx.places.get(String(event.playerId)), COURT_MOTION.jumpFeet * 0.5);
    return undefined;
  }
  if (event.type === "rebound" && ctx.places.has(String(event.playerId))) {
    const to = rest(event.playerId);
    const from = court.ballRest === undefined ? ctx.hoop : court.ballRest;
    jump(court, event.playerId, ctx.places.get(String(event.playerId)), COURT_MOTION.jumpFeet);
    playBall(court, [{ frames: flight(from, to, COURT_MOTION.reboundArcFeet, 1.2), ms: COURT_MOTION.reboundMs }]);
    court.ballRest = to;
    return undefined;
  }
  if (event.type === "turnover" && event.stealerId !== undefined && event.stealerId !== null && ctx.places.has(String(event.stealerId)) && ctx.places.has(String(event.playerId))) {
    const from = rest(event.playerId);
    const to = rest(event.stealerId);
    jump(court, event.stealerId, ctx.places.get(String(event.stealerId)), COURT_MOTION.jumpFeet * 0.6);
    playBall(court, [{ frames: flight(from, to, 1, 1.1), ms: COURT_MOTION.stealMs }]);
    court.ballRest = to;
    return undefined;
  }
  return undefined;
}
