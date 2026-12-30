import { createSvgElement, toPictureY } from "../view/diagram.js";
import { DIAGRAM_MIN_X_FEET, DIAGRAM_WIDTH_FEET, DIAGRAM_HEIGHT_FEET, DIAGRAM_BASELINE_HALF_WIDTH_FEET, KEY_WIDTH_FEET, KEY_LENGTH_FEET, HOOP_Y_FEET } from "../../data/match/diagramConfig.js";
import { createAvatarHeadMarkup, AVATAR_HEAD_VIEWBOX } from "../shared/avatar.js";
import { PATTERN_PARTS } from "../shared/avatarBody.js";
import { getCoachLook } from "../generation/look.js";
import { REFEREE_TRIM_COLOR } from "../../data/player/coachLookConfig.js";
import { DEFAULT_COURT, COURT_FREE_THROW_RADIUS_FEET } from "../../data/match/courtStyleConfig.js";
import { COURT_TOKEN, COURT_HEAD, COURT_HEAT_COLORS, COURT_BALL, COURT_SHADOW, COURT_HOOP, COURT_LENGTH_FEET, COURT_VIEW, COURT_TOP_ROOM_FEET } from "../../data/match/courtViewConfig.js";
import { COURT_MIRROR_Y } from "./courtLayout.js";

// The drawing of the court's parts: the floor, the hoops, a figure's token and the ball (moved out of the old courtView.js, see archive/court-v1). No motion is made here: courtRender.js
// places everything at a time.

let tokenCount = 0;
// The floor under the lines for a court style (see js/generation/court.js): the area outside, the boards, the painted key and the free throw circle at both ends.
export function createFloor(style) {
  const colors = style === undefined ? DEFAULT_COURT : style;
  const group = createSvgElement("g", { class: "court__floor" });
  const half = DIAGRAM_BASELINE_HALF_WIDTH_FEET;
  const top = toPictureY(COURT_LENGTH_FEET);
  const bottom = toPictureY(0);
  group.append(
    createSvgElement("rect", { x: -Math.max(-COURT_VIEW.minX, COURT_VIEW.maxX), y: top - COURT_TOP_ROOM_FEET, width: 2 * Math.max(-COURT_VIEW.minX, COURT_VIEW.maxX), height: COURT_VIEW.halfBottom - top + COURT_TOP_ROOM_FEET, fill: colors.outside }),
    createSvgElement("rect", { x: -half, y: top, width: 2 * half, height: bottom - top, fill: colors.floor }),
  );
  for (let x = -half + colors.plankFeet; x < half - 0.01; x += colors.plankFeet) {
    group.append(createSvgElement("line", { x1: x, y1: top, x2: x, y2: bottom, stroke: colors.plank, "stroke-width": 0.12 }));
  }
  for (const baseY of [toPictureY(0), toPictureY(COURT_LENGTH_FEET)]) {
    const direction = baseY === bottom ? -1 : 1;
    const keyTop = direction === -1 ? baseY - KEY_LENGTH_FEET : baseY;
    group.append(createSvgElement("rect", { x: -KEY_WIDTH_FEET / 2, y: keyTop, width: KEY_WIDTH_FEET, height: KEY_LENGTH_FEET, fill: colors.key }));
    group.append(createSvgElement("circle", { cx: 0, cy: baseY + direction * KEY_LENGTH_FEET, r: COURT_FREE_THROW_RADIUS_FEET, fill: colors.freeThrowFill ? colors.key : "none", stroke: colors.lines, "stroke-width": 0.3, "stroke-opacity": 0.9 }));
  }
  return group;
}

// The hoops (Ola, 24 Dec: "it is weird that the players stand on top of the basket"): a hoop is high above the floor, so it is drawn raised in the picture, with a shadow on the floor where
// it really is, and the players stand in front of it. COURT_HOOP.design picks the drawing: "top" (the old flat drawing from above), "raised" (a backboard on a pole, a rim with a net, lifted) or
// "ring" (a rim and a net with the floor shadow, lifted a little). The rim of the end the offense attacks is the near one. getHoopLift(): how far up the picture the rim is drawn (feet).
export function getHoopLift() {
  return COURT_HOOP.lift[COURT_HOOP.design] || 0;
}

function makeNet(rimY, width, depth, color) {
  const group = createSvgElement("g", { class: "court__net" });
  const top = width / 2;
  const bottom = width * 0.28;
  group.append(createSvgElement("path", { d: "M" + -top + "," + rimY + " L" + -bottom + "," + (rimY + depth) + " L" + bottom + "," + (rimY + depth) + " L" + top + "," + rimY, fill: "rgba(255,255,255,0.18)", stroke: color, "stroke-width": 0.18, "stroke-linejoin": "round" }));
  for (let index = 1; index < 5; index++) {
    const share = index / 5;
    group.append(createSvgElement("line", { x1: -top + 2 * top * share, y1: rimY, x2: -bottom + 2 * bottom * share, y2: rimY + depth, stroke: color, "stroke-width": 0.12, opacity: 0.8 }));
  }
  for (const share of [0.35, 0.7]) {
    const half = top + (bottom - top) * share;
    group.append(createSvgElement("line", { x1: -half, y1: rimY + depth * share, x2: half, y2: rimY + depth * share, stroke: color, "stroke-width": 0.12, opacity: 0.8 }));
  }
  return group;
}

export function createHoops() {
  const group = createSvgElement("g", { class: "court__hoops" });
  // What is high above the floor (the board, the arm, the net, the rim) is drawn over the players (group.high, added after the tokens); the shadow, the base and the pole are on the floor.
  const high = createSvgElement("g", { class: "court__hoops court__hoops--high" });
  group.high = high;
  const lift = getHoopLift();
  for (const [baseY, direction, className] of [[toPictureY(0), -1, "near"], [toPictureY(COURT_LENGTH_FEET), 1, "far"]]) {
    // (Ola: the near basket, seen in the full court, is the plain one, design "top".)
    const design = className === "near" ? COURT_HOOP.nearDesign : COURT_HOOP.design;
    const boardY = baseY + direction * COURT_HOOP.backboardY;
    const rimY = baseY + direction * HOOP_Y_FEET;
    const rim = (cy, rx, ry, width) => createSvgElement("ellipse", { class: "court__rim court__rim--" + className, cx: 0, cy, rx, ry, fill: "none", stroke: COURT_HOOP.rimColor, "stroke-width": width });
    if (design === "top") {
      high.append(
        createSvgElement("line", { x1: -COURT_HOOP.backboardWidth / 2, x2: COURT_HOOP.backboardWidth / 2, y1: boardY, y2: boardY, stroke: COURT_HOOP.backboardColor, "stroke-width": 0.5, "stroke-linecap": "round" }),
        rim(rimY, COURT_HOOP.rimRadius, COURT_HOOP.rimRadius, 0.5),
      );
      continue;
    }
    if (design === "raised") {
      // The board is further out than the rim and the net, never behind them: on the near basket (the picture is drawn upside down there) it is moved out past the end of the net.
      const boardCenter = direction > 0 ? boardY - lift : rimY + lift + 2.6 + 1.9 + 0.2;
      const boardHalfHeight = 1.9;
      const rimHeight = rimY - direction * lift;
      // The pole and its padded base at the baseline, then the board (glass, white frame, the orange square), the arm, the rim and the net.
      // The base stands behind the baseline (out of bounds), the pole goes up from it to the board.
      const baseBehind = direction > 0 ? baseY - 3.2 : boardCenter;
      group.append(
        createSvgElement("rect", { x: -1.6, y: baseBehind - 0.8, width: 3.2, height: 1.6, rx: 0.4, fill: "#2b2f3a", stroke: "#12141a", "stroke-width": 0.2 }),
        createSvgElement("line", { x1: 0, y1: baseBehind, x2: 0, y2: boardCenter - direction * boardHalfHeight, stroke: "#3a3f4c", "stroke-width": 0.7 }),
      );
      high.append(
        createSvgElement("rect", { x: -3.3, y: boardCenter - boardHalfHeight, width: 6.6, height: boardHalfHeight * 2, rx: 0.3, fill: "rgba(220,235,245,0.5)", stroke: "#f4efe6", "stroke-width": 0.35 }),
        createSvgElement("rect", { x: -1.1, y: boardCenter + boardHalfHeight * 0.05, width: 2.2, height: boardHalfHeight * 0.8, fill: "none", stroke: COURT_HOOP.rimColor, "stroke-width": 0.22 }),
        createSvgElement("line", { x1: 0, y1: boardCenter + boardHalfHeight * 0.85, x2: 0, y2: rimHeight, stroke: COURT_HOOP.rimColor, "stroke-width": 0.35 }),
        makeNet(rimHeight, 3, 2.6, "#f4efe6"),
        rim(rimHeight, 1.6, 0.55, 0.42),
      );
    } else {
      const rimHeight = rimY - direction * lift;
      high.append(
        createSvgElement("line", { x1: -2.6, x2: 2.6, y1: rimHeight - direction * 1.1, y2: rimHeight - direction * 1.1, stroke: COURT_HOOP.backboardColor, "stroke-width": 0.45, "stroke-linecap": "round", opacity: 0.9 }),
        makeNet(rimHeight, 3, 2.2, "#f4efe6"),
        rim(rimHeight, 1.5, 0.5, 0.4),
      );
    }
  }
  return group;
}

// A basketball: orange with the dark seams (one across, one down, two curved sides).
export function createBall() {
  const r = COURT_BALL.radiusFeet;
  const k = r * 0.55;
  const group = createSvgElement("g", { class: "court__ball" });
  group.append(
    createSvgElement("circle", { r }),
    createSvgElement("path", {
      class: "court__seam",
      d: "M" + -r + ",0 H" + r + " M0," + -r + " V" + r +
        " M" + -r * 0.71 + "," + -r * 0.71 + " Q" + -k + ",0 " + -r * 0.71 + "," + r * 0.71 +
        " M" + r * 0.71 + "," + -r * 0.71 + " Q" + k + ",0 " + r * 0.71 + "," + r * 0.71,
    }),
  );
  return group;
}

export function createToken(svg, id) {
  const group = createSvgElement("g", { class: "court__token" });
  group.dataset.figure = String(id);
  tokenCount += 1;
  const clipId = "court-jersey-" + tokenCount;
  const clip = createSvgElement("clipPath", { id: clipId });
  clip.append(createSvgElement("path", { class: "court__clip" }));
  // Everything of the figure is in one inner group, so the court can turn around under the figures without turning them (see turnCourt).
  const spin = createSvgElement("g", { class: "court__spin" });
  group.append(spin);
  group._spin = spin;
  spin.append(clip);
  group.dataset.clip = clipId;
  spin.append(
    createSvgElement("circle", { class: "court__ring", cx: 0, cy: 0, r: COURT_TOKEN.radiusFeet + COURT_TOKEN.ringGapFeet }),
    createSvgElement("ellipse", { class: "court__shadow" }),
    createSvgElement("ellipse", { class: "court__sole court__sole--left" }),
    createSvgElement("ellipse", { class: "court__sole court__sole--right" }),
    createSvgElement("ellipse", { class: "court__shoe court__shoe--left" }),
    createSvgElement("ellipse", { class: "court__shoe court__shoe--right" }),
    createSvgElement("path", { class: "court__body", "stroke-width": COURT_TOKEN.strokeFeet, "stroke-linejoin": "round" }),
    createSvgElement("g", { class: "court__patternclip" }),
    createSvgElement("path", { class: "court__outline", fill: "none" }),
    createSvgElement("svg", { class: "court__face", viewBox: AVATAR_HEAD_VIEWBOX }),
  );
  const number = createSvgElement("text", { x: 0, y: 0, "text-anchor": "middle", "dominant-baseline": "central", class: "court__number" });
  const name = createSvgElement("text", { x: 0, "text-anchor": "middle", class: "court__name" });
  spin.append(number, name);
  svg.append(group);
  return group;
}

// Sets one token: place (feet, picture y), kit, number, head, ring, label.
export function setToken(group, place, details) {
  const defense = details.defense;
  const radius = defense ? COURT_TOKEN.defenseRadiusFeet : COURT_TOKEN.radiusFeet;
  group.setAttribute("class", "court__token " + (details.referee ? "court__token--referee" : defense ? "court__token--defense" : "court__token--offense") + (details.actor ? " court__token--actor" : "") + (details.bench ? " court__token--bench" : ""));
  group.style.transform = "translate(" + place.x + "px, " + place.y + "px)" + (details.scale === undefined ? "" : " scale(" + details.scale + ")");
  const body = group.querySelector(".court__body");
  // A little figure (Ola): the head on top, a jersey with the number, and two shoes below it. The torso is as wide as the token and a bit shorter.
  const half = radius * 0.62;
  const top = -radius * 0.45;
  const bottom = radius * 0.62;
  const corner = radius * 0.5;
  body.setAttribute("d", "M" + (-half + corner) + "," + top + " H" + (half - corner) + " Q" + half + "," + top + " " + half + "," + (top + corner) + " V" + (bottom - corner) + " Q" + half + "," + bottom + " " + (half - corner) + "," + bottom + " H" + (-half + corner) + " Q" + (-half) + "," + bottom + " " + (-half) + "," + (bottom - corner) + " V" + (top + corner) + " Q" + (-half) + "," + top + " " + (-half + corner) + "," + top + "Z");
  body.setAttribute("fill", details.kit.jersey);
  // The jersey's pattern (side stripes, hoops, a sash...) in the trim color, clipped to the torso: the same patterns as the card avatar.
  const torsoPath = body.getAttribute("d");
  group.querySelector(".court__clip").setAttribute("d", torsoPath);
  // The clip is on an outer group and the scaling on an inner one, because a clip path is scaled with the element that uses it.
  const patternClip = group.querySelector(".court__patternclip");
  patternClip.setAttribute("clip-path", "url(#" + group.dataset.clip + ")");
  let pattern = patternClip.firstElementChild;
  if (pattern === null) {
    pattern = createSvgElement("g", { class: "court__pattern" });
    patternClip.append(pattern);
  }
  pattern.setAttribute("transform", "translate(0," + top + ") scale(" + half / 38 + "," + (bottom - top) / 72 + ") translate(0,-48)");
  const patternKey = details.kit.pattern + "|" + details.kit.trim;
  if (pattern.dataset.key !== patternKey) {
    pattern.dataset.key = patternKey;
    pattern.innerHTML = PATTERN_PARTS[details.kit.pattern] === undefined ? "" : PATTERN_PARTS[details.kit.pattern](details.kit.trim);
  }
  const outline = group.querySelector(".court__outline");
  outline.setAttribute("d", torsoPath);
  outline.setAttribute("stroke", "#1f1b3a");
  outline.setAttribute("stroke-width", COURT_TOKEN.strokeFeet * 0.6);
  outline.setAttribute("stroke-linejoin", "round");
  const shadow = group.querySelector(".court__shadow");
  shadow.setAttribute("cy", bottom + radius * 0.3);
  shadow.setAttribute("rx", radius * COURT_SHADOW.widthFactor);
  shadow.setAttribute("ry", radius * COURT_SHADOW.heightFactor);
  for (const [side, x] of [["left", -1], ["right", 1]]) {
    const shoe = group.querySelector(".court__shoe--" + side);
    shoe.setAttribute("cx", x * half * 0.5);
    shoe.setAttribute("cy", bottom + radius * 0.14);
    shoe.setAttribute("rx", radius * 0.3);
    shoe.setAttribute("ry", radius * 0.17);
    // The player's own shoes: the color of the upper on top, the sole under it.
    const colors = details.look.shoeColors;
    shoe.setAttribute("fill", colors.upper);
    shoe.setAttribute("stroke", "#1f1b3a");
    const sole = group.querySelector(".court__sole--" + side);
    sole.setAttribute("cx", x * half * 0.5);
    sole.setAttribute("cy", bottom + radius * 0.14 + radius * 0.12);
    sole.setAttribute("rx", radius * 0.3);
    sole.setAttribute("ry", radius * 0.17);
    sole.setAttribute("fill", colors.sole);
    sole.setAttribute("stroke", "#1f1b3a");
    sole.setAttribute("stroke-width", COURT_TOKEN.strokeFeet * 0.8);
    shoe.setAttribute("stroke-width", COURT_TOKEN.strokeFeet * 0.8);
  }
  body.setAttribute("stroke", "#1f1b3a");
  const ring = group.querySelector(".court__ring");
  ring.setAttribute("r", radius + COURT_TOKEN.ringGapFeet);
  // No colored ring for a hot or cold player (Ola, 24 Dec): the face shows it.
  ring.setAttribute("stroke", "none");
  // The head is the card avatar's head (hair, headwear, face, facial hair, eyewear, age, heat, expression), made again only when one of them changes.
  const size = defense ? COURT_HEAD.sizeFeet * COURT_HEAD.defenseScale : COURT_HEAD.sizeFeet;
  const headY = -radius - COURT_HEAD.offsetFeet - size / 2;
  const face = group.querySelector(".court__face");
  face.setAttribute("x", -size / 2);
  face.setAttribute("y", headY - size / 2);
  face.setAttribute("width", size);
  face.setAttribute("height", size);
  const faceKey = [details.look.id === undefined ? details.number : details.look.id, details.heat, details.expression, details.age].join("|") + JSON.stringify(details.look);
  if (face.dataset.key !== faceKey) {
    face.dataset.key = faceKey;
    face.innerHTML = createAvatarHeadMarkup(details.look, { age: details.age, heat: details.heat, expression: details.expression });
  }
  const number = group.querySelector(".court__number");
  number.textContent = String(details.number);
  number.setAttribute("y", radius * 0.17);
  number.style.fontSize = radius * 0.6 + "px";
  number.setAttribute("fill", details.kit.numberColor);
  const name = group.querySelector(".court__name");
  name.setAttribute("y", headY - size / 2 - COURT_TOKEN.labelGapFeet);
  name.textContent = details.label === undefined ? "" : details.label;
}

// What setToken needs to draw a referee: his shirt with black side stripes, black shoes, no number.
export function getRefereeDetails(person) {
  const look = getCoachLook(person);
  return { defense: true, referee: true, kit: { jersey: look.shirt, trim: REFEREE_TRIM_COLOR, pattern: "sideStripes", numberColor: look.shirt }, number: "", look: { ...look, shoeColors: { upper: "#1a1a1a", sole: "#e8e8e8" } }, heat: 0, expression: "neutral", age: person.age, actor: false, label: undefined };
}

// A coach on the court (at a timeout): his coat in the team's jersey color.
export function getCoachDetails(person, kit, expression) {
  const look = getCoachLook(person);
  return { defense: true, referee: true, kit: { jersey: kit.jersey, trim: kit.trim, pattern: "solid", numberColor: kit.jersey }, number: "", look: { ...look, shoeColors: { upper: "#1a1a1a", sole: "#e8e8e8" } }, heat: 0, expression: expression === undefined ? "neutral" : expression, age: person.age, actor: false, label: undefined };
}

