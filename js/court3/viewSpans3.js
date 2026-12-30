import { COURT3_FULL_EVENT_TYPES, COURT3_FULL_INBOUND_FEET, COURT3_VIEW_MIN_MS, COURT3_LENGTH_FEET, COURT3_HALF_VIEW } from "../../data/match3/court3ViewConfig.js";

// Which view (the vertical half court, js/court3/halfCourt3.js, or the horizontal full court, js/court3/render3.js) shows each moment of a game record. The engine's own phases decide
// (data/match3/court3ViewConfig.js says which). Returns spans in record ms: [{ from, to, view: "half" | "full" }], in order, with no gap, covering 0 to the record's duration.
export function getViewSpans(record) {
  const events = record.getEvents();
  const eventsOfFrame = new Map();
  for (const event of events) {
    if (typeof event.frameId !== "number") { continue; }
    if (!eventsOfFrame.has(event.frameId)) { eventsOfFrame.set(event.frameId, []); }
    eventsOfFrame.get(event.frameId).push(event);
  }
  const raw = [];
  let view = "full";
  const keys = record.keys;
  for (let i = 1; i < keys.length; i++) {
    const own = eventsOfFrame.get(keys[i].frame.id);
    if (own !== undefined && keys[i].swaps === undefined) { view = own.some(isFullEvent) ? "full" : "half"; }
    // Whatever the phase says, a stretch with anyone out of the half court's picture is a full-court stretch.
    const out = !isInOneHalf([keys[i - 1].frame, keys[i].frame]);
    if (keys[i].ms > keys[i - 1].ms) { raw.push({ from: keys[i - 1].ms, to: keys[i].ms, view: out ? "full" : view, forced: out }); }
  }
  return smooth(merge(raw)).map(function (span) { return { from: span.from, to: span.to, view: span.view }; });
}

// Are all ten men and the ball, in all the frames given (the two ends of a stretch: they run in a straight line between), in the picture of the same half court: no farther than
// COURT3_HALF_VIEW.shownFeet from the baseline of the end it shows? (30 Dec, Ola: the picture ends before the middle line; a stretch with anyone farther out is a full-court stretch.)
export function isInOneHalf(frames, shown = COURT3_HALF_VIEW.shownFeet) {
  const xs = [];
  for (const frame of frames) {
    for (const player of frame.players) { xs.push(player.x); }
    if (frame.ball !== null && frame.ball !== undefined && typeof frame.ball.x === "number") { xs.push(frame.ball.x); }
  }
  return xs.every(function (x) { return x >= COURT3_LENGTH_FEET - shown; }) || xs.every(function (x) { return x <= shown; });
}

function isFullEvent(event) {
  if (COURT3_FULL_EVENT_TYPES.includes(event.type)) { return true; }
  return event.type === "inbound" && getLongestRun(event.moves) >= COURT3_FULL_INBOUND_FEET;
}

function getLongestRun(moves) {
  let longest = 0;
  for (const move of moves || []) {
    const points = [move.from, ...(move.via || []), move.to];
    let feet = 0;
    for (let i = 1; i < points.length; i++) { feet += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y); }
    longest = Math.max(longest, feet);
  }
  return longest;
}

// Neighbours with the same view are one span.
function merge(parts) {
  const spans = [];
  for (const part of parts) {
    const last = spans[spans.length - 1];
    if (last !== undefined && last.view === part.view) { last.to = part.to; last.forced = last.forced || part.forced; } else { spans.push({ ...part }); }
  }
  return spans;
}

// A span shorter than the minimum takes (not one with a man out of the half court's picture: that one is always full) the view of the span before it (the first one, of the one after it).
function smooth(spans) {
  for (let i = 0; i < spans.length; i++) {
    if (spans[i].forced || spans[i].to - spans[i].from >= COURT3_VIEW_MIN_MS || spans.length === 1) { continue; }
    spans[i].view = i > 0 ? spans[i - 1].view : spans[i + 1].view;
  }
  return merge(spans);
}

// The end of the floor the half court shows, as the camera turn it is drawn with (0: the attack runs to the right, the basket at x 94; 180: to the left): the end where the men are (29 Dec,
// Ola: the players were gone again; the turn of the full-court camera lags the possession, so it cannot say which end). Decided by the middle of the ten and the ball.
export function getHalfAngle(sample) {
  const xs = sample.players.map(function (player) { return player.x; });
  if (sample.ball !== null && sample.ball !== undefined && typeof sample.ball.x === "number") { xs.push(sample.ball.x); }
  const mean = xs.reduce(function (sum, x) { return sum + x; }, 0) / Math.max(1, xs.length);
  return mean >= COURT3_LENGTH_FEET / 2 ? 0 : 180;
}
