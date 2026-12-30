import { OUTLINE, stroke } from "./avatarParts.js";
import { PATTERN_PARTS, nextBodyId } from "./avatarBody.js";
import { BODY_SHAPES, BOX_CORNER_RADIUS, FIGURE_SCALE, FIGURE_UNKNOWN_HEIGHT_CM, FIGURE_PIVOT_Y, FIGURE_PIVOT_Y_SEATED, ROUND_FIGURE } from "../../data/player/bodyShapeConfig.js";

// The round figure (Ola, 25 Dec): a round body in the kit colours with the shorts as the lower part of the body, big round hands that float beside it and
// the shoes in front of it. No arms, legs or neck. The numbers are in data/player/bodyShapeConfig.js. The old figure is in archive/avatar-v1/.

// Where the top edge of each shoe sprite is (the sprite's own coordinates, measured), so the shoes can be set a fixed gap below the shorts.
const SHOE_TOP = { highTop: -22, lowTop: -12, chunky: -26, strap: -18, runner: -12, slide: -10, canvas: -12, wingHigh: -28, platform: -14, velcro: -20, sock: -23, spike: -22, stripe: -22, toeCap: -20 };
const SHOE_TOP_DEFAULT = -20;

function round(value) {
  return Math.round(value * 10) / 10;
}
function point(...values) {
  return values.map(round).join(",");
}

// The outline of a shape, drawn in the figure's own coordinates (the middle is x = 0).
export function getBodyPath(shapeName) {
  const { kind, w, H, T } = BODY_SHAPES[shapeName];
  const P = point;
  switch (kind) {
    case "pill":
      return "M" + -w + "," + (T + w) + " A" + w + "," + w + " 0 0 1 " + w + "," + (T + w) + " V" + (T + H - w) + " A" + w + "," + w + " 0 0 1 " + -w + "," + (T + H - w) + " Z";
    case "ball":
      return "M" + -w + "," + (T + H / 2) + " A" + w + "," + H / 2 + " 0 1 1 " + w + "," + (T + H / 2) + " A" + w + "," + H / 2 + " 0 1 1 " + -w + "," + (T + H / 2) + " Z";
    case "spindle":
      return "M0," + T + " C" + P(0.7 * w, T - 2, w, T + 0.18 * H, w, T + 0.42 * H) + " C" + P(w, T + 0.7 * H, 0.7 * w, T + H, 0.4 * w, T + H) + " L" + P(-0.4 * w, T + H) + " C" + P(-0.7 * w, T + H, -w, T + 0.7 * H, -w, T + 0.42 * H) + " C" + P(-w, T + 0.18 * H, -0.7 * w, T - 2, 0, T) + "Z";
    case "skittle":
      return "M0," + T + " C" + P(0.45 * w, T - 2, 0.7 * w, T + 0.15 * H, 0.72 * w, T + 0.4 * H) + " C" + P(0.74 * w, T + 0.6 * H, w, T + 0.6 * H, w, T + 0.8 * H) + " C" + P(w, T + 1.1 * H, -w, T + 1.1 * H, -w, T + 0.8 * H) + " C" + P(-w, T + 0.6 * H, -0.74 * w, T + 0.6 * H, -0.72 * w, T + 0.4 * H) + " C" + P(-0.7 * w, T + 0.15 * H, -0.45 * w, T - 2, 0, T) + "Z";
    case "dome":
      return "M" + -w + "," + (T + H - 10) + " Q" + -w + "," + (T + H) + " " + (-w + 10) + "," + (T + H) + " H" + (w - 10) + " Q" + w + "," + (T + H) + " " + w + "," + (T + H - 10) + " V" + round(T + 0.45 * H) + " C" + P(w, T + 0.12 * H, 0.6 * w, T - 2, 0, T) + " C" + P(-0.6 * w, T - 2, -w, T + 0.12 * H, -w, T + 0.45 * H) + " Z";
    case "aline":
      return "M" + P(-0.78 * w, T) + " Q" + P(0, T - 5, 0.78 * w, T) + " L" + P(w, T + H - 14) + " Q" + P(w + 1, T + H, w - 14, T + H) + " H" + round(-w + 14) + " Q" + P(-w - 1, T + H, -w, T + H - 14) + " Z";
    case "bell":
      return "M0," + T + " C" + P(0.6 * w, T - 2, 0.98 * w, T + 0.12 * H, w, T + 0.4 * H) + " C" + P(w, T + 0.8 * H, 0.95 * w, T + H, 0.72 * w, T + H) + " L" + P(-0.72 * w, T + H) + " C" + P(-0.95 * w, T + H, -w, T + 0.8 * H, -w, T + 0.4 * H) + " C" + P(-0.98 * w, T + 0.12 * H, -0.6 * w, T - 2, 0, T) + "Z";
    case "invertedEgg":
      return "M0," + T + " C" + P(1.15 * w, T - 2, 1.2 * w, T + 0.3 * H, 0.8 * w, T + 0.65 * H) + " C" + P(0.62 * w, T + 0.9 * H, 0.55 * w, T + H, 0.35 * w, T + H) + " L" + P(-0.35 * w, T + H) + " C" + P(-0.55 * w, T + H, -0.62 * w, T + 0.9 * H, -0.8 * w, T + 0.65 * H) + " C" + P(-1.2 * w, T + 0.3 * H, -1.15 * w, T - 2, 0, T) + "Z";
    case "box": {
      const r = BOX_CORNER_RADIUS;
      return "M" + (-w + r) + "," + T + " H" + (w - r) + " Q" + w + "," + T + " " + w + "," + (T + r) + " V" + (T + H - r) + " Q" + w + "," + (T + H) + " " + (w - r) + "," + (T + H) + " H" + (-w + r) + " Q" + -w + "," + (T + H) + " " + -w + "," + (T + H - r) + " V" + (T + r) + " Q" + -w + "," + T + " " + (-w + r) + "," + T + " Z";
    }
    case "peanut":
      return "M0," + T + " C" + P(0.75 * w, T - 2, 0.95 * w, T + 0.2 * H, 0.65 * w, T + 0.48 * H) + " C" + P(0.5 * w, T + 0.6 * H, 1.0 * w, T + 0.65 * H, 0.95 * w, T + 0.82 * H) + " C" + P(0.9 * w, T + 1.08 * H, -0.9 * w, T + 1.08 * H, -0.95 * w, T + 0.82 * H) + " C" + P(-1.0 * w, T + 0.65 * H, -0.5 * w, T + 0.6 * H, -0.65 * w, T + 0.48 * H) + " C" + P(-0.95 * w, T + 0.2 * H, -0.75 * w, T - 2, 0, T) + "Z";
    case "teardrop":
      return "M0," + T + " C" + P(0.55 * w, T - 2, 0.9 * w, T + 0.2 * H, w, T + 0.52 * H) + " C" + P(w, T + 1.2 * H, -w, T + 1.2 * H, -w, T + 0.52 * H) + " C" + P(-0.9 * w, T + 0.2 * H, -0.55 * w, T - 2, 0, T) + "Z";
    default:
      // egg (also the wide pear): widest at the middle, round below.
      return "M0," + T + " C" + P(0.75 * w, T - 2, w, T + 0.18 * H, w, T + 0.5 * H) + " C" + P(w, T + 1.17 * H, -w, T + 1.17 * H, -w, T + 0.5 * H) + " C" + P(-w, T + 0.18 * H, -0.75 * w, T - 2, 0, T) + "Z";
  }
}

// The body: the jersey (with its pattern), the shorts below a curved seam, a shade on the right side and the number.
export function drawRoundBody(shapeName, kit, number) {
  const id = nextBodyId();
  const { w, H, T, seam: seamShare, numY } = BODY_SHAPES[shapeName];
  const path = getBodyPath(shapeName);
  const pattern = PATTERN_PARTS[kit.pattern] === undefined ? "" : PATTERN_PARTS[kit.pattern](kit.trim);
  const seam = round(T + seamShare * H);
  const e = round(w * 1.3 + 12);
  const band =
    '<path d="M' + -e + "," + seam + " Q0," + (seam + 12) + " " + e + "," + seam + " V" + round(T + 1.3 * H) + " H" + -e + 'Z" fill="' + kit.shorts + '"/>' +
    '<path d="M' + -e + "," + seam + " Q0," + (seam + 12) + " " + e + "," + seam + '" fill="none" stroke="' + OUTLINE + '" stroke-width="3"/>';
  const shade = '<rect x="' + round(w * 0.4) + '" y="40" width="70" height="150" fill="#000" opacity="0.16"/>';
  return (
    '<clipPath id="' + id + '"><path d="' + path + '"/></clipPath>' +
    '<path d="' + path + '" fill="' + kit.jersey + '" ' + stroke(5) + '/><g clip-path="url(#' + id + ')">' + pattern + band + shade + "</g>" +
    '<text x="0" y="' + round(T + numY * H + 2) + '" text-anchor="middle" font-size="24" font-weight="500" fill="' + kit.numberColor + '" font-family="sans-serif">' + Math.round(number) + "</text>"
  );
}

// Both shoes, in front of the body, the top edge a fixed gap below the shorts. shoe is the entry of SHOE_PARTS.
export function drawRoundShoes(shapeName, shoeStyle, shoe, colors, skin) {
  const { H, T } = BODY_SHAPES[shapeName];
  const scale = shoe.low ? ROUND_FIGURE.shoeScaleLow : ROUND_FIGURE.shoeScaleHigh;
  const top = SHOE_TOP[shoeStyle] === undefined ? SHOE_TOP_DEFAULT : SHOE_TOP[shoeStyle];
  const y = round(T + H + ROUND_FIGURE.shoeTopBelowBody - top * scale);
  const x = ROUND_FIGURE.shoeOffsetX;
  return (
    '<g class="shoe" transform="translate(' + -x + "," + y + ") scale(" + -scale + "," + scale + ')">' + shoe.draw(colors, skin) + "</g>" +
    '<g class="shoe" transform="translate(' + x + "," + y + ") scale(" + scale + "," + scale + ')">' + shoe.draw(colors, skin) + "</g>"
  );
}

// A hand: a big round palm with a small thumb. (x, y) is where the old arm ended; the hand floats a little further out (but never out of the picture) and, when low, a little higher.
export function drawRoundHand(skin, x, y, flip) {
  const S = ROUND_FIGURE.handScale;
  const xx = Math.sign(x) * Math.min(Math.abs(x) + ROUND_FIGURE.handOutward, ROUND_FIGURE.handMaxX);
  const yy = y > 60 ? y - ROUND_FIGURE.handRaise : y;
  return (
    '<g transform="translate(' + xx + "," + yy + ") scale(" + flip * S + "," + S + ')">' +
    '<circle r="14" fill="' + skin + '" ' + stroke(3.6) + "/></g>"
  );
}

// How far wide shapes push the hands out so they do not sit inside the body (the hands were made for a half width of 46).
export function getHandSpread(shapeName) {
  return Math.max(0, BODY_SHAPES[shapeName].w - 46);
}

// The scale of the whole figure from the player's height in centimetres (an average player when it is not known): FIGURE_SCALE.atMin to atMax.
export function getFigureScale(heightCm) {
  const cm = heightCm === undefined ? FIGURE_UNKNOWN_HEIGHT_CM : heightCm;
  const share = Math.max(0, Math.min(1, (cm - FIGURE_SCALE.minCm) / (FIGURE_SCALE.maxCm - FIGURE_SCALE.minCm)));
  return Math.round((FIGURE_SCALE.atMin + share * (FIGURE_SCALE.atMax - FIGURE_SCALE.atMin)) * 1000) / 1000;
}

// Wraps the figure so it is drawn at the scale of its height, standing on the same baseline as every other figure. The picture is made for the tallest.
export function scaleFigure(markup, heightCm, seated) {
  const scale = Math.round((getFigureScale(heightCm) / FIGURE_SCALE.atMax) * 1000) / 1000;
  const pivot = seated ? FIGURE_PIVOT_Y_SEATED : FIGURE_PIVOT_Y;
  return '<g transform="translate(0,' + pivot + ") scale(" + scale + ") translate(0," + -pivot + ')">' + markup + "</g>";
}

// The towel over the shoulder (card only), moved so it hangs off the shoulder edge and does not cover the number.
export function drawRoundTowel(towel, drawTowel) {
  const markup = drawTowel(towel);
  return markup === "" ? "" : '<g transform="translate(' + ROUND_FIGURE.towelShiftX + "," + ROUND_FIGURE.towelShiftY + ')">' + markup + "</g>";
}

// A body in an outfit (coaches, referees, commentators): the base colour, the lower part (trousers) below the seam, and details drawn inside the body by
// details(T, H, w, seam), which returns svg for the top half. Same shapes and sizes as the players'.
export function drawRoundOutfitBody(shapeName, base, lower, details) {
  const id = nextBodyId();
  const { w, H, T, seam: seamShare } = BODY_SHAPES[shapeName];
  const path = getBodyPath(shapeName);
  const seam = round(T + seamShare * H);
  const e = round(w * 1.3 + 12);
  const band =
    '<path d="M' + -e + "," + seam + " Q0," + (seam + 12) + " " + e + "," + seam + " V" + round(T + 1.3 * H) + " H" + -e + 'Z" fill="' + lower + '"/>' +
    '<path d="M' + -e + "," + seam + " Q0," + (seam + 12) + " " + e + "," + seam + '" fill="none" stroke="' + OUTLINE + '" stroke-width="3"/>';
  const shade = '<rect x="' + round(w * 0.4) + '" y="40" width="70" height="150" fill="#000" opacity="0.16"/>';
  return (
    '<clipPath id="' + id + '"><path d="' + path + '"/></clipPath>' +
    '<path d="' + path + '" fill="' + base + '" ' + stroke(5) + '/><g clip-path="url(#' + id + ')">' + details(T, H, w, seam) + band + shade + "</g>"
  );
}

// A hand of a pose at an exact place (no outward move, no raise): variant is one of the kinds of ROUND_POSES, rot a turn in degrees, flip -1 mirrors it.
export function drawRoundHandAt(skin, x, y, flip, variant, rot) {
  const S = ROUND_FIGURE.handScale;
  // Hands are plain round balls (Ola, 25 Dec: no fingers). Only the thumbs up and thumbs down show a thumb nub and two creases.
  const ball = (rx, ry) => '<ellipse rx="' + rx + '" ry="' + ry + '" fill="' + skin + '" ' + stroke(3.6) + "/>";
  const crease = (d) => '<path d="' + d + '" fill="none" stroke="' + OUTLINE + '" stroke-width="2" stroke-linecap="round" opacity="0.5"/>';
  let behind = "";
  let palm = ball(14, 14);
  let front = "";
  if (variant === "thumbsUp") {
    behind = '<ellipse cx="-2" cy="-15" rx="7.5" ry="9" transform="rotate(-6 -2 -15)" fill="' + skin + '" ' + stroke(3.2) + "/>";
    front = crease("M3,-2 h8 M3,5 h8");
  } else if (variant === "thumbsDown") {
    behind = '<ellipse cx="-2" cy="15" rx="7.5" ry="9" transform="rotate(6 -2 15)" fill="' + skin + '" ' + stroke(3.2) + "/>";
    front = crease("M3,-5 h8 M3,2 h8");
  } else if (variant === "flat") {
    palm = ball(20, 11);
  }
  return '<g class="shoe" transform="translate(' + x + "," + y + ") rotate(" + rot * -flip + ") scale(" + flip * S + "," + S + ')">' + behind + palm + front + "</g>";
}

// The hands of a round pose: { back, front } markups (the front ones go over the head). A side the pose leaves out hangs down as when standing.
export function drawRoundPoseHands(skin, pose, spread) {
  let back = "";
  let front = "";
  for (const [side, flip] of [["left", 1], ["right", -1]]) {
    const hand = pose[side];
    const markup = hand === undefined ? drawRoundHand(skin, flip * -1 * (48 + spread), 108, flip) : drawRoundHandAt(skin, hand.x, hand.y, flip, hand.variant, hand.rot);
    if (hand !== undefined && hand.front === true) {
      front += markup;
    } else {
      back += markup;
    }
  }
  return { back: back, front: front };
}
