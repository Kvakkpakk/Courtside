import { make } from "./floor3.js";
import { COURT3_HOOP, COURT3_RAISED_HOOP as H } from "../../data/match3/court3ViewConfig.js";

// The raised hoop of the upright half court (js/court3/halfCourt3.js; the far basket design of 24 Dec, carried from the v2 court). Drawn in the half court's own feet: x across the court (0 in
// the middle), y from the attacked baseline, down into the court. Two groups: `floor` (the base and the pole, under the figures) and `high` (the board, the arm, the net and the
// rim, over the figures, who stand in front of them).

function makeNet(rimY) {
  const group = make("g", { class: "court3__net" });
  const top = H.netWidth / 2;
  const bottom = H.netWidth * 0.28;
  group.append(make("path", { d: "M" + -top + "," + rimY + " L" + -bottom + "," + (rimY + H.netDepth) + " L" + bottom + "," + (rimY + H.netDepth) + " L" + top + "," + rimY, fill: "rgba(255,255,255,0.18)", stroke: COURT3_HOOP.boardColor, "stroke-width": 0.12, opacity: 0.8 }));
  for (let index = 1; index < 5; index++) {
    const share = index / 5;
    group.append(make("line", { x1: -top + 2 * top * share, y1: rimY, x2: -bottom + 2 * bottom * share, y2: rimY + H.netDepth, stroke: COURT3_HOOP.boardColor, "stroke-width": 0.12, opacity: 0.8 }));
  }
  for (const share of [0.35, 0.7]) {
    const half = top + (bottom - top) * share;
    group.append(make("line", { x1: -half, y1: rimY + H.netDepth * share, x2: half, y2: rimY + H.netDepth * share, stroke: COURT3_HOOP.boardColor, "stroke-width": 0.12, opacity: 0.8 }));
  }
  return group;
}

export function createRaisedHoop3() {
  const floor = make("g", { class: "court3__hoop-floor" });
  const high = make("g", { class: "court3__hoop-high" });
  const boardCenter = H.boardY - H.lift;
  const rimHeight = COURT3_HOOP.rimX - H.lift;
  const baseBehind = -H.baseBehind;
  floor.append(
    make("rect", { x: -1.6, y: baseBehind - 0.8, width: 3.2, height: 1.6, rx: 0.4, fill: "#2b2f3a", stroke: "#12141a", "stroke-width": 0.2 }),
    make("line", { x1: 0, y1: baseBehind, x2: 0, y2: boardCenter - H.boardHalfHeight, stroke: "#3a3f4c", "stroke-width": 0.7 }),
  );
  high.append(
    make("rect", { x: -H.boardHalfWidth, y: boardCenter - H.boardHalfHeight, width: 2 * H.boardHalfWidth, height: 2 * H.boardHalfHeight, rx: 0.3, fill: "rgba(220,235,245,0.5)", stroke: COURT3_HOOP.boardColor, "stroke-width": 0.35 }),
    make("rect", { x: -1.1, y: boardCenter + H.boardHalfHeight * 0.05, width: 2.2, height: H.boardHalfHeight * 0.8, fill: "none", stroke: COURT3_HOOP.color, "stroke-width": 0.22 }),
    make("line", { x1: 0, y1: boardCenter + H.boardHalfHeight * 0.85, x2: 0, y2: rimHeight, stroke: COURT3_HOOP.color, "stroke-width": 0.35 }),
    makeNet(rimHeight),
    make("ellipse", { cx: 0, cy: rimHeight, rx: H.rimRx, ry: H.rimRy, fill: "none", stroke: COURT3_HOOP.color, "stroke-width": 0.42 }),
  );
  return { floor, high };
}
