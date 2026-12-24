import { zones } from "../../data/match/zones.js";
import { createCourtLines, createFarCourtLines, createSvgElement, toPictureY } from "../match/setDiagram.js";
import { DIAGRAM_MIN_X_FEET, DIAGRAM_WIDTH_FEET, DIAGRAM_HEIGHT_FEET, DIAGRAM_BASELINE_HALF_WIDTH_FEET, KEY_WIDTH_FEET, KEY_LENGTH_FEET, HOOP_Y_FEET } from "../../data/match/diagramConfig.js";
import { createAvatarHeadMarkup, AVATAR_HEAD_VIEWBOX } from "../shared/avatar.js";
import { PATTERN_PARTS } from "../shared/avatarBody.js";
import { getCoachLook } from "../generation/look.js";
import { playEventMotion, stopMotion, getMotionMs, isMoveEvent } from "./courtAnimation.js";
import { REFEREE_TRIM_COLOR } from "../../data/player/coachLookConfig.js";
import { DEFAULT_COURT, COURT_FREE_THROW_RADIUS_FEET } from "../../data/match/courtStyleConfig.js";
import { COURT_TOKEN, COURT_HEAD, COURT_HEAT_COLORS, COURT_TOP_ROOM_FEET, COURT_LENGTH_FEET, COURT_FULL_MIN_Y_FEET, COURT_BALL, COURT_DEFENDER_MIN_DRAW_FEET, COURT_DEFENDER_SIDE_PUSH, COURT_SPREAD_FEET, COURT_EDGE_MARGIN_FEET, COURT_SPREAD_ROUNDS, COURT_SHADOW, REFEREE_SPOTS, COURT_HOOP, COURT_MOTION, COURT_FREE_THROW, COURT_HUDDLE, COURT_BENCH, COURT_VIEW, COURT_TIP } from "../../data/match/courtViewConfig.js";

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
    createSvgElement("rect", { x: COURT_VIEW.minX, y: top - COURT_TOP_ROOM_FEET, width: COURT_VIEW.maxX - COURT_VIEW.minX, height: COURT_VIEW.halfBottom - top + COURT_TOP_ROOM_FEET, fill: colors.outside }),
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

// The hoops: a backboard and a rim at each end, drawn over the players (they are above their heads); the rim of the end the offense attacks is the near one.
export function createHoops() {
  const group = createSvgElement("g", { class: "court__hoops" });
  for (const [baseY, direction, className] of [[toPictureY(0), -1, "near"], [toPictureY(COURT_LENGTH_FEET), 1, "far"]]) {
    group.append(
      createSvgElement("line", { x1: -COURT_HOOP.backboardWidth / 2, x2: COURT_HOOP.backboardWidth / 2, y1: baseY + direction * COURT_HOOP.backboardY, y2: baseY + direction * COURT_HOOP.backboardY, stroke: COURT_HOOP.backboardColor, "stroke-width": 0.5, "stroke-linecap": "round" }),
      createSvgElement("circle", { class: "court__rim court__rim--" + className, cx: 0, cy: baseY + direction * HOOP_Y_FEET, r: COURT_HOOP.rimRadius, fill: "none", stroke: COURT_HOOP.rimColor, "stroke-width": 0.5 }),
    );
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
  tokenCount += 1;
  const clipId = "court-jersey-" + tokenCount;
  const clip = createSvgElement("clipPath", { id: clipId });
  clip.append(createSvgElement("path", { class: "court__clip" }));
  group.append(clip);
  group.dataset.clip = clipId;
  group.append(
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
  group.append(number, name);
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
  ring.setAttribute("stroke", details.heat === 0 ? "none" : details.heat > 0 ? COURT_HEAT_COLORS.hot : COURT_HEAT_COLORS.cold);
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
function placeHuddle(entries, teamKey, offenseKey) {
  const center = { x: COURT_HUDDLE.centerX, y: toPictureY(COURT_BENCH[teamKey].y) };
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

// The bench itself: a bar under the seats of each team (as long as its roster needs).
function drawBenchBars(court, context) {
  const seats = context.rosters === undefined ? 0 : Math.max(context.rosters.home.length, context.rosters.away.length) - 5;
  const key = String(seats);
  if (court.benchKey === key) {
    return;
  }
  court.benchKey = key;
  const half = (Math.ceil(seats / 2) * COURT_BENCH.seatSpacingFeet) / 2;
  const bars = [];
  for (const teamKey of ["home", "away"]) {
    bars.push(createSvgElement("rect", { class: "court__bench", x: COURT_BENCH.seatX - COURT_BENCH.benchHalfWidthFeet, y: toPictureY(COURT_BENCH[teamKey].y) - half, width: 2 * COURT_BENCH.benchHalfWidthFeet, height: 2 * half, rx: 0.8, fill: COURT_BENCH.benchColor, opacity: 0.9 }));
  }
  court.benchGroup.replaceChildren(...bars);
}

// Where the three referees stand for a play with the ball at a point (feet): the lead near the baseline on the far side, the center on the near sideline
// level with the ball and a little below it, the trail behind the play. Spots in REFEREE_SPOTS.
export function getRefereePlaces(ball, maxY = COURT_LENGTH_FEET) {
  const side = ball[0] >= 0 ? 1 : -1;
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  return [
    { x: -side * REFEREE_SPOTS.leadX, y: clamp(ball[1] - REFEREE_SPOTS.leadBehind, REFEREE_SPOTS.leadMin, COURT_LENGTH_FEET - 8) },
    { x: side * REFEREE_SPOTS.centerX, y: clamp(ball[1] - REFEREE_SPOTS.centerBehind, REFEREE_SPOTS.centerMin, COURT_LENGTH_FEET - 6) },
    { x: -side * REFEREE_SPOTS.trailX, y: clamp(ball[1] + REFEREE_SPOTS.trailAhead, REFEREE_SPOTS.trailMin, maxY - 2) },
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
      if (!entry.defense || entry.fixed) {
        continue;
      }
      for (const other of entries) {
        if (other === entry || other.fixed) {
          continue;
        }
        let dx = (entry.place.x - other.place.x) / halfWidth;
        let dy = (entry.place.y - other.place.y) / halfHeight;
        let distance = Math.hypot(dx, dy);
        if (distance >= 1) {
          continue;
        }
        if (distance < 0.01) {
          dx = entry.id < other.id ? -1 : 1;
          dy = 0;
          distance = 1;
        }
        // Out to the edge of the ellipse (a defender against a defender: each takes half).
        const share = other.defense ? 0.5 : 1;
        const gap = (1 - distance) * share;
        entry.place = {
          x: Math.min(maxX, Math.max(minX, entry.place.x + (dx / distance) * gap * halfWidth)),
          y: entry.place.y + (dy / distance) * gap * halfHeight,
        };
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
const FULL_TOP = toPictureY(COURT_LENGTH_FEET) - COURT_TOP_ROOM_FEET;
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

// Draws the court for a frame into the container. A missing frame draws the empty court (or the jump ball, with context.tip). Returns how long the motion of the event takes (ms).
export function drawCourt(container, frame, context) {
  if (container._court === undefined) {
    const svg = createSvgElement("svg", {
      class: "court",
      viewBox: HALF_VIEWBOX,
      role: "img",
      "aria-label": "The court with the ten players, the benches and the referees",
    });
    const floor = createFloor(context.court);
    const benchGroup = createSvgElement("g", { class: "court__benches" });
    svg.append(floor, benchGroup, createFarCourtLines(COURT_LENGTH_FEET), createCourtLines());
    const ball = createBall();
    container._court = { svg, tokens: new Map(), ball, floor, benchGroup, benchKey: undefined, hoops: createHoops(), styleKey: undefined, ballAnimations: [], ballRest: undefined, lastPlaces: new Map(), tokenReset: [] };
    svg.append(container._court.hoops);
    container.replaceChildren(svg);
  }
  const court = container._court;
  // What was still moving from the picture before stops (the ball goes to where the new picture has it).
  stopMotion(court);
  // The court of the home team: another team's court replaces the floor and the color of the lines.
  const styleKey = JSON.stringify(context.court === undefined ? DEFAULT_COURT : context.court);
  if (court.styleKey !== styleKey) {
    const floor = createFloor(context.court);
    court.floor.replaceWith(floor);
    court.floor = floor;
    court.styleKey = styleKey;
    court.svg.style.setProperty("--court-lines", (context.court === undefined ? DEFAULT_COURT : context.court).lines);
  }
  drawBenchBars(court, context);
  const seen = new Set();
  const tip = frame === undefined && context.tip !== undefined ? context.tip : undefined;
  if (tip !== undefined) {
    frame = makeTipFrame(context);
  }
  let motionMs = 0;
  const full = frame !== undefined && frame.furthest !== undefined && frame.furthest > COURT_FULL_MIN_Y_FEET;
  court.svg.setAttribute("viewBox", full ? FULL_VIEWBOX : HALF_VIEWBOX);
  container.classList.toggle("game-court--full", full);
  if (frame !== undefined) {
    const offenseKey = context.sideOf(frame.ball);
    const defenseKey = offenseKey === "home" ? "away" : "home";
    // When the ball goes to the other team the picture is turned around (each possession is drawn toward its own basket): nobody slides across.
    const instant = court.offenseKey !== offenseKey;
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
    getRefereePlaces(holderPoint, full ? COURT_LENGTH_FEET : REFEREE_SPOTS.halfCourtMaxY).forEach(function (place, index) {
      const person = (context.referees || [])[index];
      if (person !== undefined) {
        entries.push({ id: "referee-" + person.id, place: { x: place.x, y: toPictureY(place.y) }, defense: true, referee: person });
      }
    });
    if (freeThrow) {
      placeFreeThrow(entries, event.playerId);
    }
    if (tip !== undefined) {
      placeTip(entries, tip);
    }
    // A stoppage with no picture of its own (a timeout, a substitution): drawn on the last picture of the play.
    const stoppage = context.stoppage;
    if (stoppage !== undefined && stoppage.type === "timeout") {
      placeHuddle(entries, stoppage.team, offenseKey);
    }
    if (stoppage !== undefined && stoppage.type === "substitution") {
      applySubstitution(entries, stoppage);
    }
    if (!freeThrow && tip === undefined && stoppage === undefined) {
      spreadFigures(entries);
    }
    // The benches and the coaches (Ola): whoever is not on the court sits on his team's bench.
    const onCourt = new Set(entries.filter((entry) => entry.referee === undefined).map((entry) => String(entry.id)));
    entries.push(...createBenchEntries(context, onCourt));
    // The one lower in the picture is drawn in front, so a figure never hides the face of the one below it.
    entries.sort((a, b) => a.place.y - b.place.y);
    for (const entry of entries) {
      seen.add(entry.id);
      let group = court.tokens.get(entry.id);
      if (group === undefined) {
        group = createToken(court.svg, entry.id);
        court.tokens.set(entry.id, group);
        group.style.transition = "none";
        // A new token appears where it is, without sliding in from the corner.
        setToken(group, entry.place, details(entry));
        group.getBoundingClientRect();
        group.style.transition = "";
      } else if (instant) {
        group.style.transition = "none";
        setToken(group, entry.place, details(entry));
        group.getBoundingClientRect();
        group.style.transition = "";
      } else {
        setToken(group, entry.place, details(entry));
      }
    }
    function details(entry) {
      if (entry.bench) {
        return {
          defense: true,
          bench: true,
          scale: COURT_BENCH.seatScale,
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
      court.svg.append(court.tokens.get(entry.id));
    }
    for (const entry of entries.filter((item) => !item.defense)) {
      court.svg.append(court.tokens.get(entry.id));
    }
    // The ball is with the player who has it in the picture as it is drawn (a huddle or a free throw moves him); at a jump ball it is in the middle.
    const ballId = freeThrow ? event.playerId : stoppage !== undefined && stoppage.type === "substitution" && String(stoppage.outId) === String(frame.ball) ? stoppage.inId : frame.ball;
    const places = new Map(entries.map((entry) => [String(entry.id), entry.place]));
    // At a jump ball the ball is with the player it is tapped to (the tip event's toId) or, with none, in the middle.
    const tapped = tip !== undefined && tip.event !== undefined && tip.event.toId !== undefined && tip.event.toId !== null ? places.get(String(tip.event.toId)) : undefined;
    const holderPlace = tip !== undefined && tapped === undefined
      ? { x: -COURT_BALL.offsetXFeet, y: toPictureY(COURT_TIP.centerY) - COURT_BALL.offsetYFeet }
      : tapped !== undefined ? tapped
      : places.get(String(ballId)) || { x: offensePoints[frame.ball][0], y: toPictureY(offensePoints[frame.ball][1]) };
    if (instant) {
      court.ball.style.transition = "none";
    }
    court.ball.style.transform = "translate(" + (holderPlace.x + COURT_BALL.offsetXFeet) + "px, " + (holderPlace.y + COURT_BALL.offsetYFeet) + "px)";
    court.svg.append(court.ball);
    if (instant) {
      court.ball.getBoundingClientRect();
      court.ball.style.transition = "";
    }
    // The ball and the players in motion for the event that is shown (only when the court moves on by one event, see drawCourtView).
    court.ballRest = { x: holderPlace.x + COURT_BALL.offsetXFeet, y: holderPlace.y + COURT_BALL.offsetYFeet };
    const motionEvent = tip !== undefined ? tip.event : context.event;
    if (context.animate === true && motionEvent !== undefined) {
      motionMs = getMotionMs(motionEvent);
      const motion = {
        places,
        previous: instant || tip !== undefined || stoppage !== undefined ? undefined : court.lastPlaces,
        rest: (id) => (places.has(String(id)) ? { x: places.get(String(id)).x + COURT_BALL.offsetXFeet, y: places.get(String(id)).y + COURT_BALL.offsetYFeet } : court.ballRest),
        hoop: { x: 0, y: toPictureY(HOOP_Y_FEET) },
        center: { x: 0, y: toPictureY(COURT_TIP.centerY) },
        refereePlaces: entries.filter((entry) => entry.referee !== undefined && String(entry.id).startsWith("referee-")).map((entry) => entry.place),
        rimElement: court.hoops.querySelector(".court__rim--near"),
      };
      playEventMotion(court, motionEvent, motion);
      // The events that share this picture (the engine takes one picture for several events): their drives, cuts and screens are what moved the players since the last picture.
      for (const other of tip === undefined ? context.groupEvents || [] : []) {
        if (other !== motionEvent && isMoveEvent(other)) {
          motionMs = Math.max(motionMs, getMotionMs(other));
          playEventMotion(court, other, motion);
        }
      }
    }
    court.lastPlaces = places;
  }
  for (const [id, group] of court.tokens) {
    if (!seen.has(id)) {
      group.remove();
      court.tokens.delete(id);
    }
  }
  if (frame === undefined) {
    court.ball.remove();
  }
  return motionMs;
}
