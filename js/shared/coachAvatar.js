import { SKIN_TONES } from "../../data/player/avatarConfig.js";
import { COACH_SHOE_COLOR, REFEREE_TRIM_COLOR } from "../../data/player/coachLookConfig.js";
import { getAgedLook } from "./aging.js";
import { TORSO_PATH, BUILD_PARTS, armPath, getHandSpot, EXTRA_ARM_POSES } from "./avatarBody.js";
import { OUTLINE, stroke, limbOutline } from "./avatarParts.js";
import { EXPRESSION_PARTS } from "./avatarExpressions.js";
import { drawHead, drawHand } from "./avatar.js";
import { AVATAR_BODY_STYLE } from "../../data/player/bodyShapeConfig.js";
import { getBodyShapeOfLook } from "../generation/bodyShape.js";
import { SHOE_PARTS } from "./avatarParts.js";
import { drawRoundOutfitBody, drawRoundShoes, drawRoundHand, drawRoundPoseHands, drawRoundTowel, scaleFigure, getHandSpread } from "./avatarRound.js";
import { ROUND_POSES } from "../../data/player/roundPoseConfig.js";

// The coach's avatar (Ola): the same big head as a player's, in one of the outfits of coachLookConfig.js, standing, same viewBox as the card avatar.
// look: from getCoachLook (js/generation/look.js). options: age, expression, tieColor (the team's jersey color), clipboard (false hides it), headset (a commentator),
// seated (only head to waist, for the bench and the desk), towel ({ color } over the shoulder).
const OUTFITS = {
  suit: { tie: true, collar: "shirt", sleeves: "jacket", trousers: "suit" },
  suitOpen: { tie: false, collar: "shirt", sleeves: "jacket", trousers: "suit" },
  vest: { tie: true, collar: "shirt", sleeves: "shirt", trousers: "suit", vest: true },
  polo: { tie: false, collar: "polo", sleeves: "short", trousers: "pants", top: "team" },
  jacket: { tie: false, collar: "zip", sleeves: "team", trousers: "pants", top: "team" },
  // A referee: a gray shirt (look.shirt) with a black collar and black side stripes, short sleeves, black trousers.
  referee: { tie: false, collar: "referee", sleeves: "short", trousers: "pants", top: "shirt" },
};

function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const part = (shift) => Math.max(0, Math.min(255, ((n >> shift) & 255) + amount));
  return "#" + [16, 8, 0].map((shift) => part(shift).toString(16).padStart(2, "0")).join("");
}

// The headset sits on the ears (the ears are at x = +-63, y = 14): a band over the head, a cup over each ear and a microphone arm to the mouth.
function drawHeadset() {
  const band = "M-66,10 C-70,-84 70,-84 66,10";
  const boom = "M-64,28 Q-60,52 -30,54";
  return '<g fill="none" stroke-linecap="round"><path d="' + band + '" stroke="' + OUTLINE + '" stroke-width="10"/><path d="' + band + '" stroke="#3a3f4a" stroke-width="5"/>' +
    '<path d="' + boom + '" stroke="' + OUTLINE + '" stroke-width="6"/><path d="' + boom + '" stroke="#3a3f4a" stroke-width="2.5"/></g>' +
    '<rect x="-74" y="2" width="16" height="30" rx="7" fill="#3a3f4a" ' + stroke(3.5) + '/><rect x="58" y="2" width="16" height="30" rx="7" fill="#3a3f4a" ' + stroke(3.5) + '/>' +
    '<circle cx="-28" cy="54" r="6" fill="#222" ' + stroke(3) + "/>";
}

// The details of each outfit on the round body, drawn inside the body (the head covers the top third, so the shirt, tie and zip are long).
function getRoundOutfitDetails(outfit, colors) {
  const { top, suit, shirt, team } = colors;
  return function (T, H, w, seam) {
    const tie = '<path d="M-5,' + (T + 0.1 * H) + " H5 L8," + (T + 0.5 * H) + " L0," + (T + 0.66 * H) + " L-8," + (T + 0.5 * H) + 'Z" fill="' + team + '" ' + stroke(3) + "/>";
    const vee = (fill) => '<path d="M-24,' + (T - 2) + " L0," + (T + 0.62 * H) + " L24," + (T - 2) + 'Z" fill="' + fill + '" ' + stroke(3) + "/>";
    if (outfit.collar === "shirt" && outfit.vest) {
      return (
        '<path d="M' + (-w - 6) + "," + (T - 6) + " L-12," + (T - 2) + " L0," + (T + 0.6 * H) + " L12," + (T - 2) + " L" + (w + 6) + "," + (T - 6) + " V" + (T + H + 6) + " H" + (-w - 6) + 'Z" fill="' + suit + '" ' + stroke(4) + "/>" + tie
      );
    }
    if (outfit.collar === "shirt") {
      return vee(shirt) + (outfit.tie ? tie : "") + '<path d="M-24,' + (T - 2) + " L-10," + (T + 0.74 * H) + " M24," + (T - 2) + " L10," + (T + 0.74 * H) + '" fill="none" stroke="' + OUTLINE + '" stroke-width="3" stroke-linecap="round"/>';
    }
    if (outfit.collar === "referee") {
      return (
        '<path d="M' + -0.62 * w + "," + (T - 2) + " V" + (T + H + 4) + " M" + 0.62 * w + "," + (T - 2) + " V" + (T + H + 4) + '" stroke="' + REFEREE_TRIM_COLOR + '" stroke-width="7" fill="none"/>' +
        '<rect x="-6" y="' + (T + 0.5 * H) + '" width="12" height="8" rx="3" fill="#c9ccd1" ' + stroke(2.5) + "/>"
      );
    }
    if (outfit.collar === "polo") {
      return '<path d="M0,' + (T + 0.2 * H) + " V" + (T + 0.5 * H) + '" stroke="' + OUTLINE + '" stroke-width="3"/><circle cx="0" cy="' + (T + 0.34 * H) + '" r="1.8" fill="' + OUTLINE + '"/><circle cx="0" cy="' + (T + 0.44 * H) + '" r="1.8" fill="' + OUTLINE + '"/>';
    }
    return '<path d="M0,' + (T + 0.1 * H) + " V" + seam + '" stroke="' + shade(top, 60) + '" stroke-width="4"/><path d="M-22,' + (T - 2) + " L-6," + (T + 0.16 * H) + " M22," + (T - 2) + " L6," + (T + 0.16 * H) + '" fill="none" stroke="' + OUTLINE + '" stroke-width="3" stroke-linecap="round"/>';
  };
}

// The round figure of a coach, referee or commentator (Ola, 25 Dec): the same body shapes, hands and shoes as a player, in the outfit's colours.
function createRoundCoachSvg(look, options, skin, expression, outfit, colors, trousers) {
  const shapeName = getBodyShapeOfLook(look);
  const spread = getHandSpread(shapeName);
  const extraPose = EXTRA_ARM_POSES.includes(options.pose) ? options.pose : null;
  const roundPose = ROUND_POSES[options.pose];
  let hands;
  let handsFront = "";
  if (roundPose !== undefined) {
    const posed = drawRoundPoseHands(skin, roundPose, spread);
    hands = posed.back;
    handsFront = posed.front;
  } else if (extraPose !== null) {
    const left = getHandSpot(extraPose, -1, spread);
    const right = getHandSpot(extraPose, 1, spread);
    hands = drawRoundHand(skin, left.x, left.y, left.flip) + drawRoundHand(skin, right.x, right.y, right.flip);
  } else {
    hands = drawRoundHand(skin, -48 - spread, 108, 1) + drawRoundHand(skin, 48 + spread, 108, -1);
  }
  const clipboard = look.clipboard === true && options.clipboard !== false && !options.seated && extraPose === null && roundPose === undefined
    ? '<g transform="translate(' + (66 + spread) + ',84) rotate(12)"><rect x="-13" y="-20" width="26" height="38" rx="3" fill="#b98a4e" ' + stroke(3.5) + '/><rect x="-9" y="-15" width="18" height="29" fill="#fafafa"/><path d="M-6,-8 H6 M-6,-2 H6 M-6,4 H3" stroke="#555" stroke-width="2"/></g>'
    : "";
  const towel = options.towel === undefined || options.towel === null ? "" : drawRoundTowel(options.towel, (t) => '<path d="M-38,52 Q-52,70 -44,100 H-26 Q-30,72 -20,56Z" fill="' + t.color + '" ' + stroke(4) + "/>");
  const seated = options.seated === true;
  const shoeColors = { upper: COACH_SHOE_COLOR, sole: shade(COACH_SHOE_COLOR, 50), accent: shade(COACH_SHOE_COLOR, 50) };
  return (
    '<svg class="avatar" viewBox="' + (seated ? "-110 -108 220 218" : "-110 -108 220 318") + '" role="img" aria-label="' + (options.headset ? "Commentator" : look.outfit === "referee" ? "Referee" : "Coach") + ' portrait">' +
    scaleFigure(
      "" +
        drawRoundOutfitBody(shapeName, outfit.vest ? colors.shirt : colors.top, trousers, getRoundOutfitDetails(outfit, colors)) +
        (seated ? "" : drawRoundShoes(shapeName, "lowTop", SHOE_PARTS.lowTop, shoeColors, skin)) + towel + clipboard + hands +
        drawHead(look, expression, 0) + (options.headset ? drawHeadset() : "") + handsFront,
      look.height,
      seated
    ) +
    "</svg>"
  );
}

export function createCoachSvg(baseLook, options = {}) {
  const look = getAgedLook(baseLook, options.age);
  const skin = SKIN_TONES.find((tone) => tone.id === look.skin).skin;
  const outfit = OUTFITS[look.outfit === undefined ? "suit" : look.outfit];
  const team = options.tieColor === undefined ? "#b02a2a" : options.tieColor;
  const suit = look.suit === undefined ? "#262b3a" : look.suit;
  const shirt = look.shirt === undefined ? "#f4f4f1" : look.shirt;
  const pants = look.pants === undefined ? "#25272c" : look.pants;
  const top = outfit.top === "team" ? team : outfit.top === "shirt" ? shirt : suit;
  const trousers = outfit.trousers === "suit" ? suit : pants;
  const expression = options.expression !== undefined && EXPRESSION_PARTS[options.expression] !== undefined ? options.expression : "neutral";
  const build = BUILD_PARTS[look.build === undefined ? "average" : look.build];
  const dx = (build.torso - 1) * 34;
  if (AVATAR_BODY_STYLE === "round") {
    return createRoundCoachSvg(look, options, skin, expression, outfit, { top: top, suit: suit, shirt: shirt, team: team }, trousers);
  }
  const sleeveColor = outfit.sleeves === "shirt" ? shirt : outfit.sleeves === "team" || outfit.sleeves === "short" ? top : suit;

  const legs =
    '<path d="M-33,106 H-5 V150 Q-5,156 -11,156 H-27 Q-33,156 -33,150Z" fill="' + trousers + '" ' + stroke(5) + "/>" +
    '<path d="M33,106 H5 V150 Q5,156 11,156 H27 Q33,156 33,150Z" fill="' + trousers + '" ' + stroke(5) + "/>";
  const shoes =
    '<path d="M-36,160 q-2,-8 8,-8 h14 q8,0 8,8 q0,8 -8,8 h-16 q-6,0 -6,-8Z" fill="' + COACH_SHOE_COLOR + '" ' + stroke(4.5) + "/>" +
    '<path d="M36,160 q2,-8 -8,-8 h-14 q-8,0 -8,8 q0,8 8,8 h16 q6,0 6,-8Z" fill="' + COACH_SHOE_COLOR + '" ' + stroke(4.5) + "/>";

  let body = '<g transform="scale(' + build.torso + ',1)"><path d="' + TORSO_PATH + '" fill="' + (outfit.vest ? shirt : top) + '" ' + stroke(5) + "/>";
  if (outfit.collar === "shirt") {
    body += '<path d="M-17,50.5 L0,88 L17,50.5Z" fill="' + shirt + '" ' + stroke(3) + "/>";
    if (outfit.tie) {
      body += '<path d="M-4,54 H4 L7,86 L0,96 L-7,86Z" fill="' + team + '" ' + stroke(3) + "/>";
    } else {
      body += '<path d="M-17,50.5 L-7,60 L0,52 L7,60 L17,50.5" fill="none" stroke="' + OUTLINE + '" stroke-width="3" stroke-linejoin="round"/>';
    }
    if (!outfit.vest) {
      body += '<path d="M-17,50.5 L-8,92 M17,50.5 L8,92" fill="none" stroke="' + OUTLINE + '" stroke-width="3" stroke-linecap="round"/>';
    }
  } else if (outfit.collar === "referee") {
    // Black collar, black stripes down both sides of the shirt and a lanyard with the whistle.
    body += '<path d="M-24,52 V112 M24,52 V112" stroke="' + REFEREE_TRIM_COLOR + '" stroke-width="7" fill="none"/>' +
      '<path d="M-17,50.5 L-9,64 L0,58 L9,64 L17,50.5" fill="' + REFEREE_TRIM_COLOR + '" ' + stroke(3) + '/><path d="M-9,60 L0,92 L9,60" fill="none" stroke="#222" stroke-width="2.5"/>' +
      '<rect x="-6" y="90" width="12" height="8" rx="3" fill="#c9ccd1" ' + stroke(2.5) + '/>';
  } else if (outfit.collar === "polo") {
    body += '<path d="M-17,50.5 L-9,64 L0,58 L9,64 L17,50.5" fill="' + shade(top, 22) + '" ' + stroke(3) + '/><path d="M0,58 V76" stroke="' + OUTLINE + '" stroke-width="3"/><circle cx="0" cy="66" r="1.6" fill="' + OUTLINE + '"/><circle cx="0" cy="72" r="1.6" fill="' + OUTLINE + '"/>';
  } else {
    body += '<path d="M-17,50.5 L-6,56 V114 M17,50.5 L6,56" fill="none" stroke="' + OUTLINE + '" stroke-width="3" stroke-linecap="round"/><path d="M0,54 V118" stroke="' + shade(top, 60) + '" stroke-width="4"/><path d="M-17,50.5 Q0,60 17,50.5" fill="none" stroke="' + shade(top, 40) + '" stroke-width="5"/>';
  }
  if (outfit.vest) {
    body += '<path d="M-36,56 Q-17,50 -10,54 L0,100 L10,54 Q17,50 36,56 Q41,84 38,112 Q0,122 -38,112 Q-41,84 -36,56Z" fill="' + suit + '" ' + stroke(4) + "/>" +
      '<path d="M-4,56 H4 L7,86 L0,96 L-7,86Z" fill="' + team + '" ' + stroke(3) + "/>";
  }
  body += "</g>";

  const extraPose = EXTRA_ARM_POSES.includes(options.pose) ? options.pose : null;
  const armD = (side) => extraPose !== null ? armPath(extraPose, side, dx) : "M" + side * (34 + dx) + ",64 Q" + side * (50 + dx) + ",80 " + side * (48 + dx) + ",102";
  const arms = [-1, 1].map(function (side) {
    const d = armD(side);
    const sleeve = outfit.sleeves === "short"
      ? '<path d="' + d + '" pathLength="100" fill="none" stroke="' + OUTLINE + '" stroke-width="' + limbOutline(20, 3.5) + '" stroke-dasharray="36 300" stroke-linecap="butt"/><path d="' + d + '" pathLength="100" fill="none" stroke="' + sleeveColor + '" stroke-width="20" stroke-dasharray="36 300" stroke-linecap="butt"/>'
      : '<path d="' + d + '" fill="none" stroke="' + OUTLINE + '" stroke-width="' + limbOutline(15) + '" stroke-linecap="round"/><path d="' + d + '" fill="none" stroke="' + sleeveColor + '" stroke-width="15" stroke-linecap="round"/>';
    if (outfit.sleeves === "short") {
      return '<path d="' + d + '" fill="none" stroke="' + OUTLINE + '" stroke-width="' + limbOutline(15) + '" stroke-linecap="round"/><path d="' + d + '" fill="none" stroke="' + skin + '" stroke-width="15" stroke-linecap="round"/>' + sleeve;
    }
    return sleeve;
  }).join("");
  const hands = extraPose !== null
    ? drawHand(skin, getHandSpot(extraPose, -1, dx).x, getHandSpot(extraPose, -1, dx).y, 1) + drawHand(skin, getHandSpot(extraPose, 1, dx).x, getHandSpot(extraPose, 1, dx).y, -1)
    : drawHand(skin, -48 - dx, 108, 1) + drawHand(skin, 48 + dx, 108, -1);
  const clipboard = look.clipboard === true && options.clipboard !== false && !options.seated && extraPose === null
    ? '<g transform="translate(' + (60 + dx) + ',92) rotate(12)"><rect x="-13" y="-20" width="26" height="38" rx="3" fill="#b98a4e" ' + stroke(3.5) + '/><rect x="-9" y="-15" width="18" height="29" fill="#fafafa"/><path d="M-6,-8 H6 M-6,-2 H6 M-6,4 H3" stroke="#777" stroke-width="2"/><rect x="-5" y="-23" width="10" height="6" rx="2" fill="#777" ' + stroke(2.5) + "/></g>"
    : "";
  const towel = options.towel === undefined || options.towel === null ? "" : '<path d="M-38,52 Q-52,70 -44,100 H-26 Q-30,72 -20,56Z" fill="' + options.towel.color + '" ' + stroke(4) + "/>";
  const viewBox = options.seated ? "-92 -108 184 218" : "-92 -108 184 300";
  const lower = options.seated ? "" : legs + shoes;
  return (
    '<svg class="avatar" viewBox="' + viewBox + '" role="img" aria-label="' + (options.headset ? "Commentator" : look.outfit === "referee" ? "Referee" : "Coach") + ' portrait">' +
    (options.seated ? "" : '<ellipse cy="180" rx="66" ry="8" fill="' + OUTLINE + '" opacity="0.2"/>') +
    lower + body + arms + towel + hands + clipboard + drawHead(look, expression, 0) + (options.headset ? drawHeadset() : "") +
    "</svg>"
  );
}

export function createCoachElement(look, options) {
  const template = document.createElement("template");
  template.innerHTML = createCoachSvg(look, options);
  return template.content.firstElementChild;
}
