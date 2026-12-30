import { zones } from "../../data/match/zones.js";
import { createCourtLines, createFarCourtLines, createSvgElement, toPictureY } from "../../js/match/setDiagram.js";
import { DIAGRAM_MIN_X_FEET, DIAGRAM_WIDTH_FEET, DIAGRAM_HEIGHT_FEET, DIAGRAM_BASELINE_HALF_WIDTH_FEET, KEY_WIDTH_FEET, KEY_LENGTH_FEET, HOOP_Y_FEET } from "../../data/match/diagramConfig.js";
import { createAvatarHeadMarkup, AVATAR_HEAD_VIEWBOX } from "../../js/shared/avatar.js";
import { PATTERN_PARTS } from "../../js/shared/avatarBody.js";
import { getCoachLook } from "../../js/generation/look.js";
import { startChecks } from "./courtChecksV1.js";
import { installDebug } from "./courtDebugV1.js";
import { glideAfterTurn, passToHolder, playEventMotion, stopMotion, getMotionMs, isMoveEvent, glide, seeTransforms } from "./courtAnimationV1.js";
import { REFEREE_TRIM_COLOR } from "../../data/player/coachLookConfig.js";
import { DEFAULT_COURT, COURT_FREE_THROW_RADIUS_FEET } from "../../data/match/courtStyleConfig.js";
import { COURT_TOKEN, COURT_HEAD, COURT_HEAT_COLORS, COURT_TOP_ROOM_FEET, COURT_LENGTH_FEET, COURT_FULL_MIN_Y_FEET, COURT_BALL, COURT_DEFENDER_MIN_DRAW_FEET, COURT_DEFENDER_SIDE_PUSH, COURT_SPREAD_FEET, COURT_EDGE_MARGIN_FEET, COURT_SPREAD_ROUNDS, COURT_MIN_GAP_FEET, COURT_SHADOW, REFEREE_SPOTS, COURT_HOOP, COURT_MOTION, COURT_FREE_THROW, COURT_HUDDLE, COURT_BENCH, COURT_VIEW, COURT_TIP, COURT_CAMERA, COURT_MOVE_SECONDS, COURT_ONE_WAY, COURT_TURN, COURT_TRANSITION_GLIDE_MS } from "./courtViewConfigV1.js";

// The court view (Ola): the half court with a token for each of the ten players, from the frame of an event (see makeFrame in possession.js).
// The tokens are the simplified second avatar: a disc in the kit's jersey color with the jersey number. Offense and defense wear their own kits (the
// two kits are never too alike, see chooseMatchKits); a defender has a dashed outline, so the two sides are also easy to tell apart without color.
// The court is drawn once and then updated: a token keeps its element and slides to its new place (a CSS transition on the transform), so a cut,
// a roll or a pop is seen as a move. A small head (skin and hair color) sits on top of each token, and a hot or cold player has a colored ring.
// context: { sideOf(id), kits: { home, away }, getNumber(id), getLastName(id), getLook(id), getHeat(id), actorId }.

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
function createBall() {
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

// The free throw: the shooter at the line; the other team in the spaces by the basket first, his own team in the next ones (COURT_FREE_THROW).
function placeFreeThrow(entries, shooterId) {
  const shooter = entries.find((entry) => String(entry.id) === String(shooterId));
  const spot = (feet) => ({ x: feet[0], y: toPictureY(feet[1]) });
  shooter.place = spot(COURT_FREE_THROW.shooter);
  const others = entries.filter((entry) => entry !== shooter && entry.referee === undefined);
  const opponents = others.filter((entry) => entry.defense !== shooter.defense);
  const teammates = others.filter((entry) => entry.defense === shooter.defense);
  opponents.forEach((entry, index) => {
    entry.place = spot(COURT_FREE_THROW.opponents[index % COURT_FREE_THROW.opponents.length]);
  });
  teammates.forEach((entry, index) => {
    entry.place = spot(COURT_FREE_THROW.teammates[index % COURT_FREE_THROW.teammates.length]);
  });
}

// A timeout: the five of the team in a circle in front of its bench (COURT_BENCH, COURT_HUDDLE); the coach stands where he always stands, beside them.
function placeHuddle(entries, teamKey, offenseKey, benchMirrored) {
  const at = { x: COURT_HUDDLE.centerX, y: toPictureY(COURT_BENCH[teamKey].y) };
  const center = benchMirrored ? { x: -at.x, y: COURT_MIRROR_Y - at.y } : at;
  const team = entries.filter((entry) => entry.referee === undefined && !entry.bench && (entry.defense ? offenseKey !== teamKey : offenseKey === teamKey));
  team.forEach((entry, index) => {
    const angle = (index / team.length) * Math.PI * 2 + Math.PI / 2;
    entry.place = { x: center.x + Math.cos(angle) * COURT_HUDDLE.radiusFeet, y: center.y + Math.sin(angle) * COURT_HUDDLE.radiusFeet };
  });
}

// A substitution: the new player takes the place of the one who goes off; the one who goes off is a bench player in the picture (his token walks to his seat, the new one's from
// his seat), see addBench.
function applySubstitution(entries, stoppage) {
  const out = entries.find((entry) => String(entry.id) === String(stoppage.outId));
  if (out === undefined) {
    return;
  }
  entries.push({ id: stoppage.inId, place: out.place, defense: out.defense });
  entries.splice(entries.indexOf(out), 1);
}

// The benches (Ola): each team's players who are not on the court sit in a row on the bench at the right side line, and its coach stands in front of it. rosters: { home: [ids], away: [ids] }
// (everyone on the team); on: the ids that are on the court in the picture. Returns the entries (bench seats first, the coaches after).
function createBenchEntries(context, on) {
  const result = [];
  for (const teamKey of ["home", "away"]) {
    const bench = (context.rosters === undefined ? [] : context.rosters[teamKey]).filter((id) => !on.has(String(id)));
    const centerY = toPictureY(COURT_BENCH[teamKey].y);
    bench.forEach((id, index) => {
      result.push({ id, place: { x: COURT_BENCH.seatX + (index % 2 === 0 ? -1 : 1) * COURT_BENCH.seatColumnFeet, y: centerY + (Math.floor(index / 2) - (Math.ceil(bench.length / 2) - 1) / 2) * COURT_BENCH.seatSpacingFeet }, defense: true, bench: true, teamKey, fixed: true });
    });
    const coach = context.coaches === undefined ? undefined : context.coaches[teamKey];
    if (coach !== undefined) {
      result.push({ id: "coach-" + teamKey, place: { x: COURT_BENCH.coachX, y: centerY }, defense: true, referee: coach, kit: context.kits[teamKey], teamKey, fixed: true, expression: context.coachExpression === undefined ? undefined : context.coachExpression[teamKey] });
    }
  }
  return result;
}

// The benches (Ola, 24 Dec: the bench players need chairs): one chair under each seat of each team, in the place createBenchEntries gives its player (a seat and a back on the outer side).
function drawBenchBars(court, context) {
  const counts = { home: 0, away: 0 };
  if (context.rosters !== undefined) {
    counts.home = Math.max(0, context.rosters.home.length - 5);
    counts.away = Math.max(0, context.rosters.away.length - 5);
  }
  const key = counts.home + "," + counts.away + "," + court.benchMirrored;
  if (court.benchKey === key) {
    return;
  }
  court.benchKey = key;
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
  // The benches turn with the court (Ola): when the bench is on the other side, the whole drawing is mirrored through the center of the court.
  const group = createSvgElement("g", court.benchMirrored ? { transform: "translate(0 " + COURT_MIRROR_Y + ") scale(-1 -1)" } : {});
  group.append(...chairs);
  court.benchGroup.replaceChildren(group);
}

// Where the three referees stand for a play with the ball at a point (feet). They do not stand on the court (Ola, 24 Dec): the lead is behind the baseline, the center and the trail
// walk the side line outside it, level with the play, on the side away from the benches (outerSide: -1, or +1 in the picture that is mirrored). Spots in REFEREE_SPOTS.
export function getRefereePlaces(ball, maxY = COURT_LENGTH_FEET, outerSide = -1) {
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  const centerY = clamp(ball[1] - REFEREE_SPOTS.centerBehind, REFEREE_SPOTS.centerMin, COURT_LENGTH_FEET - 6);
  const trailY = clamp(Math.max(ball[1] + REFEREE_SPOTS.trailAhead, centerY + REFEREE_SPOTS.minGap), REFEREE_SPOTS.trailMin, maxY - 2);
  return [
    { x: outerSide * REFEREE_SPOTS.leadX, y: -REFEREE_SPOTS.behindBaseline },
    { x: outerSide * REFEREE_SPOTS.sideX, y: centerY },
    { x: outerSide * REFEREE_SPOTS.sideX, y: Math.max(trailY, centerY + REFEREE_SPOTS.minGap) },
  ];
}

// The text above a figure: the last name, with the position in front of it when the settings ask for it.
function getLabel(context, id) {
  const name = context.getLastName(id);
  return context.courtPositions === true && context.getPosition !== undefined ? context.getPosition(id) + " · " + name : name;
}

// The drawn figures must not cover each other: a defender who is too close to another figure is moved out until the two fit (the attackers stay where they are;
// two defenders share the move). The room needed is wider than tall in the picture's terms: an ellipse of COURT_SPREAD_FEET around each figure. Only the drawing moves.
function spreadFigures(entries) {
  const [halfWidth, halfHeight] = COURT_SPREAD_FEET;
  const minX = DIAGRAM_MIN_X_FEET + COURT_EDGE_MARGIN_FEET;
  const maxX = DIAGRAM_MIN_X_FEET + DIAGRAM_WIDTH_FEET - COURT_EDGE_MARGIN_FEET;
  for (let round = 0; round < COURT_SPREAD_ROUNDS; round += 1) {
    let moved = false;
    for (const entry of entries) {
      if (entry.fixed) {
        continue;
      }
      for (const other of entries) {
        // (An attacker stays where he is for a defender; two attackers on the same spot, which the set can give, share the move.)
        if (other === entry || other.fixed || (!entry.defense && other.defense)) {
          continue;
        }
        let dx = (entry.place.x - other.place.x) / halfWidth;
        let dy = (entry.place.y - other.place.y) / halfHeight;
        let distance = Math.hypot(dx, dy);
        if (distance >= 1) {
          continue;
        }
        // (Two figures on exactly the same spot: the one with the lower id steps to the left, the other to the right, a whole ellipse apart.)
        let along = distance;
        if (distance < 0.01) {
          dx = String(entry.id) < String(other.id) ? -1 : 1;
          dy = 0;
          along = 1;
          distance = 0;
        }
        // Out to the edge of the ellipse (a defender against a defender: each takes half).
        const share = other.defense === entry.defense ? 0.5 : 1;
        const gap = (1 - distance) * share;
        entry.place = {
          x: Math.min(maxX, Math.max(minX, entry.place.x + (dx / along) * gap * halfWidth)),
          y: entry.place.y + (dy / along) * gap * halfHeight,
        };
        moved = true;
      }
    }
    if (!moved) {
      break;
    }
  }
  // The spread is a soft push and one figure can be pushed into another by a third (a defender in a crowd goes back into his man): a last, hard pass keeps every two figures at least
  // COURT_MIN_GAP_FEET apart, the defender (or the one with the higher id) stepping to the side.
  for (let round = 0; round < COURT_SPREAD_ROUNDS; round += 1) {
    let moved = false;
    for (const entry of entries) {
      if (entry.fixed) {
        continue;
      }
      for (const other of entries) {
        if (other === entry || other.fixed || (!entry.defense && other.defense)) {
          continue;
        }
        const dx = entry.place.x - other.place.x;
        const dy = entry.place.y - other.place.y;
        const distance = Math.hypot(dx, dy);
        if (distance >= COURT_MIN_GAP_FEET) {
          continue;
        }
        // (Exactly on top of each other: sideways, the lower id to the left.)
        const away = distance < 0.01 ? { x: String(entry.id) < String(other.id) ? -1 : 1, y: 0 } : { x: dx / distance, y: dy / distance };
        const share = other.defense === entry.defense ? 0.5 : 1;
        const push = (COURT_MIN_GAP_FEET - distance) * share;
        entry.place = { x: Math.min(maxX, Math.max(minX, entry.place.x + away.x * push)), y: entry.place.y + away.y * push };
        moved = true;
      }
    }
    if (!moved) {
      break;
    }
  }
}

function getDefenderPlace(frame, defender) {
  const [, realX, realY, manId] = defender;
  if (frame.positions !== undefined) {
    // Between the baskets the players are drawn where they are.
    return { x: realX, y: toPictureY(realY) };
  }
  let x = realX;
  let y = realY;
  const man = zones[frame.zones[manId]];
  if (man !== undefined) {
    const away = Math.hypot(x - man.x, y - man.y);
    if (away < COURT_DEFENDER_MIN_DRAW_FEET) {
      // Too close to show: step him out from his man, in the way he already leans, or toward the rim.
      const rim = zones.rim;
      let directionX = away > 0.1 ? (x - man.x) / away : rim.x - man.x;
      let directionY = away > 0.1 ? (y - man.y) / away : rim.y - man.y;
      // The figures are tall, so the defender is also pushed sideways (to the side he already leans, or toward the middle of the court): he is beside his man, not behind him.
      const side = Math.abs(directionX) > 0.15 ? Math.sign(directionX) : (man.x > 0 ? -1 : 1);
      directionX += side * COURT_DEFENDER_SIDE_PUSH;
      const length = Math.hypot(directionX, directionY) || 1;
      directionX /= length;
      directionY /= length;
      x = man.x + directionX * COURT_DEFENDER_MIN_DRAW_FEET;
      y = man.y + directionY * COURT_DEFENDER_MIN_DRAW_FEET;
    }
  }
  return { x, y: toPictureY(y) };
}

// The picture is wider and taller than the court (COURT_VIEW): room out of bounds for the benches, the coaches and the inbounder. The full court shows the whole length (the players of
// a frame that is further out than COURT_FULL_MIN_Y_FEET from the baseline, see courtPhase.js).
export const HALF_VIEWBOX = [COURT_VIEW.minX, COURT_VIEW.halfTop, COURT_VIEW.maxX - COURT_VIEW.minX, COURT_VIEW.halfBottom - COURT_VIEW.halfTop].join(" ");
// The picture is not turned around any more (Ola, 24 Dec): the home team attacks the near basket (bottom) and the away team the far one (top), as on a real court. A possession of the
// away team is the same drawing mirrored through the center of the court (x -> -x, y -> COURT_MIRROR_Y - y), and its half court view is the other half.
const COURT_MIRROR_Y = 2 * toPictureY(COURT_LENGTH_FEET / 2);
// (The far half starts COURT_TOP_ROOM_FEET above the far baseline: the heads of the players under that basket need room.)
export const HALF_VIEWBOX_FAR = [COURT_VIEW.minX, COURT_MIRROR_Y - COURT_VIEW.halfBottom - COURT_TOP_ROOM_FEET, COURT_VIEW.maxX - COURT_VIEW.minX, COURT_VIEW.halfBottom - COURT_VIEW.halfTop].join(" ");
function mirrorEntries(entries) {
  for (const entry of entries) {
    entry.place = { x: -entry.place.x, y: COURT_MIRROR_Y - entry.place.y };
  }
}
const FULL_TOP = toPictureY(COURT_LENGTH_FEET) - COURT_TOP_ROOM_FEET;
// The view is wider on the side of the bench: with the bench on the left (it turns with the court, see turnCourt) the box is mirrored in x.
function sideBox(box, benchMirrored) {
  if (!benchMirrored) {
    return box;
  }
  const [x, y, width, height] = box.split(" ").map(Number);
  return [-(x + width), y, width, height].join(" ");
}
const FULL_VIEWBOX = [COURT_VIEW.minX, FULL_TOP, COURT_VIEW.maxX - COURT_VIEW.minX, COURT_VIEW.halfBottom - FULL_TOP].join(" ");

// The jump ball (Ola): a frame with the winner's team as the "offense" and the other team as the "defense", all at the center; placeTip puts them in the circle.
// context.tip: { winnerId, loserId, ids: { home: [ids], away: [ids] } }.
function makeTipFrame(context) {
  const tip = context.tip;
  const winnerKey = context.sideOf(tip.winnerId);
  const loserKey = winnerKey === "home" ? "away" : "home";
  const positions = {};
  for (const id of tip.ids[winnerKey]) {
    positions[id] = [0, COURT_TIP.centerY];
  }
  return { ball: tip.winnerId, positions, defenders: tip.ids[loserKey].map((id, index) => [id, 0, COURT_TIP.centerY, tip.ids[winnerKey][index]]), furthest: COURT_TIP.centerY };
}

// The two jumpers face each other in the center circle (the winner first), the others stand around it: the winner's team on one set of angles, the other team between them.
function placeTip(entries, tip) {
  const centerY = toPictureY(COURT_TIP.centerY);
  const around = (angle) => ({ x: Math.cos((angle * Math.PI) / 180) * COURT_TIP.ringFeet, y: centerY - Math.sin((angle * Math.PI) / 180) * COURT_TIP.ringFeet });
  const people = entries.filter((entry) => entry.referee === undefined && !entry.bench);
  for (const [group, angles] of [[people.filter((entry) => !entry.defense), COURT_TIP.winnerAngles], [people.filter((entry) => entry.defense), COURT_TIP.loserAngles]]) {
    let index = 0;
    for (const entry of group) {
      const jumper = String(entry.id) === String(tip.winnerId) ? 0 : String(entry.id) === String(tip.loserId) ? 1 : -1;
      entry.place = jumper >= 0 ? { x: COURT_TIP.jumpers[jumper], y: centerY } : around(angles[index++ % angles.length]);
    }
  }
}

// The camera (Ola, 24 Dec): the picture moves between the half court and the full court instead of cutting. Coming in (full court to half court) it waits for the players to reach
// their places first, so the full court ends with the positions the half court starts with; going out it starts at once.
function setCamera(court, box, full, extraWaitMs = 0) {
  if (court.cameraTarget === box) {
    return;
  }
  const coming = court.cameraFull === true && !full;
  court.cameraTarget = box;
  court.cameraFull = full;
  clearTimeout(court.cameraTimer);
  cancelAnimationFrame(court.cameraFrame);
  const to = box.split(" ").map(Number);
  if (court.cameraNow === undefined) {
    court.cameraNow = to;
    court.svg.setAttribute("viewBox", box);
    return;
  }
  court.cameraTimer = setTimeout(function () {
    const from = court.cameraNow.slice();
    const start = performance.now();
    const step = function (now) {
      const t = Math.min(1, (now - start) / COURT_CAMERA.moveMs);
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      court.cameraNow = from.map((value, index) => value + (to[index] - value) * eased);
      court.svg.setAttribute("viewBox", court.cameraNow.join(" "));
      if (t < 1) {
        court.cameraFrame = requestAnimationFrame(step);
      }
    };
    court.cameraFrame = requestAnimationFrame(step);
  }, (coming ? COURT_CAMERA.waitMs : 0) + extraWaitMs);
}

// The camera turns around (Ola, 24 Dec): when the ball goes to the other team the court turns half a circle while the camera moves out to the full court, so the team that attacks always
// attacks the far basket. The picture of the new possession is the picture of the one before turned half a circle (the players have not moved), so the court is drawn turned
// at first and turns back to the way it is drawn; the figures turn the other way inside it so they stay upright. The hoops and the benches are not turned, they fade out meanwhile.
const TURN_CENTER_Y = COURT_MIRROR_Y / 2;
function setTurn(court, degrees) {
  court.turnDegrees = degrees;
  const value = degrees === 0 ? null : "rotate(" + degrees + " 0 " + TURN_CENTER_Y + ")";
  for (const layer of [court.spinBack, court.world, court.overlay]) {
    if (value === null) {
      layer.removeAttribute("transform");
    } else {
      layer.setAttribute("transform", value);
    }
  }
  applySpin(court);
}
// The places of everyone in a frame, in feet as the engine has them (by id).
function getNativePoints(frame) {
  const points = new Map();
  const offense = frame.positions !== undefined ? frame.positions : Object.fromEntries(Object.entries(frame.zones).map(([id, zoneId]) => [id, [zones[zoneId].x, zones[zoneId].y]]));
  for (const [id, [x, y]] of Object.entries(offense)) {
    points.set(String(id), [x, y]);
  }
  for (const defender of frame.defenders) {
    points.set(String(defender[0]), [defender[1], defender[2]]);
  }
  return points;
}

// true when this picture is the one before turned half a circle (the possession starts from where the last one left the players, seen from the other basket, see turnAround in
// js/match/courtPhase.js): they would be far from where they were, but close to where they were turned around.
function isTurnedAround(before, now) {
  let straight = 0;
  let turned = 0;
  let count = 0;
  for (const [id, [x, y]] of now) {
    const old = before.get(id);
    if (old !== undefined) {
      straight += Math.hypot(x - old[0], y - old[1]);
      turned += Math.hypot(x + old[0], y - (COURT_LENGTH_FEET - old[1]));
      count += 1;
    }
  }
  return count >= 8 && straight / count > 12 && turned < straight * 0.5;
}

// The same transform seen from the other side of the court (a half turn about the center): where a figure that is seen at this transform starts when the court is drawn turned.
function halfTurned(transform) {
  if (transform === undefined || transform === "none") {
    return undefined;
  }
  const matrix = new DOMMatrix(transform);
  return "matrix(" + [matrix.a, matrix.b, matrix.c, matrix.d, -matrix.e, COURT_MIRROR_Y - matrix.f].join(",") + ")";
}
// The same transform with the court turned end for end only (x stays): where a referee starts from when the court has turned (he keeps to his side of the court).
function flipY(transform) {
  if (transform === undefined || transform === "none") {
    return undefined;
  }
  const matrix = new DOMMatrix(transform);
  return "matrix(" + [matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, COURT_MIRROR_Y - matrix.f].join(",") + ")";
}
function applySpin(court) {
  const value = court.turnDegrees ? "rotate(" + -court.turnDegrees + ")" : null;
  for (const [, group] of court.tokens) {
    if (value === null) {
      group._spin.removeAttribute("transform");
    } else {
      group._spin.setAttribute("transform", value);
    }
  }
}
function endTurn(court) {
  cancelAnimationFrame(court.turnFrame);
  court.turning = false;
  court.svg.classList.remove("court--turning");
  setTurn(court, 0);
  if (court.wantBox !== undefined && court.cameraTarget !== court.wantBox) {
    setCamera(court, court.wantBox, court.wantFull);
  }
}
function turnCourt(court) {
  cancelAnimationFrame(court.turnFrame);
  court.turning = true;
  setTurn(court, 180);
  const start = performance.now() + COURT_CAMERA.turnHoldMs;
  const step = function (now) {
    const t = Math.max(0, Math.min(1, (now - start) / COURT_CAMERA.turnMs));
    if (t > 0) {
      court.svg.classList.add("court--turning");
    }
    if (t >= 1) {
      endTurn(court);
      return;
    }
    const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    setTurn(court, 180 * (1 - eased));
    court.turnFrame = requestAnimationFrame(step);
  };
  court.turnFrame = requestAnimationFrame(step);
}

// Draws the court for a frame into the container. A missing frame draws the empty court (or the jump ball, with context.tip). Returns how long the motion of the event takes (ms).
export function drawCourt(container, frame, context) {
  if (container._court === undefined) {
    const svg = createSvgElement("svg", {
      class: "court",
      viewBox: sideBox(HALF_VIEWBOX, true),
      role: "img",
      "aria-label": "The court with the ten players, the benches and the referees",
    });
    const floor = createFloor(context.court);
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
    container._court = { svg, backdrop, spinBack, benchLayer, world, overlay, benchMirrored: true, drawSerial: 0, drawLog: [], turnDegrees: 0, tokens: new Map(), ball, floor, benchGroup, benchKey: undefined, hoops: createHoops(), styleKey: undefined, ballAnimations: [], ballRest: undefined, lastPlaces: new Map(), tokenReset: [] };
    container._court.hoops.classList.add("court__fade");
    container._court.hoops.high.classList.add("court__fade");
    svg.append(container._court.hoops, benchLayer, world, container._court.hoops.high, overlay);
    container.replaceChildren(svg);
  }
  const court = container._court;
  if (court.checks === undefined) {
    // The checks run while the debug overlay is on or when asked for (localStorage courtChecks = "1", set by checks/run_checks.mjs).
    try {
      if (localStorage.getItem("courtChecks") === "1") {
        startChecks(court);
      }
    } catch (error) {
      // (No storage: no checks.)
    }
    installDebug(court);
  }
  // Where everything is seen right now, before what was still moving from the picture before stops (it all goes on from there, see glide).
  const visibleNow = seeTransforms(court);
  stopMotion(court);
  if (context.animate !== true && court.turning) {
    endTurn(court);
  }
  // The court of the home team: another team's court replaces the floor and the color of the lines.
  const styleKey = JSON.stringify(context.court === undefined ? DEFAULT_COURT : context.court);
  if (court.styleKey !== styleKey) {
    const floor = createFloor(context.court);
    court.floor.replaceWith(floor);
    court.floor = floor;
    court.backdrop.setAttribute("fill", floor.firstElementChild.getAttribute("fill"));
    court.styleKey = styleKey;
    court.svg.style.setProperty("--court-lines", (context.court === undefined ? DEFAULT_COURT : context.court).lines);
  }
  const seenIds = new Set();
  const tip = frame === undefined && context.tip !== undefined ? context.tip : undefined;
  if (tip !== undefined) {
    frame = makeTipFrame(context);
  }
  court.drawSerial += 1;
  court.eventsRef = context.events;
  let expect;
  let motionMs = 0;
  let delay = 0;
  let glideEnd = 0;
  const full = frame !== undefined && frame.furthest !== undefined && frame.furthest > COURT_FULL_MIN_Y_FEET;
  // The away team attacks the far basket (a jump ball is drawn the usual way).
  // One way (Ola, 24 Dec): everyone attacks the far basket, so only one kind of basket is drawn; the page says above the court which team attacks (COURT_ONE_WAY).
  const mirrored = frame !== undefined && tip === undefined && (COURT_ONE_WAY || context.sideOf(frame.ball) === "away");
  court.wantBox = sideBox(full ? FULL_VIEWBOX : mirrored ? HALF_VIEWBOX_FAR : HALF_VIEWBOX, court.benchMirrored);
  court.wantFull = full;
  // The ball goes to the other team: the court turns (COURT_TURN); only from one play to the next, one event at a time.
  // The turn is for the picture that is the one before turned half a circle (see isTurnedAround): the picture of the rebound itself still has the players where they were.
  const nativeNow = frame === undefined ? undefined : getNativePoints(frame);
  const turnStarts = COURT_TURN && COURT_ONE_WAY && frame !== undefined && tip === undefined && context.stoppage === undefined && context.animate === true
    && court.lastWasPlay === true && court.lastNative !== undefined && isTurnedAround(court.lastNative, nativeNow);
  if (turnStarts) {
    turnCourt(court);
    // The benches, the coaches and the referees turn with the court (Ola): the bench that was on one side is on the other after the half turn.
    court.benchMirrored = !court.benchMirrored;
  }
  drawBenchBars(court, context);
  setCamera(court, court.turning ? sideBox(FULL_VIEWBOX, court.benchMirrored) : court.wantBox, full || court.turning === true, turnStarts ? COURT_CAMERA.turnHoldMs : 0);
  container.classList.toggle("game-court--full", full || court.turning === true);
  if (frame !== undefined) {
    const offenseKey = context.sideOf(frame.ball);
    const defenseKey = offenseKey === "home" ? "away" : "home";
    // No cuts between scenes (Ola, 24 Dec): when the ball goes to the other team the players run on to the other end (the possession starts from where the last one left them,
    // see turnAround in js/match/courtPhase.js), and the camera moves with them. Only the motion of the events does not reach back across the change.
    const instant = court.offenseKey !== offenseKey;
    const visible = new Map();
    for (const [id, group] of court.tokens) {
      const matrix = visibleNow.get(group);
      if (matrix !== undefined && matrix !== "none") {
        // (When the court is drawn turned, everyone is seen from the other side: halfTurned, except the benches and the coaches that do not turn.)
        const parsed = new DOMMatrix(turnStarts ? halfTurned(matrix) : matrix);
        visible.set(String(id), { x: parsed.e, y: parsed.f });
      }
    }
    court.offenseKey = offenseKey;
    const entries = [];
    for (const defender of frame.defenders) {
      entries.push({ id: defender[0], place: getDefenderPlace(frame, defender), defense: true });
    }
    const offensePoints = frame.positions !== undefined ? frame.positions : Object.fromEntries(Object.entries(frame.zones).map(([id, zoneId]) => [id, [zones[zoneId].x, zones[zoneId].y]]));
    for (const [id, [x, y]] of Object.entries(offensePoints)) {
      entries.push({ id, place: { x, y: toPictureY(y) }, defense: false });
    }
    // A free throw: the shooter at the line, the others in the lane spaces (Ola: draw everything).
    const event = context.event;
    const freeThrow = tip === undefined && event !== undefined && event.type === "freeThrows" && entries.some((entry) => String(entry.id) === String(event.playerId));
    const holderPoint = tip !== undefined ? [0, COURT_TIP.centerY] : freeThrow ? COURT_FREE_THROW.shooter : offensePoints[frame.ball];
    // The referees (Ola): three officials around the play, drawn like the defenders (under the attackers) and moved apart from everyone like them.
    // The referees stay on the side away from the benches whichever way the play goes, and do not turn with the court (they fade with the benches while it turns, then run on from
    // the other end of the court). When the play goes the other way the one who is nearest to the basket now attacked goes under it: each takes the place that is the shortest way
    // from where he stood (in the new picture, the court turned).
    const refSpots = getRefereePlaces(holderPoint, full ? COURT_LENGTH_FEET : REFEREE_SPOTS.halfCourtMaxY, (court.benchMirrored ? 1 : -1) * (mirrored ? -1 : 1)).map((place) => ({ x: place.x, y: toPictureY(place.y) }));
    const refs = context.referees || [];
    const seenRefs = refs.map(function (person) {
      const group = court.tokens.get("referee-" + person.id);
      const seen = group === undefined ? undefined : visibleNow.get(group);
      if (seen === undefined || seen === "none") {
        return undefined;
      }
      const matrix = new DOMMatrix(seen);
      return turnStarts ? { x: -matrix.e, y: COURT_MIRROR_Y - matrix.f } : { x: matrix.e, y: matrix.f };
    });
    let order = refs.map((person, index) => index);
    if (refs.length === 3 && refSpots.length === 3 && seenRefs.every((seen) => seen !== undefined)) {
      // (The spots are in the picture before it is mirrored, see mirrorEntries: compare them as they will be drawn.)
      const drawn = refSpots.map((spot) => (mirrored ? { x: -spot.x, y: COURT_MIRROR_Y - spot.y } : spot));
      let best = Infinity;
      if (turnStarts) {
        // After a half turn the order along the court is kept (Ola): the one who is now nearest the new basket goes under it, the one behind him takes the near side line spot, the one who was
        // under the old basket the far one.
        const bySeen = [0, 1, 2].sort((a, b) => seenRefs[a].y - seenRefs[b].y);
        const bySpot = [0, 1, 2].sort((a, b) => drawn[a].y - drawn[b].y);
        order = [0, 1, 2];
        bySeen.forEach((person, rank) => { order[person] = bySpot[rank]; });
        best = -Infinity;
      }
      for (const permutation of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) {
        const total = permutation.reduce((sum, spot, index) => sum + Math.hypot(seenRefs[index].x - drawn[spot].x, seenRefs[index].y - drawn[spot].y), 0);
        if (total < best - 0.01) {
          best = total;
          order = permutation;
        }
      }
    }
    refs.forEach(function (person, index) {
      entries.push({ id: "referee-" + person.id, place: refSpots[order[index]], defense: true, referee: person, fixed: true });
    });
    if (freeThrow) {
      placeFreeThrow(entries, event.playerId);
    }
    if (tip !== undefined) {
      placeTip(entries, tip);
    }
    const stoppage = context.stoppage;
    if (!freeThrow && tip === undefined && (stoppage === undefined || stoppage.type === "substitution" || stoppage.type === "transition")) {
      spreadFigures(entries);
    }
    if (mirrored) {
      mirrorEntries(entries);
    }
    // A stoppage with no picture of its own (a timeout, a substitution): drawn on the last picture of the play (the bench is where it always is, so this is after the mirroring).
    if (stoppage !== undefined && stoppage.type === "timeout") {
      placeHuddle(entries, stoppage.team, offenseKey, court.benchMirrored);
    }
    if (stoppage !== undefined && stoppage.type === "substitution") {
      applySubstitution(entries, stoppage);
    }
    // The benches and the coaches (Ola): whoever is not on the court sits on his team's bench.
    const onCourt = new Set(entries.filter((entry) => entry.referee === undefined).map((entry) => String(entry.id)));
    const benchEntries = createBenchEntries(context, onCourt);
    if (court.benchMirrored) {
      mirrorEntries(benchEntries);
    }
    entries.push(...benchEntries);
    // The one lower in the picture is drawn in front, so a figure never hides the face of the one below it.
    entries.sort((a, b) => a.place.y - b.place.y);
    // The run to the other end (the full court) takes twice as long and is steady (COURT_TRANSITION_GLIDE_MS).
    // The court turns first and everything moves on after it (Ola: the ball and the players must not go one way and then the other, which is what a move in a turning court looks like).
    delay = turnStarts ? COURT_CAMERA.turnHoldMs + COURT_CAMERA.turnMs + COURT_CAMERA.afterTurnMs : 0;
    const glideMs = full ? COURT_TRANSITION_GLIDE_MS : COURT_MOVE_SECONDS * 1000;
    const glideEasing = full ? "linear" : "ease-in-out";
    for (const entry of entries) {
      // (The key is always text: a figure can be given as 13 or "13" and must stay the same figure, or it is made anew and does not glide.)
      const key = String(entry.id);
      seenIds.add(key);
      let group = court.tokens.get(key);
      if (group === undefined) {
        group = createToken(court.svg, entry.id);
        court.tokens.set(key, group);
        group.style.transition = "none";
        // A new token appears where it is, without sliding in from the corner.
        setToken(group, entry.place, details(entry));
        group.getBoundingClientRect();
        group.style.transition = "";
      } else {
        setToken(group, entry.place, details(entry));
        // Everyone walks on from where he is seen (the court turns under the figures when the ball changes team, so they stay where they are then).
        glideEnd = Math.max(glideEnd, glide(group, !turnStarts ? visibleNow.get(group) : halfTurned(visibleNow.get(group)), glideMs, glideEasing, 1, delay));
      }
    }
    function details(entry) {
      if (entry.bench) {
        return {
          defense: true,
          bench: true,
          scale: 1,
          kit: context.kits[entry.teamKey],
          number: context.getNumber(entry.id),
          look: context.getLook(entry.id),
          heat: context.getHeat(entry.id),
          expression: context.getExpression(entry.id),
          age: context.getAge(entry.id),
          actor: false,
          label: undefined,
        };
      }
      if (entry.referee !== undefined) {
        return entry.kit === undefined ? getRefereeDetails(entry.referee) : getCoachDetails(entry.referee, entry.kit, entry.expression);
      }
      return {
        defense: entry.defense,
        kit: context.kits[entry.defense ? defenseKey : offenseKey],
        number: context.getNumber(entry.id),
        look: context.getLook(entry.id),
        heat: context.getHeat(entry.id),
        expression: context.getExpression(entry.id),
        age: context.getAge(entry.id),
        actor: entry.id === context.actorId,
        label: entry.defense || (context.courtNames !== "offense" && String(entry.id) !== String(frame.ball)) ? undefined : getLabel(context, entry.id),
      };
    }
    // Defenders under the offense, the ball on top: the order of the elements in the picture.
    for (const entry of entries.filter((item) => item.defense)) {
      court.world.append(court.tokens.get(String(entry.id)));
    }
    for (const entry of entries.filter((item) => !item.defense)) {
      court.world.append(court.tokens.get(String(entry.id)));
    }
    applySpin(court);
    // The ball is with the player who has it in the picture as it is drawn (a huddle or a free throw moves him); at a jump ball it is in the middle.
    const ballId = freeThrow ? event.playerId : event !== undefined && event.type === "rebound" && tip === undefined && stoppage === undefined && entries.some((entry) => String(entry.id) === String(event.playerId)) ? event.playerId : stoppage !== undefined && stoppage.type === "substitution" && String(stoppage.outId) === String(frame.ball) ? stoppage.inId : frame.ball;
    const places = new Map(entries.map((entry) => [String(entry.id), entry.place]));
    // At a jump ball the ball is with the player it is tapped to (the tip event's toId) or, with none, in the middle.
    const tapped = tip !== undefined && tip.event !== undefined && tip.event.toId !== undefined && tip.event.toId !== null ? places.get(String(tip.event.toId)) : undefined;
    const holderPlace = tip !== undefined && tapped === undefined
      ? { x: -COURT_BALL.offsetXFeet, y: toPictureY(COURT_TIP.centerY) - COURT_BALL.offsetYFeet }
      : tapped !== undefined ? tapped
      : places.get(String(ballId)) || { x: offensePoints[frame.ball][0], y: toPictureY(offensePoints[frame.ball][1]) };
    court.ball.style.transform = "translate(" + (holderPlace.x + COURT_BALL.offsetXFeet) + "px, " + (holderPlace.y + COURT_BALL.offsetYFeet) + "px)";
    if (court.ball.parentNode === court.overlay) {
      // A ball that goes on with the man who carries it takes as long as he does (it must not get to his place first and wait there).
      const carrier = court.tokens.get(String(ballId));
      const carrierMs = court.lastBallId === String(ballId) && carrier !== undefined && carrier._glide !== undefined && carrier._glide.effect !== null ? Math.max(glideMs, carrier._glide.effect.getTiming().duration) : glideMs;
      glideEnd = Math.max(glideEnd, glide(court.ball, turnStarts ? halfTurned(visibleNow.get(court.ball)) : visibleNow.get(court.ball), carrierMs, glideEasing, court.lastBallId === String(ballId) ? 1 : 2, delay));
    }
    court.overlay.before(court.hoops.high);
    court.overlay.append(court.ball);
    // The ball and the players in motion for the event that is shown (only when the court moves on by one event, see drawCourtView).
    court.ballRest = { x: holderPlace.x + COURT_BALL.offsetXFeet, y: holderPlace.y + COURT_BALL.offsetYFeet };
    const motionEvent = tip !== undefined ? tip.event : context.event;
    const seenTransform = turnStarts ? halfTurned(visibleNow.get(court.ball)) : visibleNow.get(court.ball);
    const seenBall = seenTransform === undefined || seenTransform === "none" ? undefined : { x: new DOMMatrix(seenTransform).e, y: new DOMMatrix(seenTransform).f };
    if (context.animate === true && motionEvent !== undefined) {
      motionMs = getMotionMs(motionEvent, context.nextEvent);
      const motion = {
        places,
        previous: instant || tip !== undefined || stoppage !== undefined ? undefined : court.lastPlaces,
        visible,
        // The man on him: the nearest figure of the other team (the two jump for a rebound together).
        opponentOf: function (id) {
          const mine = entries.find((entry) => String(entry.id) === String(id));
          if (mine === undefined) {
            return undefined;
          }
          let best;
          for (const entry of entries) {
            if (entry.bench || entry.referee !== undefined || entry.defense === mine.defense) {
              continue;
            }
            if (best === undefined || Math.hypot(entry.place.x - mine.place.x, entry.place.y - mine.place.y) < Math.hypot(best.place.x - mine.place.x, best.place.y - mine.place.y)) {
              best = entry;
            }
          }
          return best === undefined ? undefined : best.id;
        },
        glideMs,
        // How long a figure's glide really takes (a long run takes longer than the usual time, see glide).
        glideOf: (id) => {
          const group = court.tokens.get(String(id));
          return group !== undefined && group._glide !== undefined && group._glide.effect !== null ? Math.max(glideMs, group._glide.effect.getTiming().duration) : glideMs;
        },
        glideEasing,
        ballSeen: seenBall,
        delay,
        nextEvent: context.nextEvent,
        rest: (id) => (places.has(String(id)) ? { x: places.get(String(id)).x + COURT_BALL.offsetXFeet, y: places.get(String(id)).y + COURT_BALL.offsetYFeet } : court.ballRest),
        hoop: { x: 0, y: mirrored ? COURT_MIRROR_Y - toPictureY(HOOP_Y_FEET) - getHoopLift() : toPictureY(HOOP_Y_FEET) + getHoopLift() },
        flip: mirrored ? -1 : 1,
        center: { x: 0, y: toPictureY(COURT_TIP.centerY) },
        refereePlaces: entries.filter((entry) => entry.referee !== undefined && String(entry.id).startsWith("referee-")).map((entry) => entry.place),
        rimElement: court.hoops.high.querySelector(mirrored ? ".court__rim--far" : ".court__rim--near"),
      };
      court.ballMs = 0;
      playEventMotion(court, motionEvent, motion);
      // (A pass can take longer than its usual time when it is long: the picture lasts until the ball has got there.)
      motionMs = Math.max(motionMs, court.ballMs);
      // What must be true when the motion of this event is over (the court checks, see courtChecks.js).
      expect = [];
      if (motionEvent.type === "rebound") {
        expect.push({ kind: "rebound", id: motionEvent.playerId });
      } else if ((motionEvent.type === "pass" || motionEvent.type === "inbound") && motionEvent.toId !== undefined && motionEvent.toId !== null) {
        expect.push({ kind: "pass", id: motionEvent.toId });
      } else if (motionEvent.type === "turnover" && motionEvent.stealerId !== undefined && motionEvent.stealerId !== null) {
        expect.push({ kind: "steal", id: motionEvent.stealerId });
      } else if (motionEvent.type === "shot" && motionEvent.made && !motionEvent.blocked) {
        expect.push({ kind: "made", hoop: motion.hoop });
      }
      // Another man has the ball than in the picture before and nothing threw it: it is passed to him.
      if (!court.ballBusy && court.lastBallId !== undefined && court.lastBallId !== String(ballId) && tip === undefined && stoppage === undefined && !freeThrow) {
        passToHolder(court, motion, ballId);
      }
      // The events that share this picture (the engine takes one picture for several events): their drives, cuts and screens are what moved the players since the last picture.
      for (const other of tip === undefined ? context.groupEvents || [] : []) {
        if (other !== motionEvent && isMoveEvent(other)) {
          motionMs = Math.max(motionMs, getMotionMs(other));
          playEventMotion(court, other, motion);
        }
      }
    }
    court.currentLog = {
      serial: court.drawSerial,
      index: context.index,
      possession: context.possession,
      type: tip !== undefined ? "tip" : stoppage !== undefined ? stoppage.type : motionEvent === undefined ? "picture" : motionEvent.type,
      cause: motionEvent === undefined ? undefined : motionEvent.cause || motionEvent.kind,
      made: motionEvent === undefined ? undefined : motionEvent.made,
      blocked: motionEvent === undefined ? undefined : motionEvent.blocked === true,
      playerId: motionEvent === undefined ? undefined : motionEvent.playerId,
      stoppageKey: context.stoppage === undefined ? undefined : context.stoppage.key,
      hadEvent: context.event !== undefined || (context.stoppage !== undefined && context.index >= 0),
      ballId: String(ballId),
      benchMirrored: court.benchMirrored,
      turnStarts,
      full,
      animate: context.animate === true,
      places: entries.map((entry) => [String(entry.id), Math.round(entry.place.x * 10) / 10, Math.round(entry.place.y * 10) / 10, entry.defense ? 1 : 0, entry.bench ? 1 : 0]),
      expect,
      endsAt: 0,
    };
    court.drawLog.push(court.currentLog);
    if (court.drawLog.length > 3000) {
      court.drawLog.shift();
    }
    court.lastPlaces = places;
    court.lastBallId = String(ballId);
    court.lastWasPlay = tip === undefined && stoppage === undefined;
    court.lastNative = nativeNow;
  }
  for (const [id, group] of court.tokens) {
    if (!seenIds.has(id)) {
      group.remove();
      court.tokens.delete(id);
    }
  }
  if (frame === undefined) {
    court.ball.remove();
  }
  // A picture that starts with the court turning lasts until everything has moved on after the turn (gameView waits for this).
  const duration = turnStarts ? Math.max(motionMs + delay, glideEnd) : motionMs;
  if (court.currentLog !== undefined && court.currentLog.serial === court.drawSerial) {
    court.currentLog.endsAt = performance.now() + duration;
  }
  return duration;
}
