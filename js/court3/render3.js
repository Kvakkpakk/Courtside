import { getFeetBelowFeet } from "./benchSeats3.js";
import { createFloor3, createHoops3, createBenches3, make } from "./floor3.js";
import { createFigure3 } from "./player3.js";
import { createCourtPeople3, applyCrew, applySignal, getPersonSpot } from "./people3.js";
import { COURT3_VIEW, COURT3_LENGTH_FEET, COURT3_HALF_WIDTH_FEET, COURT3_BALL, COURT3_COACH_FRONT_FEET } from "../../data/match3/court3ViewConfig.js";
import { spreadFigures } from "./spacing.js";
import { SIDE_KITS } from "../../data/player/avatarConfig.js";

// The court3 renderer: draws one sample of the game record (js/court3/gameRecord.js `sample(ms)`) on a court: the floor, the ten figures (the round avatar), the substitutes walking on
// and off, the ball and the hoops. It reads the sample and nothing else: the figures' places are the engine's, and no engine rule is in here.
//
// Drawn in layers (docs/built/court-model.md "Layered drawing", the design measured on): the floor is one svg that does not change while the figures move, every figure is an
// element of its own moved by a transform, the ball likewise, and the hoops are a svg over them. The world is fixed; the turn of the camera (`angle`, 0 or 180 degrees, eased by the
// clock) rotates the floor's own group and the figures' places, never the figures, so heads, numbers and faces stay upright.
//
//   const court = createCourt3(container, { players: { home: [...], away: [...] }, kits: { home, away }, style });
//   court.draw(record.sample(ms), angle);
//   court.destroy;
// `players`: the player objects of both teams on the roster (starters and bench), made into figures when they are first drawn. `kits`: the colours of each side (default the side kits).

const VIEW = {
  left: -COURT3_VIEW.marginX,
  top: -COURT3_HALF_WIDTH_FEET - COURT3_VIEW.marginTop,
  width: COURT3_LENGTH_FEET + 2 * COURT3_VIEW.marginX,
  height: 2 * COURT3_HALF_WIDTH_FEET + COURT3_VIEW.marginTop + COURT3_VIEW.marginBottom,
};
const CENTER = { x: COURT3_LENGTH_FEET / 2, y: 0 };
const LAYER_STYLE = "position:absolute;left:0;top:0;width:100%;height:100%;display:block;pointer-events:none";

export function createBall3() {
  const r = COURT3_BALL.radius;
  const k = r * 0.55;
  const svg = make("svg", { class: "court3__ball", viewBox: [-r, -r, 2 * r, 2 * r].join(" "), style: "position:absolute;left:0;top:0;will-change:transform;pointer-events:none;overflow:visible" });
  svg.append(
    make("circle", { r, fill: COURT3_BALL.color, stroke: COURT3_BALL.seam, "stroke-width": 0.1 }),
    make("path", { d: "M" + -r + ",0 H" + r + " M0," + -r + " V" + r + " M" + -r * 0.71 + "," + -r * 0.71 + " Q" + -k + ",0 " + -r * 0.71 + "," + r * 0.71 + " M" + r * 0.71 + "," + -r * 0.71 + " Q" + k + ",0 " + r * 0.71 + "," + r * 0.71, fill: "none", stroke: COURT3_BALL.seam, "stroke-width": 0.08 }),
  );
  return svg;
}

export function createCourt3(container, setup) {
  const kits = setup.kits === undefined ? SIDE_KITS : setup.kits;
  const root = document.createElement("div");
  root.className = "court3";
  root.style.cssText = "position:relative;width:100%;height:100%;overflow:hidden";
  const viewBox = [VIEW.left, VIEW.top, VIEW.width, VIEW.height].join(" ");
  const floorSvg = make("svg", { viewBox, preserveAspectRatio: "xMidYMid meet", style: LAYER_STYLE });
  const world = make("g", { class: "court3__world" });
  world.append(createFloor3(setup.style), createBenches3(setup.style));
  floorSvg.append(world);
  const figureLayer = document.createElement("div");
  figureLayer.style.cssText = LAYER_STYLE;
  const hoopSvg = make("svg", { viewBox, preserveAspectRatio: "xMidYMid meet", style: LAYER_STYLE });
  const hoopWorld = make("g", { class: "court3__world" });
  hoopWorld.append(createHoops3());
  hoopSvg.append(hoopWorld);
  const ball = createBall3();
  figureLayer.append(ball);
  root.append(floorSvg, figureLayer, hoopSvg);
  container.append(root);

  // The size of the picture: one scale for the whole court (the same fit an svg viewBox gives), where the court's top left lands in pixels.
  const frame = { scale: 1, x: 0, y: 0 };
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

  // The coaches and the referees: still people round the court (people3.js); they turn with the world like the figures and stay upright.
  const people = createCourtPeople3(setup, kits);
  let shown = [];
  let last;
  // Where a world place is on the screen for the camera turn `angle` (degrees, round the middle of the court): the pixel of its spot.
  function toScreen(x, y, angle) {
    const radians = (angle * Math.PI) / 180;
    const dx = x - CENTER.x;
    const dy = y - CENTER.y;
    const rx = CENTER.x + dx * Math.cos(radians) - dy * Math.sin(radians);
    const ry = CENTER.y + dx * Math.sin(radians) + dy * Math.cos(radians);
    return { x: frame.x + rx * frame.scale, y: frame.y + ry * frame.scale, courtY: ry };
  }
  // Draws a sample at a camera turn (`angle`, 0 to 180; the attack runs to the right on the screen when it is 0 for the home team and 180 for the away team). A figure further down the
  // picture is in front, so the layer is re-ordered when the order changes.
  function draw(sample, angle) {
    const turn = angle === undefined ? 0 : angle;
    last = { sample, angle: turn };
    if (sample.crew !== undefined) { applyCrew(people, sample.crew); }
    applySignal(people, sample.signal);
    const turnTransform = "rotate(" + turn.toFixed(2) + " " + CENTER.x + " " + CENTER.y + ")";
    world.setAttribute("transform", turnTransform);
    hoopWorld.setAttribute("transform", turnTransform);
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
      const at = getPersonSpot(entry, "full");
      const spot = toScreen(at.x, at.y, turn);
      // A coach is drawn in front of the bench men (his place down the picture counts COURT3_COACH_FRONT_FEET further, and his feet stand on the bench men's line).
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
      // A held ball is drawn at his hand (beside his spot, over him; on the side that is his right on the screen); a loose one at its own place.
      const spot = toScreen(sample.ball.x, sample.ball.y, turn);
      const hand = holder === undefined ? { x: 0, y: 0 } : COURT3_BALL.hand;
      ball.style.display = "block";
      ball.style.transform = "translate(" + (spot.x + hand.x * frame.scale - COURT3_BALL.radius * frame.scale).toFixed(1) + "px," + (spot.y + hand.y * frame.scale - COURT3_BALL.radius * frame.scale).toFixed(1) + "px)";
    }
  }
  const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(layout);
  if (observer !== undefined) { observer.observe(root); }
  layout();
  return { root, draw, layout, getFigureCount() { return shown.length; }, destroy() { if (observer !== undefined) { observer.disconnect(); } root.remove(); } };
}
