import { zones } from "../../data/match/zones.js";
import { createCourtLines, createFarCourtLines, createSvgElement, toPictureY } from "../match/setDiagram.js";
import { DIAGRAM_MIN_X_FEET, DIAGRAM_WIDTH_FEET, DIAGRAM_HEIGHT_FEET } from "../../data/match/diagramConfig.js";
import { createAvatarHeadMarkup, AVATAR_HEAD_VIEWBOX } from "../shared/avatar.js";
import { COURT_TOKEN, COURT_HEAD, COURT_HEAT_COLORS, COURT_TOP_ROOM_FEET, COURT_LENGTH_FEET, COURT_FULL_MIN_Y_FEET, COURT_BALL, COURT_DEFENDER_MIN_DRAW_FEET } from "../../data/match/courtViewConfig.js";

// The court view (Ola): the half court with a token for each of the ten players, from the frame of an event (see makeFrame in possession.js).
// The tokens are the simplified second avatar: a disc in the kit's jersey color with the jersey number. Offense and defense wear their own kits (the
// two kits are never too alike, see chooseMatchKits); a defender has a dashed outline, so the two sides are also easy to tell apart without color.
// The court is drawn once and then updated: a token keeps its element and slides to its new place (a CSS transition on the transform), so a cut,
// a roll or a pop is seen as a move. A small head (skin and hair color) sits on top of each token, and a hot or cold player has a colored ring.
// context: { sideOf(id), kits: { home, away }, getNumber(id), getLastName(id), getLook(id), getHeat(id), actorId }.

export function createToken(svg, id) {
  const group = createSvgElement("g", { class: "court__token" });
  group.append(
    createSvgElement("circle", { class: "court__ring", cx: 0, cy: 0, r: COURT_TOKEN.radiusFeet + COURT_TOKEN.ringGapFeet }),
    createSvgElement("ellipse", { class: "court__shadow" }),
    createSvgElement("ellipse", { class: "court__sole court__sole--left" }),
    createSvgElement("ellipse", { class: "court__sole court__sole--right" }),
    createSvgElement("ellipse", { class: "court__shoe court__shoe--left" }),
    createSvgElement("ellipse", { class: "court__shoe court__shoe--right" }),
    createSvgElement("path", { class: "court__body", "stroke-width": COURT_TOKEN.strokeFeet, "stroke-linejoin": "round" }),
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
  group.setAttribute("class", "court__token " + (defense ? "court__token--defense" : "court__token--offense") + (details.actor ? " court__token--actor" : ""));
  group.style.transform = "translate(" + place.x + "px, " + place.y + "px)";
  const body = group.querySelector(".court__body");
  // A little figure (Ola): the head on top, a jersey with the number, and two shoes below it. The torso is as wide as the token and a bit shorter.
  const half = radius * 0.9;
  const top = -radius * 0.55;
  const bottom = radius * 0.85;
  const corner = radius * 0.35;
  body.setAttribute("d", "M" + (-half) + "," + top + " H" + half + " V" + (bottom - corner) + " Q" + half + "," + bottom + " " + (half - corner) + "," + bottom + " H" + (-half + corner) + " Q" + (-half) + "," + bottom + " " + (-half) + "," + (bottom - corner) + "Z");
  body.setAttribute("fill", details.kit.jersey);
  const shadow = group.querySelector(".court__shadow");
  shadow.setAttribute("cy", bottom + radius * 0.3);
  shadow.setAttribute("rx", radius * 1.1);
  shadow.setAttribute("ry", radius * 0.3);
  for (const [side, x] of [["left", -1], ["right", 1]]) {
    const shoe = group.querySelector(".court__shoe--" + side);
    shoe.setAttribute("cx", x * half * 0.45);
    shoe.setAttribute("cy", bottom + radius * 0.14);
    shoe.setAttribute("rx", radius * 0.34);
    shoe.setAttribute("ry", radius * 0.2);
    // The player's own shoes: the color of the upper on top, the sole under it.
    const colors = details.look.shoeColors;
    shoe.setAttribute("fill", colors.upper);
    shoe.setAttribute("stroke", "#1f1b3a");
    const sole = group.querySelector(".court__sole--" + side);
    sole.setAttribute("cx", x * half * 0.45);
    sole.setAttribute("cy", bottom + radius * 0.14 + radius * 0.12);
    sole.setAttribute("rx", radius * 0.34);
    sole.setAttribute("ry", radius * 0.17);
    sole.setAttribute("fill", colors.sole);
    sole.setAttribute("stroke", "#1f1b3a");
    sole.setAttribute("stroke-width", COURT_TOKEN.strokeFeet * 0.8);
    shoe.setAttribute("stroke-width", COURT_TOKEN.strokeFeet * 0.8);
  }
  body.setAttribute("stroke", details.kit.trim);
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
  number.setAttribute("y", radius * 0.2);
  number.style.fontSize = radius * 0.8 + "px";
  number.setAttribute("fill", details.kit.numberColor);
  const name = group.querySelector(".court__name");
  name.setAttribute("y", headY - size / 2 - COURT_TOKEN.labelGapFeet);
  name.textContent = details.label === undefined ? "" : details.label;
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
      const length = Math.hypot(directionX, directionY) || 1;
      directionX /= length;
      directionY /= length;
      x = man.x + directionX * COURT_DEFENDER_MIN_DRAW_FEET;
      y = man.y + directionY * COURT_DEFENDER_MIN_DRAW_FEET;
    }
  }
  return { x, y: toPictureY(y) };
}

// Room above the half court for the heads of the players at the top. The full court shows the whole length (the players of a frame that is
// further out than COURT_FULL_MIN_Y_FEET from the baseline, see courtPhase.js).
export const HALF_VIEWBOX = [DIAGRAM_MIN_X_FEET, -COURT_TOP_ROOM_FEET, DIAGRAM_WIDTH_FEET, DIAGRAM_HEIGHT_FEET + COURT_TOP_ROOM_FEET].join(" ");
const FULL_TOP = toPictureY(COURT_LENGTH_FEET) - COURT_TOP_ROOM_FEET;
const FULL_VIEWBOX = [DIAGRAM_MIN_X_FEET, FULL_TOP, DIAGRAM_WIDTH_FEET, DIAGRAM_HEIGHT_FEET - FULL_TOP].join(" ");

// Draws the court for a frame into the container. A missing frame draws the empty court.
export function drawCourt(container, frame, context) {
  if (container._court === undefined) {
    const svg = createSvgElement("svg", {
      class: "court",
      viewBox: HALF_VIEWBOX,
      role: "img",
      "aria-label": "The half court with the ten players",
    });
    svg.append(createFarCourtLines(COURT_LENGTH_FEET), createCourtLines());
    const ball = createSvgElement("circle", { class: "court__ball", r: COURT_BALL.radiusFeet });
    container._court = { svg, tokens: new Map(), ball };
    container.replaceChildren(svg);
  }
  const court = container._court;
  const seen = new Set();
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
      return {
        defense: entry.defense,
        kit: context.kits[entry.defense ? defenseKey : offenseKey],
        number: context.getNumber(entry.id),
        look: context.getLook(entry.id),
        heat: context.getHeat(entry.id),
        expression: context.getExpression(entry.id),
        age: context.getAge(entry.id),
        actor: entry.id === context.actorId,
        label: entry.defense ? undefined : context.getLastName(entry.id),
      };
    }
    // Defenders under the offense, the ball on top: the order of the elements in the picture.
    for (const entry of entries.filter((item) => item.defense)) {
      court.svg.append(court.tokens.get(entry.id));
    }
    for (const entry of entries.filter((item) => !item.defense)) {
      court.svg.append(court.tokens.get(entry.id));
    }
    const holder = offensePoints[frame.ball];
    if (instant) {
      court.ball.style.transition = "none";
    }
    court.ball.style.transform = "translate(" + (holder[0] + COURT_BALL.offsetXFeet) + "px, " + (toPictureY(holder[1]) + COURT_BALL.offsetYFeet) + "px)";
    court.svg.append(court.ball);
    if (instant) {
      court.ball.getBoundingClientRect();
      court.ball.style.transition = "";
    }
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
}
