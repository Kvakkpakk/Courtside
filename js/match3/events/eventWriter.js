import { toFixed, roundFeet } from "../movers/geometry.js";
import { getSecond, getPeriod } from "../core/clock.js";

// Rules (rule-inventory): POS-46.
// The one writer of events and frames (decided 25 Dec): every record leaves the engine through here, in the fixed court frame, rounded. The envelope is
// { id, type, second, period, possession, team, actor, frameId }; fields in DRAWING_KEYS are left out of the outcome hash, so a change that only adds
// drawing or reasoning data cannot move it.
export const DRAWING_KEYS = ["frameId", "fromFrameId", "setPlayFrameId", "moves", "ball", "decision", "because"];

export function createEventLog(clock) {
  return { clock, events: [], frames: [], possession: 0, team: "home", attackDir: 1 };
}

export function setPossession(log, possession, team, attackDir) {
  log.possession = possession;
  log.team = team;
  log.attackDir = attackDir;
}

// A frame is the ten positions and the ball at this moment, in the fixed court frame. Returns its id.
export function addFrame(log, snapshot) {
  log.frames.push({ id: log.frames.length, second: getSecond(log.clock), players: snapshot.players, ball: snapshot.ball });
  return log.frames.length - 1;
}

export function pushEvent(log, type, actor, fields) {
  const event = { id: log.events.length, type, second: getSecond(log.clock), period: getPeriod(log.clock), possession: log.possession, team: log.team, actor: actor === undefined ? null : actor, frameId: null, ...fields };
  log.events.push(event);
  return event;
}

// A position in the attacker's frame, written in the fixed frame and rounded.
export function writePoint(log, point) {
  const fixed = toFixed(log.attackDir, point);
  return { x: roundFeet(fixed.x), y: roundFeet(fixed.y) };
}

function hashText(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

// The outcome hash covers the events without frameId, fromFrameId, moves, ball and decision (decided in the redo plan: hash the outcome, not the extras).
export function hashOutcome(events) {
  return hashText(JSON.stringify(events.map(function (event) {
    const copy = { ...event };
    for (const key of DRAWING_KEYS) {
      delete copy[key];
    }
    return copy;
  })));
}

export function hashFrames(frames) {
  return hashText(JSON.stringify(frames));
}
