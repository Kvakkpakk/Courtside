import { createSvgElement, createCourtLines, createFarCourtLines, toPictureY } from "../view/diagram.js";
import { DEFAULT_COURT } from "../../data/match/courtStyleConfig.js";
import { COURT_LENGTH_FEET, COURT_BENCH, COURT_MOVE_SECONDS, COURT_CAMERA, COURT_WHISTLE, COURT_LAYERS, COURT_LAYERS_MAX_PIXELS_PER_FOOT } from "../../data/match/courtViewConfig.js";
import { createFloor, createHoops, createToken, setToken, createBall, getRefereeDetails, getCoachDetails } from "./courtTokens.js";
import { sideBox, HALF_VIEWBOX, HALF_VIEWBOX_FAR, FULL_VIEWBOX, TIP_VIEWBOX, COURT_MIRROR_Y } from "./courtLayout.js";
import { easedShare } from "./courtPaths.js";
import { COURT_BALL } from "../../data/match/courtViewConfig.js";
import { sampleCourt } from "./courtSample.js";

// Draws the court model (courtTimeline.js) at a time t. Nothing here decides where anything goes: the figures, the ball, the camera and the turn are read from the model, so any t can
// be drawn at any moment (playing, seeking, going back). What the page needs to say about the people (kits, numbers, looks, expressions) comes in ctx, see renderCourt.

const TURN_CENTER_Y = COURT_MIRROR_Y / 2;
const key = (id) => String(id);

// The shots the camera can be in (courtLayout.js), in both bench sides: the world drawn in layers (below) covers all of them, and its resolution is that of the closest one.
const SHOT_BOXES = [HALF_VIEWBOX, HALF_VIEWBOX_FAR, FULL_VIEWBOX, TIP_VIEWBOX].flatMap((box) => [box, sideBox(box, true)]).map((box) => box.split(" ").map(Number));
const WORLD_BOX = (() => {
  const x0 = Math.min(...SHOT_BOXES.map((box) => box[0]));
  const y0 = Math.min(...SHOT_BOXES.map((box) => box[1]));
  const x1 = Math.max(...SHOT_BOXES.map((box) => box[0] + box[2]));
  const y1 = Math.max(...SHOT_BOXES.map((box) => box[1] + box[3]));
  return [x0, y0, x1 - x0, y1 - y0];
})();

// The court drawn in layers (COURT_LAYERS): the floor, the lines, the hoops and the benches are one picture at a fixed scale, every figure is a small layer of its own, and the ball, the whistles and
// the front of the hoops are one picture on top. The camera is one CSS transform on all of them, a figure moving is a transform on its own layer, so the browser paints each once and the compositor does the
// moving: nothing is laid out or painted again while the camera moves (measured in tools/courtBudget.mjs, "world layers").
function createLayeredScreen(container) {
  const frame = document.createElement("div");
  frame.className = "court court--frame";
  frame.setAttribute("role", "img");
  frame.setAttribute("aria-label", "The court with the ten players, the benches and the referees");
  const world = document.createElement("div");
  world.className = "court__worldlayer";
  const svg = createSvgElement("svg", { class: "court__floorlayer", viewBox: WORLD_BOX.join(" ") });
  const top = createSvgElement("svg", { class: "court__toplayer", viewBox: WORLD_BOX.join(" ") });
  const figureHost = document.createElement("div");
  figureHost.className = "court__figures";
  // The ball is a layer of its own too (it moves every frame of a pass or a shot: in the top picture it would paint all of that picture again each time).
  const ballLayer = document.createElement("div");
  ballLayer.className = "court__figure";
  const ballSvg = createSvgElement("svg", { class: "court__figuresvg", width: 1, height: 1 });
  ballLayer.append(ballSvg);
  world.append(svg, figureHost, top, ballLayer);
  frame.append(world);
  const floor = createFloor(undefined);
  const backdrop = createSvgElement("rect", { x: WORLD_BOX[0] - 5, y: WORLD_BOX[1] - 5, width: WORLD_BOX[2] + 10, height: WORLD_BOX[3] + 10, fill: floor.firstElementChild.getAttribute("fill") });
  const benchGroup = createSvgElement("g", { class: "court__benches" });
  const spinBack = createSvgElement("g", { class: "court__spinback" });
  spinBack.append(floor, createFarCourtLines(COURT_LENGTH_FEET), createCourtLines());
  spinBack.append(benchGroup);
  svg.append(backdrop, spinBack);
  const hoops = createHoops();
  hoops.classList.add("court__fade");
  hoops.high.classList.add("court__fade");
  svg.append(hoops);
  const overlay = createSvgElement("g", { class: "court__overlay" });
  const ball = createBall();
  ball._layer = ballLayer;
  ball._scale = 1;
  ballSvg.append(ball);
  top.append(hoops.high, overlay);
  svg.style.setProperty("--court-move", COURT_MOVE_SECONDS + "s");
  return { frame, world, svg, top, figureHost, ballLayer, floor, backdrop, benchGroup, spinBack, overlay, ball, hoops, benchLayer: createSvgElement("g", {}), worldGroup: createSvgElement("g", {}) };
}

export function createCourtScreen(container) {
  const layered = COURT_LAYERS === true;
  let court;
  if (layered) {
    const parts = createLayeredScreen(container);
    court = { container, svg: parts.svg, top: parts.top, frame: parts.frame, layerWorld: parts.world, figureHost: parts.figureHost, ballLayer: parts.ballLayer, backdrop: parts.backdrop, spinBack: parts.spinBack, benchLayer: parts.benchLayer, world: parts.worldGroup, overlay: parts.overlay, ball: parts.ball, floor: parts.floor, benchGroup: parts.benchGroup, benchKey: undefined, benchMirrored: true, hoops: parts.hoops, styleKey: undefined, tokens: new Map(), scene: undefined, turnDegrees: 0, whistles: new Map(), lastKey: undefined, drawLog: [], layered: true, size: undefined, scale: 1 };
    const banner = document.createElement("div");
    banner.className = "court__banner";
    banner.hidden = true;
    container.replaceChildren(parts.frame, banner);
    court.banner = banner;
    court.turnHost = parts.frame;
    new ResizeObserver((entries) => {
      const box = entries[0].contentRect;
      layoutWorld(court, box.width, box.height);
    }).observe(parts.frame);
  } else {
    const svg = createSvgElement("svg", { class: "court", viewBox: sideBox(HALF_VIEWBOX, true), role: "img", "aria-label": "The court with the ten players, the benches and the referees" });
    const floor = createFloor(undefined);
    const benchGroup = createSvgElement("g", { class: "court__benches" });
    const backdrop = createSvgElement("rect", { x: -300, y: -300, width: 600, height: 600, fill: floor.firstElementChild.getAttribute("fill") });
    const spinBack = createSvgElement("g", { class: "court__spinback" });
    spinBack.append(floor, createFarCourtLines(COURT_LENGTH_FEET), createCourtLines());
    const benchLayer = createSvgElement("g", { class: "court__benchfigures" });
    const world = createSvgElement("g", { class: "court__world" });
    const overlay = createSvgElement("g", { class: "court__overlay" });
    spinBack.append(benchGroup);
    svg.append(backdrop, spinBack);
    const ball = createBall();
    svg.style.setProperty("--court-move", COURT_MOVE_SECONDS + "s");
    court = { container, svg, top: svg, backdrop, spinBack, benchLayer, world, overlay, ball, floor, benchGroup, benchKey: undefined, benchMirrored: true, hoops: createHoops(), styleKey: undefined, tokens: new Map(), scene: undefined, turnDegrees: 0, whistles: new Map(), lastKey: undefined, drawLog: [], layered: false };
    court.hoops.classList.add("court__fade");
    court.hoops.high.classList.add("court__fade");
    svg.append(court.hoops, benchLayer, world, court.hoops.high, overlay);
    overlay.append(ball);
    const banner = document.createElement("div");
    banner.className = "court__banner";
    banner.hidden = true;
    container.replaceChildren(svg, banner);
    court.banner = banner;
    court.turnHost = svg;
  }
  container._court = court;
  return court;
}

// Layered court: the size of the frame decides the scale the world is painted at (the closest shot at full size, as far as COURT_LAYERS.maxPixelsPerFoot allows), and so how large the layers are.
function layoutWorld(court, width, height, silent) {
  if (width <= 0 || height <= 0) {
    return;
  }
  court.size = { width, height };
  const closest = Math.max(...SHOT_BOXES.map((box) => Math.min(width / box[2], height / box[3])));
  court.scale = Math.min(closest, COURT_LAYERS_MAX_PIXELS_PER_FOOT);
  const pixelsWide = WORLD_BOX[2] * court.scale;
  const pixelsHigh = WORLD_BOX[3] * court.scale;
  for (const layer of [court.svg, court.top]) {
    layer.setAttribute("width", String(pixelsWide));
    layer.setAttribute("height", String(pixelsHigh));
  }
  court.layerWorld.style.width = pixelsWide + "px";
  court.layerWorld.style.height = pixelsHigh + "px";
  court.lastBox = undefined;
  // A resize while nothing plays: the player draws the court again at its time (courtPlayer.js).
  if (silent !== true && court.onResize !== undefined) {
    court.onResize();
  }
}

// Layered court: where a place in feet is in the world layer's pixels.
function worldPixels(court, x, y) {
  return { x: (x - WORLD_BOX[0]) * court.scale, y: (y - WORLD_BOX[1]) * court.scale };
}

// Layered court: the camera box [x, y, width, height] in feet as the transform of the world layer (the fit is the one an svg viewBox gives: the box as large as fits, in the middle).
function setLayeredCamera(court, box) {
  if (court.size === undefined) {
    return;
  }
  const { width, height } = court.size;
  const scale = Math.min(width / box[2], height / box[3]);
  const shiftX = (width - box[2] * scale) / 2 - box[0] * scale;
  const shiftY = (height - box[3] * scale) / 2 - box[1] * scale;
  court.layerWorld.style.transform = "translate(" + (scale * WORLD_BOX[0] + shiftX) + "px, " + (scale * WORLD_BOX[1] + shiftY) + "px) scale(" + scale / court.scale + ")";
}

function drawBenchBars(court, ctx) {
  const counts = { home: Math.max(0, ctx.rosters.home.length - 5), away: Math.max(0, ctx.rosters.away.length - 5) };
  const keyText = counts.home + "," + counts.away + "," + court.benchMirrored;
  if (court.benchKey === keyText) {
    return;
  }
  court.benchKey = keyText;
  const chairs = [];
  for (const teamKey of ["home", "away"]) {
    const count = counts[teamKey];
    const centerY = toPictureY(COURT_BENCH[teamKey].y);
    for (let index = 0; index < count; index += 1) {
      const x = COURT_BENCH.seatX + (index % 2 === 0 ? -1 : 1) * COURT_BENCH.seatColumnFeet;
      const y = centerY + (Math.floor(index / 2) - (Math.ceil(count / 2) - 1) / 2) * COURT_BENCH.seatSpacingFeet;
      const w = COURT_BENCH.chairFeet;
      chairs.push(createSvgElement("rect", { class: "court__chair-back", x: x + w * 0.35, y: y - w * 0.5, width: w * 0.3, height: w, rx: 0.4, fill: COURT_BENCH.chairBackColor }));
      chairs.push(createSvgElement("rect", { class: "court__chair", x: x - w * 0.5, y: y - w * 0.5, width: w * 0.9, height: w, rx: 0.6, fill: COURT_BENCH.benchColor, stroke: COURT_BENCH.chairBackColor, "stroke-width": 0.25 }));
    }
  }
  const group = createSvgElement("g", court.benchMirrored ? { transform: "translate(0 " + COURT_MIRROR_Y + ") scale(-1 -1)" } : {});
  group.append(...chairs);
  court.benchGroup.replaceChildren(group);
}

function getLabel(ctx, id) {
  const name = ctx.getLastName(id);
  return ctx.courtPositions === true && ctx.getPosition !== undefined ? ctx.getPosition(id) + " · " + name : name;
}

// The details setToken needs for a figure in a scene.
function detailsOf(scene, id, role, ctx, hooks) {
  if (role.bench) {
    return { defense: true, bench: true, scale: 1, kit: ctx.kits[role.teamKey], number: ctx.getNumber(id), look: ctx.getLook(id), heat: hooks.getHeat(id), expression: hooks.getExpression(id), age: ctx.getAge(id), actor: false, label: undefined };
  }
  if (role.referee !== undefined) {
    return role.kit === undefined ? getRefereeDetails(role.referee) : getCoachDetails(role.referee, role.kit, hooks.coachExpression === undefined || role.teamKey === undefined ? role.expression : hooks.coachExpression(role.teamKey));
  }
  const offense = scene.offenseKey;
  const defense = scene.defenseKey;
  return {
    defense: role.defense,
    kit: ctx.kits[role.defense ? defense : offense],
    number: ctx.getNumber(id),
    look: ctx.getLook(id),
    heat: hooks.getHeat(id),
    expression: hooks.getExpression(id),
    age: ctx.getAge(id),
    actor: scene.event !== undefined && key(id) === key(scene.event.playerId),
    label: role.defense || (ctx.courtNames !== "offense" && key(id) !== scene.ballId) ? undefined : getLabel(ctx, id),
  };
}

// A scene starts: the tokens of the figures in it are made or set up for their roles, and put in the order they are drawn in (the ones higher up the picture behind the lower ones, the
// defenders under the attackers).
function enterScene(court, tl, scene, ctx) {
  const style = ctx.court === undefined ? DEFAULT_COURT : ctx.court;
  const styleKey = JSON.stringify(style);
  if (court.styleKey !== styleKey) {
    const floor = createFloor(ctx.court);
    court.floor.replaceWith(floor);
    court.floor = floor;
    court.backdrop.setAttribute("fill", floor.firstElementChild.getAttribute("fill"));
    if (court.layered) {
      court.frame.style.backgroundColor = floor.firstElementChild.getAttribute("fill");
    }
    court.styleKey = styleKey;
    court.svg.style.setProperty("--court-lines", style.lines);
  }
  court.benchMirrored = scene.benchMirrored;
  drawBenchBars(court, ctx);
  const hooks = ctx.forScene === undefined ? { getHeat: () => 0, getExpression: () => "neutral" } : ctx.forScene(scene);
  const seen = new Set();
  const order = [];
  for (const [id, role] of scene.roles) {
    seen.add(id);
    let group = court.tokens.get(id);
    if (group === undefined) {
      if (court.layered) {
        // The figure's layer: an element with a small svg in it, placed by a transform (see placeFigure).
        const layer = document.createElement("div");
        layer.className = "court__figure";
        const inner = createSvgElement("svg", { class: "court__figuresvg", width: 1, height: 1 });
        layer.append(inner);
        group = createToken(inner, id);
        group._layer = layer;
      } else {
        group = createToken(court.svg, id);
      }
      court.tokens.set(id, group);
    }
    const at = scene.places.get(id) || { x: 0, y: 0 };
    const details = detailsOf(scene, id, role, ctx, hooks);
    setToken(group, at, details);
    group.style.transform = "";
    group._scale = details.scale === undefined ? 1 : details.scale;
    group._placed = undefined;
    group._sized = undefined;
    order.push({ id, role, y: at.y, group });
  }
  for (const [id, group] of court.tokens) {
    if (!seen.has(id)) {
      (group._layer || group).remove();
      court.tokens.delete(id);
    }
  }
  order.sort((a, b) => a.y - b.y);
  const host = court.layered ? court.figureHost : court.world;
  for (const entry of order.filter((item) => item.role.defense)) {
    host.append(entry.group._layer || entry.group);
  }
  for (const entry of order.filter((item) => !item.role.defense)) {
    host.append(entry.group._layer || entry.group);
  }
  for (const [, group] of court.whistles) {
    group.remove();
  }
  court.whistles.clear();
  court.scene = scene;
  court.lastKey = undefined;
}

function boxAt(tl, time) {
  const list = tl.camera;
  let current;
  for (const segment of list) {
    if (segment.t0 <= time) {
      current = segment;
    } else {
      break;
    }
  }
  if (current === undefined) {
    return list.length > 0 ? list[0].to : undefined;
  }
  const share = current.t1 <= current.t0 ? 1 : Math.min(1, Math.max(0, (time - current.t0) / (current.t1 - current.t0)));
  const eased = share < 0.5 ? 2 * share * share : 1 - Math.pow(-2 * share + 2, 2) / 2;
  return current.from.map((value, index) => value + (current.to[index] - value) * eased);
}

function turnAt(tl, scene, time) {
  if (!scene.turnStarts) {
    return { degrees: 0, turning: false };
  }
  const turn = tl.turns.find((item) => item.tScene === scene.t0);
  if (turn === undefined || time >= turn.t1) {
    return { degrees: 0, turning: false };
  }
  if (time <= turn.t0) {
    return { degrees: 180, turning: true };
  }
  const share = (time - turn.t0) / (turn.t1 - turn.t0);
  const eased = share < 0.5 ? 2 * share * share : 1 - Math.pow(-2 * share + 2, 2) / 2;
  return { degrees: 180 * (1 - eased), turning: true };
}

function showWhistle(court, item, time) {
  let group = court.whistles.get(item);
  const share = (time - item.t0) / (item.t1 - item.t0);
  if (share < 0 || share > 1) {
    if (group !== undefined) {
      group.remove();
      court.whistles.delete(item);
    }
    return;
  }
  const size = COURT_WHISTLE.size;
  if (group === undefined) {
    group = createSvgElement("g", { class: "court__whistle" });
    group.append(
      createSvgElement("circle", { cx: 0, cy: 0, r: size * 0.62, fill: "#f4efe6", stroke: "#1f1b3a", "stroke-width": 0.25 }),
      createSvgElement("rect", { x: size * 0.4, y: -size * 0.22, width: size * 0.8, height: size * 0.44, rx: size * 0.16, fill: "#f4efe6", stroke: "#1f1b3a", "stroke-width": 0.25 }),
      createSvgElement("circle", { cx: 0, cy: 0, r: size * 0.2, fill: "#1f1b3a" }),
      createSvgElement("path", { d: "M" + size * 1.5 + "," + -size * 0.5 + " l" + size * 0.45 + "," + -size * 0.3 + " M" + size * 1.6 + ",0 h" + size * 0.55 + " M" + size * 1.5 + "," + size * 0.5 + " l" + size * 0.45 + "," + size * 0.3, stroke: "#f4efe6", "stroke-width": 0.3, "stroke-linecap": "round", fill: "none" }),
    );
    court.top.append(group);
    court.whistles.set(item, group);
  }
  const rise = COURT_WHISTLE.riseFeet * Math.min(1, share / 0.6) * (share < 0.6 ? 0.6 : 1);
  group.style.transform = "translate(" + (item.at.x + 2.3) + "px, " + (item.at.y - 4.6 - (share < 0.6 ? COURT_WHISTLE.riseFeet * 0.6 * (share / 0.6) : COURT_WHISTLE.riseFeet * (0.6 + 0.4 * ((share - 0.6) / 0.4)))) + "px)";
  group.style.opacity = share < 0.6 ? "1" : String(1 - (share - 0.6) / 0.4);
  void rise;
}

// Layered court: a figure at a place in feet (turned with the world while it turns): its layer is moved by a transform, and the figure inside is drawn at the world's scale.
function placeFigure(court, group, x, y) {
  let fx = x;
  let fy = y;
  if (court.turnDegrees !== 0) {
    const angle = (court.turnDegrees * Math.PI) / 180;
    const dy = y - TURN_CENTER_Y;
    fx = x * Math.cos(angle) - dy * Math.sin(angle);
    fy = TURN_CENTER_Y + x * Math.sin(angle) + dy * Math.cos(angle);
  }
  const pixels = worldPixels(court, fx, fy);
  const move = "translate(" + pixels.x + "px, " + pixels.y + "px)";
  if (group._placed !== move) {
    group._placed = move;
    group._layer.style.transform = move;
  }
  const size = "scale(" + court.scale * group._scale + ")";
  if (group._sized !== size) {
    group._sized = size;
    group.style.transform = size;
  }
}

// Draws the court at a time. ctx: { kits, rosters, getNumber, getLook, getAge, getLastName, getPosition, courtNames, courtPositions, court (the style), forScene(scene) -> { getHeat(id),
// getExpression(id), coachExpression(teamKey) } }. Returns the sample (scene, figures, ball).
export function renderCourt(court, tl, time, ctx) {
  const sample = sampleCourt(tl, time);
  const scene = sample.scene;
  if (scene === undefined) {
    return sample;
  }
  if (court.scene !== scene) {
    enterScene(court, tl, scene, ctx);
  }
  if (court.layered && court.size === undefined) {
    // The first drawing: the size is read now (once) instead of waiting for the resize observer, so the figures are not placed at a wrong scale for a frame.
    layoutWorld(court, court.frame.clientWidth, court.frame.clientHeight, true);
  }
  const turn = turnAt(tl, scene, time);
  if (turn.degrees !== court.turnDegrees) {
    court.turnDegrees = turn.degrees;
    const value = turn.degrees === 0 ? null : "rotate(" + turn.degrees + " 0 " + TURN_CENTER_Y + ")";
    for (const layer of [court.spinBack, court.world, court.overlay]) {
      if (value === null) {
        layer.removeAttribute("transform");
      } else {
        layer.setAttribute("transform", value);
      }
    }
    // The figures stand upright whatever the court does: in the one svg they are turned back against the world's turn; in layers they are not in the world's group and are only placed turned.
    const spin = turn.degrees === 0 || court.layered ? null : "rotate(" + -turn.degrees + ")";
    for (const [, group] of court.tokens) {
      if (spin === null) {
        group._spin.removeAttribute("transform");
      } else {
        group._spin.setAttribute("transform", spin);
      }
    }
  }
  court.turnHost.classList.toggle("court--turning", turn.turning && turn.degrees !== 180 && turn.degrees !== 0 || (turn.turning && time > scene.t0 + COURT_CAMERA.turnHoldMs));
  for (const [id, group] of court.tokens) {
    const at = sample.figures.get(id);
    if (at === undefined) {
      continue;
    }
    if (court.layered) {
      placeFigure(court, group, at.x, at.y - at.lift);
    } else {
      group.style.transform = "translate(" + at.x + "px, " + (at.y - at.lift) + "px)";
    }
    const role = scene.roles.get(id);
    group.style.opacity = turn.turning && role !== undefined && (role.bench || role.referee !== undefined) ? "0" : "";
  }
  const box = boxAt(tl, time);
  if (box !== undefined) {
    const text = box.join(" ");
    if (court.lastBox !== text) {
      court.lastBox = text;
      if (court.layered) {
        setLayeredCamera(court, box);
      } else {
        court.svg.setAttribute("viewBox", text);
      }
    }
  }
  court.container.classList.toggle("game-court--full", scene.full || turn.turning || (box !== undefined && box[3] > 80));
  if (sample.ball !== undefined && court.layered) {
    court.ball._scale = sample.ball.scale === undefined ? 1 : sample.ball.scale;
    placeFigure(court, court.ball, sample.ball.x, sample.ball.y);
  } else if (sample.ball !== undefined) {
    court.ball.style.transform = "translate(" + sample.ball.x + "px, " + sample.ball.y + "px)" + (sample.ball.scale !== undefined && sample.ball.scale !== 1 ? " scale(" + sample.ball.scale + ")" : "");
    if (court.ball.parentNode !== court.overlay) {
      court.overlay.append(court.ball);
    }
  }
  // The rim flashes on a make; the whistle rises over a referee.
  for (const item of scene.effects || []) {
    if (item.type === "whistle") {
      showWhistle(court, item, time);
    } else if (item.type === "rim") {
      const rim = court.hoops.high.querySelector(item.flip === -1 ? ".court__rim--far" : ".court__rim--near");
      if (rim !== null) {
        const share = (time - item.t0) / (item.t1 - item.t0);
        if (share >= 0 && share <= 1) {
          rim.style.strokeWidth = String(0.5 + 0.4 * (1 - Math.abs(2 * share - 1)));
          rim.style.stroke = "#ffffff";
        } else {
          rim.style.strokeWidth = "";
          rim.style.stroke = "";
        }
      }
    }
  }
  updateBanner(court, scene, ctx);
  return sample;
}

// The banner over the court while a stoppage is shown: what it is, and for a substitution who comes in and who goes out.
function updateBanner(court, scene, ctx) {
  const stoppage = scene.stoppage;
  if (stoppage === undefined) {
    court.banner.hidden = true;
    court.bannerKey = undefined;
    return;
  }
  const keyText = String(scene.number);
  if (court.bannerKey !== keyText) {
    court.bannerKey = keyText;
    const lines = [];
    if (stoppage.type === "timeout") {
      lines.push(["Timeout", "title"]);
      if (ctx.getTeamName !== undefined && stoppage.team !== undefined) {
        lines.push([ctx.getTeamName(stoppage.team), "line"]);
      }
    } else {
      lines.push(["Substitution", "title"]);
      lines.push(["In: " + ctx.getName(stoppage.inId), "line"]);
      lines.push(["Out: " + ctx.getName(stoppage.outId), "line"]);
    }
    court.banner.replaceChildren(...lines.map(([text, kind]) => {
      const row = document.createElement("div");
      row.className = "court__banner-" + kind;
      row.textContent = text;
      return row;
    }));
  }
  court.banner.hidden = false;
}

export function resetCourtScreen(court) {
  court.banner.hidden = true;
  court.bannerKey = undefined;
  court.scene = undefined;
  court.lastBox = undefined;
  court.turnDegrees = 0;
  court.benchKey = undefined;
  for (const [, group] of court.tokens) {
    (group._layer || group).remove();
  }
  court.tokens.clear();
  for (const [, group] of court.whistles) {
    group.remove();
  }
  court.whistles.clear();
}

void COURT_BALL;
void easedShare;
