import { figurePlace, ballPlace } from "./courtTimeline.js";
import { walkPlace } from "./courtPaths.js";

// The court at a time t: where everyone is, the ball, the effects on top (a jump, a shake, a lunge), and the scene it belongs to. Nothing is kept between calls, so seeking is just a
// different t.
export function sceneAt(tl, time) {
  const scenes = tl.scenes;
  let low = 0;
  let high = scenes.length - 1;
  let found = 0;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (scenes[mid].t0 <= time) {
      found = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return scenes[found];
}

function effectAt(item, time) {
  if (time < item.t0 || time > item.t1) {
    return undefined;
  }
  const u = (time - item.t0) / (item.t1 - item.t0 || 1);
  if (item.type === "jump") {
    return { lift: 4 * u * (1 - u) * item.feet };
  }
  if (item.type === "shake") {
    return { dx: Math.sin(u * Math.PI * 6) * item.dx * (1 - u) };
  }
  if (item.type === "lunge") {
    const bump = Math.sin(u * Math.PI);
    return { dx: item.dx * bump, dy: item.dy * bump };
  }
  return undefined;
}

export function figureAt(tl, id, time) {
  const place = figurePlace(tl, id, time);
  if (place === undefined) {
    return undefined;
  }
  const figure = tl.figures.get(String(id));
  let x = place.x;
  let y = place.y;
  let lift = 0;
  for (const item of figure.effects) {
    const value = effectAt(item, time);
    if (value !== undefined) {
      x += value.dx || 0;
      y += value.dy || 0;
      lift += value.lift || 0;
    }
  }
  return { x, y, lift, base: place };
}

export function sampleCourt(tl, time) {
  const scene = sceneAt(tl, time);
  const figures = new Map();
  for (const id of tl.figures.keys()) {
    const at = figureAt(tl, id, time);
    if (at !== undefined) {
      figures.set(id, at);
    }
  }
  const ball = ballPlace(tl, time);
  return { scene, figures, ball, time };
}

export { walkPlace };
