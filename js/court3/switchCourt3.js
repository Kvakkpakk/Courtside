import { createCrewTrack3 } from "./referees3.js";
import { createCourt3 } from "./render3.js";
import { createHalfCourt3 } from "./halfCourt3.js";
import { getViewSpans, getHalfAngle } from "./viewSpans3.js";
import { HALF_FRAME } from "./halfCourt3.js";
import { COURT3_VIEW_MOVE_MS, COURT3_VIEW_TURN_DEGREES, COURT3_VIEW, COURT3_LENGTH_FEET, COURT3_HALF_WIDTH_FEET } from "../../data/match3/court3ViewConfig.js";

// The court of the game page: the full court (js/court3/render3.js) and the vertical half court (js/court3/halfCourt3.js) in one box, one of them shown at a time. The view of each
// moment comes from the engine's phases (js/court3/viewSpans3.js), or the player's setting forces one ("auto", "full" or "half", controls.courtView). It takes the same setup as createCourt3.
//   const court = createSwitchCourt3(box, setup);  court.setRecord(record); court.setMode("auto"); court.draw(sample, angle, recordMs);
// The move between the views is a turn of 90 degrees without a fade (COURT3_VIEW_MOVE_MS), a CSS transition on the two roots, so it runs on the browser's own clock, also while the play is paused.
// A forced half court shows the nearer end of the floor only: play at the far end of the floor (a tip-off, a break) is outside the picture.
const FULL_FRAME = { width: COURT3_LENGTH_FEET + 2 * COURT3_VIEW.marginX, height: 2 * COURT3_HALF_WIDTH_FEET + COURT3_VIEW.marginTop + COURT3_VIEW.marginBottom };

const MOVE_TRANSITION = "transform " + COURT3_VIEW_MOVE_MS + "ms ease";

export function createSwitchCourt3(container, setup) {
  const courts = { full: createCourt3(container, setup), half: createHalfCourt3(container, setup) };
  const state = { mode: "auto", spans: [], track: null, at: 0, shown: null, last: null, timer: null, halfAngle: 0 };
  // The two roots lie on top of each other in the box.
  if (getComputedStyle(container).position === "static") { container.style.position = "relative"; }
  for (const view of ["full", "half"]) {
    courts[view].root.style.cssText += ";position:absolute;left:0;top:0;transition:" + MOVE_TRANSITION;
  }

  function getView(recordMs) {
    if (state.mode !== "auto") { return state.mode; }
    if (state.spans.length === 0) { return "full"; }
    // The spans are in order and time mostly goes forward: start from the span used last.
    let index = Math.min(state.at, state.spans.length - 1);
    while (index > 0 && recordMs < state.spans[index].from) { index--; }
    while (index < state.spans.length - 1 && recordMs >= state.spans[index].to) { index++; }
    state.at = index;
    return state.spans[index].view;
  }

  // Puts a root in a state: shown (full size), or away (invisible, a little smaller or bigger), turned by `turn` degrees (the move between the views is a turn of 90 degrees, see show).
  function set(view, shown, scale, turn) {
    const root = courts[view].root;
    root.style.display = "";
    // No fade: both courts stay opaque during the turn, the arriving one over the leaving one, and the leaving one goes at its end.
    root.style.opacity = "1";
    root.style.zIndex = shown ? "2" : "1";
    root.style.transform = "rotate(" + (turn === undefined ? 0 : turn) + "deg) scale(" + scale + ")";
  }

  // A view is on when it is visible; the other is off (display none) once the move has ended.
  function show(view, instant) {
    const old = state.shown;
    if (old === view) { return; }
    state.shown = view;
    if (state.timer !== null) { clearTimeout(state.timer); state.timer = null; }
    const other = view === "full" ? "half" : "full";
    if (instant || old === null) {
      set(view, true, 1);
      courts[other].root.style.display = "none";
      courts[view].layout();
      container.dispatchEvent(new CustomEvent("courtview", { detail: { view } }));
      return;
    }
    // The move is a turn of 90 degrees: the full court turns until the end the attack is at is at the top, as the half court has it, while the half court turns in from the side
    // (to the half court), and the other way round. The two turn together (the full court's turn is always 90 degrees from the half court's), the new one lies over the old one, both opaque, and the
    // turned court is scaled to fit the box. The end is the half court's (getHalfAngle): 0 the right basket (the full court turns counterclockwise), 180 the left one.
    const sign = state.halfAngle === 0 ? -1 : 1;
    const fit = Math.min(1, container.clientHeight / Math.max(1, container.clientWidth));
    const turned = { full: sign * COURT3_VIEW_TURN_DEGREES, half: -sign * COURT3_VIEW_TURN_DEGREES };
    // The arriving court is put in its turned pose without a transition, then both turn with it (the transition is the arriving court's own to switch off: the leaving one keeps its).
    courts[view].root.style.transition = "none";
    courts[other].root.style.transition = MOVE_TRANSITION;
    set(view, false, fit, turned[view]);
    courts[view].layout();
    courts[view].root.getBoundingClientRect();
    courts[view].root.style.transition = MOVE_TRANSITION;
    set(view, true, 1, 0);
    set(other, false, fit, turned[other]);
    state.timer = setTimeout(function () { state.timer = null; courts[other].root.style.display = "none"; container.dispatchEvent(new CustomEvent("courtview", { detail: { view } })); }, COURT3_VIEW_MOVE_MS);
  }

  function draw(sample, angle, recordMs) {
    state.last = { sample, angle, recordMs };
    state.halfAngle = getHalfAngle(sample);
    const view = getView(recordMs === undefined ? 0 : recordMs);
    show(view, false);
    // The vertical view has no turning: it shows the end of the floor where the men are (getHalfAngle), not the end the camera turn says (the turn lags the possession).
    // The referees' places at this record time (referees3.js), given to both courts with the sample.
    const withCrew = state.track === null || recordMs === undefined ? sample : { ...sample, crew: state.track.at(recordMs) };
    const drawOne = function (which) { courts[which].draw(withCrew, which === "half" ? getHalfAngle(sample) : angle); };
    drawOne(view);
    if (state.timer !== null) { drawOne(view === "full" ? "half" : "full"); }
  }

  return {
    draw,
    setRecord(record) { state.spans = getViewSpans(record); state.track = createCrewTrack3(record); state.at = 0; },
    setSpace(on) { courts.half.setSpace(on); },
    setMode(mode) {
      state.mode = mode === "full" || mode === "half" ? mode : "auto";
      if (state.mode !== "auto") { show(state.mode, true); }
      if (state.last !== null) { draw(state.last.sample, state.last.angle, state.last.recordMs); }
    },
    getView(recordMs) { return getView(recordMs); },
    getShown() { return state.shown; },
    // Where the shown view's picture lies in the box: { left, width } in pixels. The picture is the view's own frame fitted into the box (meet,
    // centred); the half court's colored surround reaches past its frame to the sides (as far out as the floor3.js surround, the same on both sides), as far as the box shows it. Worked out from the
    // sizes, not read from the drawing: the full court's world turns by 180 degrees with the possessions and the drawn rectangle moves while it does.
    getPictureBox() {
      const width = container.clientWidth;
      const half = state.shown === "half";
      const frame = half ? HALF_FRAME : FULL_FRAME;
      const scale = Math.min(width / frame.width, container.clientHeight / frame.height);
      const picture = Math.min(width, (half ? 2 * (COURT3_HALF_WIDTH_FEET + COURT3_VIEW.marginTop) : frame.width) * scale);
      return { left: (width - picture) / 2, width: picture };
    },
    getCourts() { return courts; },
    layout() { if (state.shown !== null) { courts[state.shown].layout(); } },
    getFigureCount() { return state.shown === "full" ? courts.full.getFigureCount() : 0; },
    destroy() { courts.full.destroy(); courts.half.destroy(); },
  };
}
