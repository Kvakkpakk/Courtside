import { DEFAULT_COURT, COURT_FREE_THROW_RADIUS_FEET } from "../../data/match/courtStyleConfig.js";
import { KEY_WIDTH_FEET, KEY_LENGTH_FEET, THREE_POINT_RADIUS_FEET, THREE_POINT_CORNER_X_FEET, HOOP_Y_FEET } from "../../data/match/diagramConfig.js";
import { COURT3_VIEW, COURT3_LENGTH_FEET, COURT3_HALF_WIDTH_FEET, COURT3_LINE_FEET, COURT3_HOOP, COURT3_CENTER_RADIUS_FEET, COURT3_BENCH, COURT3_BENCH_X } from "../../data/match3/court3ViewConfig.js";

// The floor of the court3 view: the wood, the paint, the lines and the hoops, in feet. The long side runs left to right; x is the engine's x (0 to 94), y the engine's y (-25 to 25).
const NS = "http://www.w3.org/2000/svg";

export function make(name, attributes) {
  const element = document.createElementNS(NS, name);
  for (const key of Object.keys(attributes || {})) { element.setAttribute(key, String(attributes[key])); }
  return element;
}

// The arc of the three-point line at one end: straight along the corners, then the arc round the hoop. `end` is 1 for the left basket, -1 for the right (mirrored round the middle).
function getThreePointPath(rimX) {
  const corner = THREE_POINT_CORNER_X_FEET;
  const reach = Math.sqrt(THREE_POINT_RADIUS_FEET * THREE_POINT_RADIUS_FEET - corner * corner);
  return "M0," + -corner + " H" + (rimX + reach) + " A" + THREE_POINT_RADIUS_FEET + "," + THREE_POINT_RADIUS_FEET + " 0 0 1 " + (rimX + reach) + "," + corner + " H0";
}

function createEnd(style, flip) {
  const group = make("g", { transform: flip ? "translate(" + COURT3_LENGTH_FEET + ",0) scale(-1,1)" : "" });
  const line = { fill: "none", stroke: style.lines, "stroke-width": COURT3_LINE_FEET };
  group.append(
    make("rect", { x: 0, y: -KEY_WIDTH_FEET / 2, width: KEY_LENGTH_FEET, height: KEY_WIDTH_FEET, fill: style.key }),
    make("rect", { x: 0, y: -KEY_WIDTH_FEET / 2, width: KEY_LENGTH_FEET, height: KEY_WIDTH_FEET, ...line }),
    make("circle", { cx: KEY_LENGTH_FEET, cy: 0, r: COURT_FREE_THROW_RADIUS_FEET, ...line }),
    make("path", { d: getThreePointPath(HOOP_Y_FEET), ...line }),
  );
  return group;
}

export function createFloor3(style) {
  const colors = style === undefined ? DEFAULT_COURT : style;
  const group = make("g", { class: "court3__floor" });
  // The surround is as far out on both sides (30 Dec): the half court turns by 180 degrees from one end to the other, and a surround that is farther out on one side would move the picture's edge when it does
  // (the lines under the court are aligned to that edge).
  const left = -COURT3_VIEW.marginX;
  const top = -COURT3_HALF_WIDTH_FEET - COURT3_VIEW.marginTop;
  group.append(
    make("rect", { x: left, y: top, width: COURT3_LENGTH_FEET + 2 * COURT3_VIEW.marginX, height: 2 * (COURT3_HALF_WIDTH_FEET + COURT3_VIEW.marginTop), fill: colors.outside }),
    make("rect", { x: 0, y: -COURT3_HALF_WIDTH_FEET, width: COURT3_LENGTH_FEET, height: 2 * COURT3_HALF_WIDTH_FEET, fill: colors.floor }),
  );
  for (let x = colors.plankFeet; x < COURT3_LENGTH_FEET - 0.01; x += colors.plankFeet) {
    group.append(make("line", { x1: x, y1: -COURT3_HALF_WIDTH_FEET, x2: x, y2: COURT3_HALF_WIDTH_FEET, stroke: colors.plank, "stroke-width": 0.12 }));
  }
  const line = { fill: "none", stroke: colors.lines, "stroke-width": COURT3_LINE_FEET };
  group.append(
    createEnd(colors, false),
    createEnd(colors, true),
    make("rect", { x: 0, y: -COURT3_HALF_WIDTH_FEET, width: COURT3_LENGTH_FEET, height: 2 * COURT3_HALF_WIDTH_FEET, ...line }),
    make("line", { x1: COURT3_LENGTH_FEET / 2, y1: -COURT3_HALF_WIDTH_FEET, x2: COURT3_LENGTH_FEET / 2, y2: COURT3_HALF_WIDTH_FEET, ...line }),
    make("circle", { cx: COURT3_LENGTH_FEET / 2, cy: 0, r: COURT3_CENTER_RADIUS_FEET, ...line }),
  );
  return group;
}

// The hoops: a board and a rim at each end, drawn over the players.
// The two benches: a bench strip and a row of seats outside the bench sideline, each at the x of its team's substitutions' walks. They take the home team's court colours (30 Dec, Ola): the slats
// the wood, the supports and the edges the paint; the default court's colours when no style is given.
export function createBenches3(style) {
  const colors = style === undefined ? DEFAULT_COURT : style;
  const group = make("g", { class: "court3__benches" });
  const slat = COURT3_BENCH.depth / (COURT3_BENCH.slats * 1.35);
  const gap = (COURT3_BENCH.depth - slat * COURT3_BENCH.slats) / (COURT3_BENCH.slats - 1);
  for (const x of Object.values(COURT3_BENCH_X)) {
    const left = x - COURT3_BENCH.length / 2;
    const top = COURT3_BENCH.y - COURT3_BENCH.depth / 2;
    // From above (Ola's picture): two dark supports across the ends, the slats along the length on them.
    for (const end of [left + COURT3_BENCH.length * 0.06, left + COURT3_BENCH.length * 0.94 - 0.7]) {
      group.append(make("rect", { x: end, y: top - 0.1, width: 0.7, height: COURT3_BENCH.depth + 0.2, fill: colors.key }));
    }
    for (let i = 0; i < COURT3_BENCH.slats; i++) {
      group.append(make("rect", { x: left, y: top + i * (slat + gap), width: COURT3_BENCH.length, height: slat, fill: colors.floor, stroke: colors.key, "stroke-width": 0.05 }));
    }
  }
  return group;
}

export function createHoops3() {
  const group = make("g", { class: "court3__hoops" });
  for (const [boardX, rimX] of [[COURT3_HOOP.boardX, COURT3_HOOP.rimX], [COURT3_LENGTH_FEET - COURT3_HOOP.boardX, COURT3_LENGTH_FEET - COURT3_HOOP.rimX]]) {
    group.append(
      make("line", { x1: boardX, y1: -COURT3_HOOP.boardHalfFeet, x2: boardX, y2: COURT3_HOOP.boardHalfFeet, stroke: COURT3_HOOP.boardColor, "stroke-width": 0.35, "stroke-linecap": "round" }),
      make("circle", { cx: rimX, cy: 0, r: COURT3_HOOP.rimRadius, fill: "none", stroke: COURT3_HOOP.color, "stroke-width": 0.18 }),
    );
  }
  return group;
}
