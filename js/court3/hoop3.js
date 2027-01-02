import { make } from "./floor3.js";
import { COURT3_HOOP, COURT3_RAISED_HOOP as H, COURT3_HOOP_SHAKE as SHAKE } from "../../data/match3/court3ViewConfig.js";

// The raised hoop of the upright half court (js/court3/halfCourt3.js). Drawn in the half court's own feet: x across the court (0 in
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
  // No pole and no base, only the board, the ring and the net (`floor` stays, empty, so the callers do not change).

  // The ring is two arcs: the back half is with the board (under the ball), the front half and the net are over the ball, so a ball dropping through the ring is in front of the back of it and
  // behind the front. `front` is drawn above the ball's layer by the half court.
  const front = make("g", { class: "court3__hoop-front" });
  const ringStyle = { fill: "none", stroke: COURT3_HOOP.color, "stroke-width": H.ringStroke };
  const left = -H.rimRx + "," + rimHeight;
  const right = H.rimRx + "," + rimHeight;
  const backRing = make("path", { d: "M" + left + " A" + H.rimRx + "," + H.rimRy + " 0 0 1 " + right, ...ringStyle });
  const frontRing = make("path", { d: "M" + left + " A" + H.rimRx + "," + H.rimRy + " 0 0 0 " + right, ...ringStyle });
  high.append(
    make("rect", { x: -H.boardHalfWidth, y: boardCenter - H.boardHalfHeight, width: 2 * H.boardHalfWidth, height: 2 * H.boardHalfHeight, rx: 0.3, fill: "rgba(220,235,245,0.5)", stroke: COURT3_HOOP.boardColor, "stroke-width": 0.35 }),
    // The shooter's square on the glass (white, thin, its bottom edge level with the rim) and the rim's arm, a short orange block from the glass to the back of the ring.
    make("rect", { x: -H.rimRx * 1.45, y: rimHeight - H.rimRy - 3, width: H.rimRx * 2.9, height: 3, fill: "none", stroke: "rgba(255,255,255,0.9)", "stroke-width": 0.22 }),
    make("rect", { x: -0.8, y: rimHeight - H.rimRy - 0.45, width: 1.6, height: 0.6, fill: COURT3_HOOP.color }),
    backRing,
  );
  const net = makeNet(rimHeight);
  front.append(net, frontRing);
  // The net swings and stretches after a ball goes through (`shake.net`, signed) and the ring dips and comes back after a hit (`shake.ring`, signed), both from the record's sample.
  // The net hangs from the ring, so it follows the ring's dip.
  function setShake(shake) {
    const dip = shake.ring * SHAKE.ringDipFeet;
    backRing.setAttribute("transform", "translate(0," + dip.toFixed(3) + ")");
    frontRing.setAttribute("transform", "translate(0," + dip.toFixed(3) + ")");
    const swing = Math.atan((shake.net * SHAKE.netSwingFeet) / H.netDepth) * 180 / Math.PI;
    const stretch = 1 + Math.abs(shake.net) * SHAKE.netStretch;
    net.setAttribute("transform", "translate(0," + (rimHeight + dip).toFixed(3) + ") skewX(" + swing.toFixed(2) + ") scale(1," + stretch.toFixed(3) + ") translate(0," + (-rimHeight).toFixed(3) + ")");
  }
  return { floor, high, front, setShake };
}
