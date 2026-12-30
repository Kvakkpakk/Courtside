import { SKIN_TONES, SIDE_KITS } from "../../data/player/avatarConfig.js";
import { HAIR_PARTS, AGED_HAIR_PARTS, HAIR_BACK_PARTS } from "./avatarHair.js";
import { getAgedLook } from "./aging.js";
import { drawJersey, drawShorts, drawArmGear, drawTowel, armPath, getHandSpot, EXTRA_ARM_POSES, BUILD_PARTS } from "./avatarBody.js";
import { EAR_PARTS, drawEarrings, drawFacialHair, drawMarks, drawEyewear, drawMouthguard } from "./avatarFace.js";
import { OUTLINE, stroke, limbOutline, withCourtOutline, EYE_PARTS, MOUTH_PARTS, HEADWEAR_PARTS, WRISTBAND_PARTS, SHOE_PARTS, FACE_SHAPE_PARTS, getHeadPath } from "./avatarParts.js";
import { AVATAR_BODY_STYLE } from "../../data/player/bodyShapeConfig.js";
import { ROUND_POSES } from "../../data/player/roundPoseConfig.js";
import { getBodyShapeOfLook } from "../generation/bodyShape.js";
import { drawRoundBody, drawRoundShoes, drawRoundHand, drawRoundPoseHands, drawRoundTowel, scaleFigure, getHandSpread } from "./avatarRound.js";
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

// What the MVPs of the tournaments carry (Ola, 24 Dec), until the next edition of the tournament is done. In the head: the crown of the Cup (cup) and the blossom of the spring
// tournament (t3, now the yellow spring shield; the old blossom is t3blossom). On the body: the evergreen headband (t1), the sun medal of the summer tournament (t4) and the frost staff of the winter one (t2).
function drawHeadItems(items) {
  let out = "";
  if (items.includes("t3blossom")) {
    const petals = [[0, -7], [7, -2], [4, 6], [-4, 6], [-7, -2]].map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="5" fill="#f4a6c8" stroke="' + OUTLINE + '" stroke-width="2"/>'; }).join("");
    out += '<g transform="translate(40,-52)">' + petals + '<circle r="4" fill="#f2c230" stroke="' + OUTLINE + '" stroke-width="2"/></g>';
  }
  if (items.includes("t1")) {
    // The autumn headband: a ring of leaves across the forehead, no plate.
    const colors = ["#3f8f3a", "#2e7a35", "#5aa845", "#276b30", "#3f8f3a", "#2e7a35", "#5aa845", "#276b30", "#3f8f3a"];
    out += colors.map(function (color, i) {
      const x = -52 + i * 13;
      const y = -44 + Math.pow(x / 52, 2) * 9;
      const turn = (x / 52) * 22 + (i % 2 === 0 ? -35 : 35);
      return '<path d="M0,0 q7,-12 16,0 q-7,12 -16,0z" transform="translate(' + x + "," + y + ") rotate(" + turn + ')" fill="' + color + '" stroke="' + OUTLINE + '" stroke-width="2.2"/>';
    }).join("");
  }
  if (items.includes("cup")) {
    out += '<g transform="translate(0,-76)"><path d="M-30,0 L-30,-24 L-15,-10 L0,-30 L15,-10 L30,-24 L30,0 Z" fill="#7b3fa0" stroke="' + OUTLINE + '" stroke-width="4" stroke-linejoin="round"/><circle cx="0" cy="-30" r="4" fill="#f2c230"/><circle cx="-30" cy="-24" r="3" fill="#f2c230"/><circle cx="30" cy="-24" r="3" fill="#f2c230"/><path d="M-30,-5 H30" stroke="#f2c230" stroke-width="6"/></g>';
  }
  return out;
}

// The frost staff is held: the hand is out to the side and the staff is drawn under it.
const STAFF_X = -68;
function drawStaff() {
  return '<path d="M' + STAFF_X + ',-50 V168" stroke="' + OUTLINE + '" stroke-width="11" stroke-linecap="round"/><path d="M' + STAFF_X + ',-50 V168" stroke="#8fd3f4" stroke-width="7" stroke-linecap="round"/>' +
    '<g transform="translate(' + STAFF_X + ',-62)" stroke="#d8f3ff" stroke-width="3.5" stroke-linecap="round"><path d="M0,-14 V14 M-12,-7 L12,7 M-12,7 L12,-7"/></g>';
}

function drawBodyItems(items, shieldX) {
  let out = "";
  if (items.includes("t3")) {
    // The spring shield: a yellow heater shield on the right arm, a bloom on it.
    const petals = [[0, -7], [7, -2], [4, 6], [-4, 6], [-7, -2]].map(function (q) { return '<circle cx="' + q[0] + '" cy="' + (q[1] - 2) + '" r="5" fill="#ffe45c" stroke="' + OUTLINE + '" stroke-width="1.8"/>'; }).join("");
    out += '<g transform="translate(' + shieldX + ',96)"><path d="M-17,-24 H17 V6 Q17,22 0,30 Q-17,22 -17,6Z" fill="#c98a12" stroke="' + OUTLINE + '" stroke-width="4" stroke-linejoin="round"/>' +
      '<path d="M-11,-18 H11 V6 Q11,17 0,23 Q-11,17 -11,6Z" fill="none" stroke="#8a5a0c" stroke-width="2.5"/>' + petals + '<circle cx="0" cy="-2" r="3.5" fill="#fffbe8" stroke="' + OUTLINE + '" stroke-width="1.8"/></g>';
  }
  if (items.includes("t4")) {
    const rays = [0, 45, 90, 135, 180, 225, 270, 315].map(function (a) { return '<path d="M0,-12 V-17" transform="rotate(' + a + ')" stroke="' + OUTLINE + '" stroke-width="3" stroke-linecap="round"/>'; }).join("");
    out += '<path d="M-10,52 L0,72 L10,52" fill="none" stroke="#b3322a" stroke-width="3"/><g transform="translate(0,76)">' + rays + '<circle r="10" fill="#e04a3a" stroke="' + OUTLINE + '" stroke-width="3"/></g>';
  }
  return out;
}

export function drawHead(look, expression, heat, items, back) {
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
  const wear = look.headwear === null || look.headwear === undefined ? null : HEADWEAR_PARTS[look.headwear.part];
  const band = wear === null ? "" : wear.draw(look.headwear.color);
  const hairFront = wear !== null && wear.covers ? "" : (HAIR_PARTS[look.hairStyle] === undefined ? AGED_HAIR_PARTS[look.hairStyle] : HAIR_PARTS[look.hairStyle])(look.hairColor, tieColor);
  const hairBack = HAIR_BACK_PARTS[look.hairStyle] === undefined ? "" : HAIR_BACK_PARTS[look.hairStyle](look.hairColor, tieColor);
  const ears = look.ears === undefined ? "" : EAR_PARTS[look.ears](tone);
  const marks = look.marks === undefined ? "" : drawMarks(look.marks, tone);
  const facialHair = look.facialHair === undefined ? "" : drawFacialHair(look.facialHair, tone);
  const eyewear = look.eyewear === undefined || look.eyewear === null ? "" : drawEyewear(look.eyewear);
  const earrings = look.earrings === undefined ? "" : drawEarrings(look.earrings);
  if (back === true) {
    // Seen from behind: the whole head is hair (skin when bald), no face.
    const cover = look.hairStyle === "bald" || look.hairStyle === "none" ? tone.skin : look.hairColor;
    return '<g transform="scale(' + shape.scaleX + ',1)">' + ears + '<path d="' + head + '" fill="' + tone.skin + '" ' + stroke(5) + '/><path d="' + head + '" fill="' + cover + '" opacity="0.96"/>' + hairBack + hairFront + band + (items === undefined ? "" : drawHeadItems(items)) + "</g>";
  }
  return (
    '<g transform="scale(' + shape.scaleX + ',1)">' + warmth.behind + hairBack + ears + '<path d="' + head + '" fill="' + tone.skin + '" ' + stroke(5) + "/>" + shade + warmth.cheeks + marks + facialHair +
    hairFront + band + drawFace(look, expression) + eyewear + earrings + (items === undefined ? "" : drawHeadItems(items)) + warmth.front + "</g>"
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
  return '<path d="' + path + '" fill="none" stroke="' + OUTLINE + '" stroke-width="' + limbOutline(15) + '" stroke-linecap="round"/><path d="' + path + '" fill="none" stroke="' + skin + '" stroke-width="15" stroke-linecap="round"/>';
}

// A small trophy in the hands (the front pages), drawn where the ball is.
function drawTrophy() {
  return (
    '<g transform="translate(0,92)"><path d="M-22,-30 H22 Q22,0 0,6 Q-22,0 -22,-30Z" fill="#e8b923" stroke="' + OUTLINE + '" stroke-width="4.5" stroke-linejoin="round"/>' +
    '<path d="M-22,-24 Q-38,-22 -30,-8 Q-26,-2 -20,-4 M22,-24 Q38,-22 30,-8 Q26,-2 20,-4" fill="none" stroke="' + OUTLINE + '" stroke-width="4.5" stroke-linecap="round"/>' +
    '<rect x="-4" y="6" width="8" height="14" fill="#e8b923" stroke="' + OUTLINE + '" stroke-width="3.5"/><rect x="-15" y="20" width="30" height="9" rx="2" fill="#7a5a12" stroke="' + OUTLINE + '" stroke-width="3.5"/>' +
    '<path d="M-14,-24 q4,14 10,20" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" opacity="0.5"/></g>'
  );
}

function drawBall() {
  return (
    '<g transform="translate(0,104)"><circle r="26" fill="#f58a38" stroke="' + OUTLINE + '" stroke-width="4.5"/>' +
    '<path d="M-26,0 H26 M0,-26 V26" stroke="' + OUTLINE + '" stroke-width="2.8"/>' +
    '<path d="M-19,-18 q12,18 0,36 M19,-18 q-12,18 0,36" fill="none" stroke="' + OUTLINE + '" stroke-width="2.8"/>' +
    '<path d="M-16,-20 q10,-6 21,-6" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.35"/></g>'
  );
}

// The round figure (Ola, 25 Dec): see js/shared/avatarRound.js. Same options as createAvatarSvg; the arms are gone, so there is no arm gear or wristband.
function createRoundAvatarSvg(look, kit, skin, expression, number, pose, options) {
  const shapeName = getBodyShapeOfLook(look);
  const hold = pose === "hold";
  const extraPose = EXTRA_ARM_POSES.includes(pose) ? pose : null;
  const shoe = SHOE_PARTS[look.shoeStyle];
  const spread = getHandSpread(shapeName);
  const staff = options.items !== undefined && options.items.includes("t2") && extraPose === null && !hold;
  let hands;
  let handsFront = "";
  if (ROUND_POSES[pose] !== undefined) {
    const posed = drawRoundPoseHands(skin, ROUND_POSES[pose], spread);
    hands = posed.back;
    handsFront = posed.front;
  } else if (extraPose !== null) {
    const left = getHandSpot(extraPose, -1, spread);
    const right = getHandSpot(extraPose, 1, spread);
    hands = drawRoundHand(skin, left.x, left.y, left.flip) + drawRoundHand(skin, right.x, right.y, right.flip);
  } else if (hold) {
    hands = drawRoundHand(skin, -24 - spread * 0.3, 106, 1) + drawRoundHand(skin, 24 + spread * 0.3, 106, -1);
  } else {
    hands = drawRoundHand(skin, staff ? STAFF_X : -48 - spread, staff ? 112 : 108, 1) + drawRoundHand(skin, 48 + spread, 108, -1);
  }
  const towel = options.towel === false ? "" : drawRoundTowel(look.towel, drawTowel);
  // Seated (the bench): the figure without the shoes and the shadow, cut at the bottom of the picture.
  const seated = options.seated === true;
  if (options.shoesOnly === true) {
    // Only the shoes, for a poster that sits the figure and lets the feet hang in front of the seat (the old figure had legs for that).
    return '<svg class="avatar" viewBox="-110 -108 220 318" role="img" aria-label="Player portrait">' + scaleFigure(drawRoundShoes(shapeName, look.shoeStyle, shoe, look.shoeColors, skin), options.height === undefined ? look.height : options.height, false) + "</svg>";
  }
  return (
    '<svg class="avatar" viewBox="' + (seated ? "-110 -108 220 218" : "-110 -108 220 318") + '" role="img" aria-label="Player portrait">' +
    scaleFigure(
    drawRoundBody(shapeName, kit, number) +
    (seated ? "" : drawRoundShoes(shapeName, look.shoeStyle, shoe, look.shoeColors, skin)) + towel + (staff ? drawStaff() : "") +
    (hold ? (options.prop === "trophy" ? drawTrophy() : drawBall()) : "") + hands + (options.items === undefined ? "" : drawBodyItems(options.items, 48 + spread)) +
    drawHead(look, expression, options.heat, options.items, options.back) + handsFront, options.height === undefined ? look.height : options.height, seated) +
    "</svg>"
  );
}


// options.shoesOnly: true draws only the shoes (the round figure; the cup poster hangs them in front of the throne). options.height: the height in cm for the figure scale (default: the look's).
// options.kit: { jersey, shorts, trim, pattern, numberColor } (default: SIDE_KITS[options.side], "home" if neither is given),
// options.expression: "neutral" or "intense" (default: the look's own default), options.pose: "stand" or "hold" (holding the ball),
// options.number: the jersey number (default: the look's), options.towel: false hides the towel (the court tokens do),
// options.heat: -2 (frozen) to 2 (on fire), default 0, options.age: the age to draw (grey hair and a receding hairline come with age).
export function createAvatarSvg(baseLook, options = {}) {
  // Headwear, eyewear and arm sleeves are out of the game (Ola, 24 Dec), also for saved looks.
  const aged = getAgedLook(baseLook, options.age);
  const kit = options.kit !== undefined ? options.kit : SIDE_KITS[options.side === undefined ? "home" : options.side];
  // Players wear the team's colors only (Ola, 24 Dec): tank cut, no wristbands, white shoes with the kit trim as sole and accent, also for saved looks.
  const look = Object.assign({}, aged, {
    headwear: null,
    eyewear: null,
    armGear: Object.assign({}, aged.armGear, { shootingSleeve: null, armSleeves: null }),
    jerseyCut: "tank",
    wristband: null,
    shoeColors: { upper: "#f3efe6", sole: kit.trim, accent: kit.trim },
  });
  const skin = SKIN_TONES.find(function (tone) {
    return tone.id === look.skin;
  }).skin;
  const expression = options.expression !== undefined && EXPRESSION_PARTS[options.expression] !== undefined ? options.expression : look.intenseDefault ? "intense" : "neutral";
  const hold = options.pose === "hold";
  const extraPose = EXTRA_ARM_POSES.includes(options.pose) ? options.pose : null;
  const pose = hold ? "hold" : extraPose !== null ? extraPose : "stand";
  const number = options.number === undefined ? look.number : options.number;
  if (AVATAR_BODY_STYLE === "round") {
    return createRoundAvatarSvg(look, kit, skin, expression, number, ROUND_POSES[options.pose] !== undefined ? options.pose : pose, options);
  }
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

  const staff = options.items !== undefined && options.items.includes("t2") && extraPose === null && !hold;
  const leftArm = staff ? "M-34,64 Q" + (STAFF_X + 4) + ",70 " + STAFF_X + ",106" : armPath(pose, -1, dx);
  const rightArm = armPath(pose, 1, dx);
  const arms = drawArm(skin, leftArm) + drawArm(skin, rightArm) + drawArmGear(look, kit, pose, dx);
  const handShift = hold ? dx * 0.3 : dx;
  let hands;
  if (extraPose !== null) {
    const left = getHandSpot(extraPose, -1, dx);
    const right = getHandSpot(extraPose, 1, dx);
    hands = drawHand(skin, left.x, left.y, left.flip) + drawHand(skin, right.x, right.y, right.flip);
  } else {
    hands = hold
      ? drawHand(skin, -24 - handShift, 106, 1) + drawHand(skin, 24 + handShift, 106, -1)
      : drawHand(skin, staff ? STAFF_X : -48 - handShift, staff ? 112 : 108, 1) + drawHand(skin, 48 + handShift, 108, -1);
  }
  let wristbands = "";
  if (look.wristband !== null && extraPose === null) {
    wristbands = hold
      ? WRISTBAND_PARTS.band(look.wristband, -35 - handShift, 103, -57) + WRISTBAND_PARTS.band(look.wristband, 35 + handShift, 103, 57)
      : WRISTBAND_PARTS.band(look.wristband, -48 - handShift, 94, 0) + WRISTBAND_PARTS.band(look.wristband, 48 + handShift, 94, 0);
  }
  const towel = options.towel === false ? "" : drawTowel(look.towel);

  // Seated (the bench): head to waist only, the legs and the shadow left out.
  const seated = options.seated === true;
  return (
    '<svg class="avatar" viewBox="' + (seated ? "-92 -108 184 218" : "-92 -108 184 300") + '" role="img" aria-label="Player portrait">' +
    (seated ? "" : '<ellipse cy="180" rx="66" ry="8" fill="' + OUTLINE + '" opacity="0.2"/>' + drawShorts(kit, build) + shins + shoes) + drawJersey(look, kit, build, number) + arms + wristbands + towel + (staff ? drawStaff() : "") + (hold ? (options.prop === "trophy" ? drawTrophy() : drawBall()) : "") + hands + (options.items === undefined ? "" : drawBodyItems(options.items, 48 + handShift)) + drawHead(look, expression, options.heat, options.items, options.back) +
    "</svg>"
  );
}

// The picture boxes of the full figure and of the seated one (head to waist): x, y, width, height. Callers that place an avatar in a bigger picture use these.
export const AVATAR_BOX_FULL = AVATAR_BODY_STYLE === "round" ? [-110, -108, 220, 318] : [-92, -108, 184, 300];
export const AVATAR_BOX_SEATED = AVATAR_BODY_STYLE === "round" ? [-110, -108, 220, 218] : [-92, -108, 184, 218];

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
  return withCourtOutline(function () { return drawHead(look, expression, options.heat); });
}
