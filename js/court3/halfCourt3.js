import { getFeetBelowFeet } from "./benchSeats3.js";
import { createFloor3, createBenches3, make } from "./floor3.js";
import { createCourtPeople3, applyCrew, getPersonSpot } from "./people3.js";
import { createRaisedHoop3 } from "./hoop3.js";
import { createFigure3 } from "./player3.js";
import { createBall3 } from "./render3.js";
import { spreadFigures } from "./spacing.js";
import { COURT3_LENGTH_FEET, COURT3_HALF_WIDTH_FEET, COURT3_HALF_VIEW, COURT3_BALL, COURT3_COACH_FRONT_FEET } from "../../data/match3/court3ViewConfig.js";
import { SIDE_KITS } from "../../data/player/avatarConfig.js";

// The vertical half court of the court3 view (29 Dec; docs/planned/questions.md "vertical half court"): the half of the floor the attack is at, upright, the attacked basket at the top.
// The same world as the full court (js/court3/render3.js): the engine's feet, the home attack to the right at camera angle 0. The world is turned by `angle` first (the same turn as the
// full court, so the attack runs to the right in it), then a quarter turn makes "to the right" "up": across the court is x on the screen, the distance from the attacked baseline is y.
// The hoop is the raised one (js/court3/hoop3.js), not the flat one of the full court. Figures and the ball are drawn as in the full court (figures upright, in front by their place down the screen), and so are the benches, the coaches and the referees (the ones outside the picture are cut off).
//
//   const half = createHalfCourt3(container, { players: { home, away }, kits, style, details, coaches: { home, away }, referees });
//   half.draw(sample, angle);   half.destroy();

const HALF_LENGTH = COURT3_LENGTH_FEET / 2;
const VIEW = {
  left: -COURT3_HALF_WIDTH_FEET - COURT3_HALF_VIEW.marginSide,
  top: -COURT3_HALF_VIEW.marginTop,
  width: 2 * COURT3_HALF_WIDTH_FEET + 2 * COURT3_HALF_VIEW.marginSide,
  height: COURT3_HALF_VIEW.shownFeet + COURT3_HALF_VIEW.marginTop + COURT3_HALF_VIEW.marginBottom,
};
const CENTER = { x: COURT3_LENGTH_FEET / 2, y: 0 };
const LAYER_STYLE = "position:absolute;left:0;top:0;width:100%;height:100%;display:block;pointer-events:none";
// The world (attack to the right) into the upright half: x' = y, y' = length - x.
const QUARTER_TURN = "matrix(0 -1 1 0 0 " + COURT3_LENGTH_FEET + ")";

export const HALF_ASPECT = VIEW.width / VIEW.height;
export const HALF_FRAME = { width: VIEW.width, height: VIEW.height };

export function createHalfCourt3(container, setup) {
  const kits = setup.kits === undefined ? SIDE_KITS : setup.kits;
  const root = document.createElement("div");
  root.className = "court3 court3--half";
  root.style.cssText = "position:relative;width:100%;height:100%;overflow:hidden";
  const viewBox = [VIEW.left, VIEW.top, VIEW.width, VIEW.height].join(" ");
  const floorSvg = make("svg", { viewBox, preserveAspectRatio: "xMidYMid meet", style: LAYER_STYLE });
  const world = make("g", { class: "court3__world" });
  world.append(createFloor3(setup.style), createBenches3(setup.style));
  const upright = make("g", { transform: QUARTER_TURN });
  upright.append(world);
  floorSvg.append(upright);
  // The raised hoop (the far basket design): its base and pole are on the floor, under the figures; the board, net and rim over them.
  const hoop = createRaisedHoop3();
  floorSvg.append(hoop.floor);
  const figureLayer = document.createElement("div");
  figureLayer.style.cssText = LAYER_STYLE;
  const hoopSvg = make("svg", { viewBox, preserveAspectRatio: "xMidYMid meet", style: LAYER_STYLE });
  hoopSvg.append(hoop.high);
  const ball = createBall3();
  figureLayer.append(ball);
  root.append(floorSvg, figureLayer, hoopSvg);
  container.append(root);

  const frame = { scale: 1, x: 0, y: 0 };
  let last;
  function layout() {
    const width = root.clientWidth || 1;
    const height = root.clientHeight || 1;
    frame.scale = Math.min(width / VIEW.width, height / VIEW.height);
    frame.x = (width - VIEW.width * frame.scale) / 2 - VIEW.left * frame.scale;
    frame.y = (height - VIEW.height * frame.scale) / 2 - VIEW.top * frame.scale;
    for (const figure of figures.values()) { figure.setScale(frame.scale); }
    for (const entry of people) { entry.person.setScale(frame.scale); }
    ball.setAttribute("width", (2 * COURT3_BALL.radius * frame.scale).toFixed(1));
    ball.setAttribute("height", (2 * COURT3_BALL.radius * frame.scale).toFixed(1));
    if (last !== undefined) { draw(last.sample, last.angle); }
  }

  const sideOf = new Map();
  const playerOf = new Map();
  for (const side of ["home", "away"]) {
    for (const player of setup.players[side]) { sideOf.set(player.id, side); playerOf.set(player.id, player); }
  }
  const figures = new Map();
  function getFigure(id) {
    let figure = figures.get(id);
    if (figure === undefined) {
      figure = createFigure3(playerOf.get(id), kits[sideOf.get(id)], setup.details === undefined ? undefined : setup.details(id));
      figure.setScale(frame.scale);
      figures.set(id, figure);
    }
    return figure;
  }

  // A place of the world on the screen at camera angle `angle`: turned round the middle of the court, then upright; `courtY` is the place down the picture (the one for the order in front).
  function toScreen(x, y, angle) {
    const radians = (angle * Math.PI) / 180;
    const dx = x - CENTER.x;
    const dy = y - CENTER.y;
    const rx = CENTER.x + dx * Math.cos(radians) - dy * Math.sin(radians);
    const ry = CENTER.y + dx * Math.sin(radians) + dy * Math.cos(radians);
    const uprightX = ry;
    const uprightY = COURT3_LENGTH_FEET - rx;
    return { x: frame.x + uprightX * frame.scale, y: frame.y + uprightY * frame.scale, courtY: uprightY };
  }

  // The coaches and the referees, as in the full court (people3.js); the ones outside the picture are cut off by the frame.
  const people = createCourtPeople3(setup, kits);
  let shown = [];
  function draw(sample, angle) {
    const turn = angle === undefined ? 0 : angle;
    last = { sample, angle: turn };
    if (sample.crew !== undefined) { applyCrew(people, sample.crew); }
    const turnTransform = "rotate(" + turn.toFixed(2) + " " + CENTER.x + " " + CENTER.y + ")";
    world.setAttribute("transform", turnTransform);
    const onCourt = sample.players.concat(sample.leaving === undefined ? [] : sample.leaving);
    const holder = sample.ball === null || sample.ball === undefined ? undefined : sample.players.find(function (p) { return Math.hypot(p.x - sample.ball.x, p.y - sample.ball.y) < 0.05; });
    const drawn = spreadFigures(onCourt);
    const next = onCourt.map(function (p, index) {
      const figure = getFigure(p.id);
      const spot = toScreen(drawn[index].x, drawn[index].y, turn);
      figure.setSeated(false);
      figure.place(spot.x, spot.y, spot.courtY);
      return figure;
    }).concat((sample.seated === undefined ? [] : sample.seated).map(function (seat) {
      // The bench players sit in their seats (benchSeats3.js, gameRecord.js).
      const figure = getFigure(seat.id);
      const spot = toScreen(seat.x, seat.y, turn);
      figure.setSeated(true, seat.look);
      const below = getFeetBelowFeet(seat.look);
      figure.place(spot.x, spot.y + below * frame.scale, spot.courtY + below);
      return figure;
    })).concat(people.map(function (entry) {
      const at = getPersonSpot(entry, "half");
      const spot = toScreen(at.x, at.y, turn);
      // A coach is drawn in front of the bench men (his place down the picture counts COURT3_COACH_FRONT_FEET further, and his feet stand on the bench men's line, 30 Dec Ola).
      const coachBelow = entry.front === true ? getFeetBelowFeet() : 0;
      entry.person.place(spot.x, spot.y + coachBelow * frame.scale, spot.courtY + coachBelow + (entry.front === true ? COURT3_COACH_FRONT_FEET : 0), true);
      return entry.person;
    })).sort(function (a, b) { return a.y - b.y; });
    const same = next.length === shown.length && next.every(function (figure, i) { return figure === shown[i]; });
    if (!same) {
      for (const figure of shown) { if (!next.includes(figure)) { figure.element.remove(); } }
      next.forEach(function (figure) { figureLayer.append(figure.element); });
      figureLayer.append(ball);
      shown = next;
    }
    if (sample.ball === null || sample.ball === undefined) {
      ball.style.display = "none";
    } else {
      const spot = toScreen(sample.ball.x, sample.ball.y, turn);
      const hand = holder === undefined ? { x: 0, y: 0 } : COURT3_BALL.hand;
      ball.style.display = "block";
      ball.style.transform = "translate(" + (spot.x + hand.x * frame.scale - COURT3_BALL.radius * frame.scale).toFixed(1) + "px," + (spot.y + hand.y * frame.scale - COURT3_BALL.radius * frame.scale).toFixed(1) + "px)";
    }
  }
  const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(layout);
  if (observer !== undefined) { observer.observe(root); }
  layout();
  return { root, draw, layout, destroy() { if (observer !== undefined) { observer.disconnect(); } root.remove(); } };
}
