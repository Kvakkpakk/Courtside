import { SKIN_TONES, SIDE_KITS } from "../../data/player/avatarConfig.js";
import { HAIR_PARTS, AGED_HAIR_PARTS, HAIR_BACK_PARTS } from "./avatarHair.js";
import { getAgedLook } from "./aging.js";
import { drawJersey, drawShorts, drawArmGear, drawTowel, armPath, BUILD_PARTS } from "./avatarBody.js";
import { EAR_PARTS, drawEarrings, drawFacialHair, drawMarks, drawEyewear, drawMouthguard } from "./avatarFace.js";
import { OUTLINE, stroke, EYE_PARTS, MOUTH_PARTS, HEADWEAR_PARTS, WRISTBAND_PARTS, SHOE_PARTS, FACE_SHAPE_PARTS, getHeadPath } from "./avatarParts.js";
import { drawBrows, EXPRESSION_PARTS, EXPRESSION_EYES, EXPRESSION_MOUTHS, getHeat } from "./avatarExpressions.js";

// The card avatar (Ola's design): a big head with a thick outline, a small torso, short thick limbs, hands with fingers and big shoes.
// Every part has its own outline. It is drawn as SVG from the recipe in player.look (js/generation/look.js), with the parts of avatarParts.js.

const DEFAULT_HAIR_TIE = "#1d1d1d";

// The eyes and mouth of a face: the player's own, unless the expression has its own. A set jaw shows the mouthguard, if the player has one.
function drawFace(look, expression) {
  const pose = EXPRESSION_PARTS[expression];
  const eyes = pose.eyes === null ? EYE_PARTS[look.eyes] : EXPRESSION_EYES[pose.eyes];
  let mouth = pose.mouth === null ? MOUTH_PARTS[look.mouth][pose.flatMouth ? "intense" : "neutral"] : EXPRESSION_MOUTHS[pose.mouth];
  if (pose.guard && look.mouthguard !== undefined && look.mouthguard !== null) {
    mouth = drawMouthguard(look.mouthguard);
  }
  return eyes(-24, -1) + eyes(24, 1) + drawBrows(look.brows, expression) + mouth;
}

// Every avatar on a page needs its own clip path id.
let avatarCount = 0;

export function drawHead(look, expression, heat) {
  const tone = SKIN_TONES.find(function (entry) {
    return entry.id === look.skin;
  });
  const shape = FACE_SHAPE_PARTS[look.faceShape];
  const head = getHeadPath(look.faceShape);
  avatarCount += 1;
  const clipId = "avatar-head-" + avatarCount;
  const warmth = getHeat(heat);
  const tint = warmth.tint === null ? "" : '<rect x="-80" y="-80" width="160" height="160" fill="' + warmth.tint.color + '" opacity="' + warmth.tint.opacity + '"/>';
  const shade = '<clipPath id="' + clipId + '"><path d="' + head + '"/></clipPath><g clip-path="url(#' + clipId + ')"><path d="M34,-80 C46,-30 44,12 18,70 H90 V-80Z" fill="' + tone.shade + '" opacity="0.5"/>' + tint + "</g>";
  const tieColor = look.hairTie === null || look.hairTie === undefined ? DEFAULT_HAIR_TIE : look.hairTie;
  const wear = look.headwear === null ? null : HEADWEAR_PARTS[look.headwear.part];
  const band = wear === null ? "" : wear.draw(look.headwear.color);
  const hairFront = wear !== null && wear.covers ? "" : (HAIR_PARTS[look.hairStyle] === undefined ? AGED_HAIR_PARTS[look.hairStyle] : HAIR_PARTS[look.hairStyle])(look.hairColor, tieColor);
  const hairBack = HAIR_BACK_PARTS[look.hairStyle] === undefined ? "" : HAIR_BACK_PARTS[look.hairStyle](look.hairColor, tieColor);
  const ears = look.ears === undefined ? "" : EAR_PARTS[look.ears](tone);
  const marks = look.marks === undefined ? "" : drawMarks(look.marks, tone);
  const facialHair = look.facialHair === undefined ? "" : drawFacialHair(look.facialHair, tone);
  const eyewear = look.eyewear === undefined ? "" : drawEyewear(look.eyewear);
  const earrings = look.earrings === undefined ? "" : drawEarrings(look.earrings);
  return (
    '<g transform="scale(' + shape.scaleX + ',1)">' + warmth.behind + hairBack + ears + '<path d="' + head + '" fill="' + tone.skin + '" ' + stroke(5) + "/>" + shade + warmth.cheeks + marks + facialHair +
    hairFront + band + drawFace(look, expression) + eyewear + earrings + warmth.front + "</g>"
  );
}

export function drawHand(skin, x, y, flip) {
  return (
    '<g transform="translate(' + x + "," + y + ") scale(" + flip + ',1)">' +
    '<ellipse cx="-8" cy="-5" rx="5.5" ry="8" transform="rotate(-30 -8 -5)" fill="' + skin + '" ' + stroke(4) + "/>" +
    '<ellipse rx="12" ry="10.5" fill="' + skin + '" ' + stroke(4.5) + "/>" +
    '<ellipse cx="-8" cy="-5" rx="3" ry="5" transform="rotate(-30 -8 -5)" fill="' + skin + '"/>' +
    '<path d="M-2,-7 q6,1 9,6 M1,-2 q5,1 8,4 M3,2 q4,1 5,4" fill="none" stroke="' + OUTLINE + '" stroke-width="2.4" stroke-linecap="round"/></g>'
  );
}

function drawArm(skin, path) {
  return '<path d="' + path + '" fill="none" stroke="' + OUTLINE + '" stroke-width="25" stroke-linecap="round"/><path d="' + path + '" fill="none" stroke="' + skin + '" stroke-width="15" stroke-linecap="round"/>';
}

function drawBall() {
  return (
    '<g transform="translate(0,104)"><circle r="26" fill="#f58a38" stroke="' + OUTLINE + '" stroke-width="4.5"/>' +
    '<path d="M-26,0 H26 M0,-26 V26" stroke="' + OUTLINE + '" stroke-width="2.8"/>' +
    '<path d="M-19,-18 q12,18 0,36 M19,-18 q-12,18 0,36" fill="none" stroke="' + OUTLINE + '" stroke-width="2.8"/>' +
    '<path d="M-16,-20 q10,-6 21,-6" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.35"/></g>'
  );
}

// options.kit: { jersey, shorts, trim, pattern, numberColor } (default: SIDE_KITS[options.side], "home" if neither is given),
// options.expression: "neutral" or "intense" (default: the look's own default), options.pose: "stand" or "hold" (holding the ball),
// options.number: the jersey number (default: the look's), options.towel: false hides the towel (the court tokens do),
// options.heat: -2 (frozen) to 2 (on fire), default 0, options.age: the age to draw (grey hair and a receding hairline come with age).
export function createAvatarSvg(baseLook, options = {}) {
  const look = getAgedLook(baseLook, options.age);
  const skin = SKIN_TONES.find(function (tone) {
    return tone.id === look.skin;
  }).skin;
  const kit = options.kit !== undefined ? options.kit : SIDE_KITS[options.side === undefined ? "home" : options.side];
  const expression = options.expression !== undefined && EXPRESSION_PARTS[options.expression] !== undefined ? options.expression : look.intenseDefault ? "intense" : "neutral";
  const hold = options.pose === "hold";
  const pose = hold ? "hold" : "stand";
  const number = options.number === undefined ? look.number : options.number;
  const shoe = SHOE_PARTS[look.shoeStyle];
  const shoeColors = look.shoeColors;
  const build = BUILD_PARTS[look.build === undefined ? "average" : look.build];
  const dx = (build.torso - 1) * 34;

  let shins = "";
  if (shoe.low) {
    shins = '<path d="M-27,136 H-11 V160 H-27Z" fill="' + skin + '" ' + stroke(4.5) + '/><path d="M11,136 H27 V160 H11Z" fill="' + skin + '" ' + stroke(4.5) + "/>";
  }
  const shoes =
    '<g transform="translate(-19,164) scale(-1.15,1.15)">' + shoe.draw(shoeColors, skin) + "</g>" +
    '<g transform="translate(19,164) scale(1.15,1.15)">' + shoe.draw(shoeColors, skin) + "</g>";

  const leftArm = armPath(pose, -1, dx);
  const rightArm = armPath(pose, 1, dx);
  const arms = drawArm(skin, leftArm) + drawArm(skin, rightArm) + drawArmGear(look, kit, pose, dx);
  const handShift = hold ? dx * 0.3 : dx;
  const hands = hold
    ? drawHand(skin, -24 - handShift, 106, 1) + drawHand(skin, 24 + handShift, 106, -1)
    : drawHand(skin, -48 - handShift, 108, 1) + drawHand(skin, 48 + handShift, 108, -1);
  let wristbands = "";
  if (look.wristband !== null) {
    wristbands = hold
      ? WRISTBAND_PARTS.band(look.wristband, -35 - handShift, 103, -57) + WRISTBAND_PARTS.band(look.wristband, 35 + handShift, 103, 57)
      : WRISTBAND_PARTS.band(look.wristband, -48 - handShift, 94, 0) + WRISTBAND_PARTS.band(look.wristband, 48 + handShift, 94, 0);
  }
  const towel = options.towel === false ? "" : drawTowel(look.towel);

  // Seated (the bench): head to waist only, the legs and the shadow left out.
  const seated = options.seated === true;
  return (
    '<svg class="avatar" viewBox="' + (seated ? "-92 -108 184 218" : "-92 -108 184 300") + '" role="img" aria-label="Player portrait">' +
    (seated ? "" : '<ellipse cy="180" rx="66" ry="8" fill="' + OUTLINE + '" opacity="0.2"/>' + drawShorts(kit, build) + shins + shoes) + drawJersey(look, kit, build, number) + arms + wristbands + towel + (hold ? drawBall() : "") + hands + drawHead(look, expression, options.heat) +
    "</svg>"
  );
}

export function createAvatarElement(look, options) {
  const template = document.createElement("template");
  template.innerHTML = createAvatarSvg(look, options);
  return template.content.firstElementChild;
}

// Only the head (hair, headwear, face, facial hair, eyewear, heat tint), for the court tokens. options: age, expression, heat as in createAvatarSvg.
// Returns the inside of an svg (a group) to be put in an svg with the viewBox AVATAR_HEAD_VIEWBOX.
export const AVATAR_HEAD_VIEWBOX = "-85 -105 170 170";

export function createAvatarHeadMarkup(baseLook, options = {}) {
  const look = getAgedLook(baseLook, options.age);
  const expression = options.expression !== undefined && EXPRESSION_PARTS[options.expression] !== undefined ? options.expression : look.intenseDefault ? "intense" : "neutral";
  return drawHead(look, expression, options.heat);
}
