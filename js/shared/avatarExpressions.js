import { OUTLINE, stroke } from "./avatarParts.js";

// Brows, expressions and heat (Ola's design). Brows are a style per player; an expression is a pose of brows, eyes and mouth that the game puts on
// the player for a moment (a made shot, a foul, a cold streak); heat is a lasting state (from -2 frozen to 2 on fire) drawn on top of the face.
// Same rules as avatarParts.js: one entry is one part. Drawn in head space (eyes at y 20, mouth at y 42).

// Brows: a style per player (shape and thickness) drawn around 0,0 for the left brow, with the inner end on the right. join: true adds a unibrow bar.
export const BROW_PARTS = {
  thin: { width: 3, d: "M-12,0 q12,-3 24,0" },
  medium: { width: 4.5, d: "M-12,0 q12,-5 24,0" },
  thick: { width: 7, d: "M-12,0 q12,-4 24,0" },
  arched: { width: 4, d: "M-12,2 Q0,-9 12,2" },
  straight: { width: 5, d: "M-12,0 H12" },
  bushy: { width: 9, d: "M-11,0 q11,-4 22,0" },
  highArch: { width: 4, d: "M-12,3 Q4,-10 12,-1" },
  short: { width: 5, d: "M-8,0 q8,-4 16,0" },
  unibrow: { width: 4.5, d: "M-12,0 q12,-5 24,0", join: true },
};

// Eyes that an expression can use in place of the player's own. Each draws one eye at x = cx, side is -1 for the left eye and 1 for the right.
function inkEye(cx, cy, rx, ry) {
  return '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '" fill="' + OUTLINE + '"/>';
}
function line(d, width) {
  return '<path d="' + d + '" fill="none" stroke="' + OUTLINE + '" stroke-width="' + (width === undefined ? 4.5 : width) + '" stroke-linecap="round" stroke-linejoin="round"/>';
}
const GLINT = function (cx, y, r) {
  return '<circle cx="' + (cx + 3) + '" cy="' + y + '" r="' + r + '" fill="#fff"/>';
};
export const EXPRESSION_EYES = {
  happy: function (cx) {
    return line("M" + (cx - 10) + ",25 Q" + cx + ",9 " + (cx + 10) + ",25", 5);
  },
  wide: function (cx) {
    return '<circle cx="' + cx + '" cy="20" r="15" fill="#fff" stroke="' + OUTLINE + '" stroke-width="3.5"/><circle cx="' + cx + '" cy="20" r="4.5" fill="' + OUTLINE + '"/>';
  },
  down: function (cx) {
    return inkEye(cx, 24, 11, 9) + GLINT(cx, 21, 2.8) + line("M" + (cx - 13) + ",17 H" + (cx + 13), 4);
  },
  halfLid: function (cx) {
    return inkEye(cx, 22, 11, 10) + GLINT(cx, 20, 3) + line("M" + (cx - 14) + ",17 H" + (cx + 14), 5);
  },
  droop: function (cx) {
    return inkEye(cx, 24, 11, 7.5) + GLINT(cx, 22, 2.5) + '<path d="M' + (cx - 10) + ",33 q10,6 20,0" + '" fill="none" stroke="' + OUTLINE + '" stroke-width="2.5" stroke-linecap="round" opacity="0.5"/>';
  },
  narrow: function (cx) {
    return inkEye(cx, 23, 11, 6) + GLINT(cx, 21.5, 2.4) + line("M" + (cx - 14) + ",18 H" + (cx + 14), 5.5);
  },
  squint: function (cx, side) {
    const x = side === -1 ? 1 : -1;
    return line("M" + (cx - x * 8) + ",12 L" + (cx + x * 7) + ",21 L" + (cx - x * 8) + ",30", 5);
  },
  shiver: function (cx, side) {
    return line("M" + (cx - 10) + ",22 H" + (cx + 10), 5) + line("M" + (cx + side * 13) + ",14 l" + side * 4 + ",-3 M" + (cx + side * 13) + ",28 l" + side * 4 + ",3", 2.5);
  },
  confident: function (cx) {
    return inkEye(cx, 21, 12, 7.5) + '<path d="M' + (cx + 4) + ",16.5 v7 M" + (cx + 0.5) + ",20 h7" + '" stroke="#fff" stroke-width="2" stroke-linecap="round"/>';
  },
};

// Mouths that an expression can use in place of the player's own.
const TONGUE = '<ellipse cx="0" cy="50" rx="6" ry="3.2" fill="#e86a7a"/>';
export const EXPRESSION_MOUTHS = {
  cheer: '<path d="M-14,36 Q0,62 14,36Z" fill="' + OUTLINE + '" stroke="' + OUTLINE + '" stroke-width="3" stroke-linejoin="round"/><path d="M-11,37 H11 V41 H-11Z" fill="#fff"/>' + TONGUE,
  shock: '<ellipse cx="0" cy="48" rx="7" ry="9.5" fill="' + OUTLINE + '"/><ellipse cx="0" cy="53" rx="4.5" ry="3" fill="#e86a7a"/>',
  gritted: '<rect x="-14" y="38" width="28" height="11" rx="3.5" fill="#fff" stroke="' + OUTLINE + '" stroke-width="3.5"/><path d="M-7,38 v11 M0,38 v11 M7,38 v11 M-14,43.5 H14" stroke="' + OUTLINE + '" stroke-width="2"/>',
  frownWavy: line("M-11,47 q3,-5 6,-1 t6,-1 t6,1", 3.8),
  pant: '<ellipse cx="0" cy="46" rx="9" ry="7" fill="' + OUTLINE + '"/><path d="M-4,50 q4,13 8,0Z" fill="#e86a7a" stroke="' + OUTLINE + '" stroke-width="2.5" stroke-linejoin="round"/>',
  hurt: '<path d="M-13,45 Q0,35 13,45 Q0,54 -13,45Z" fill="' + OUTLINE + '"/><path d="M-9,43 Q0,38 9,43" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>',
  laugh: '<path d="M-17,34 Q0,64 17,34Z" fill="' + OUTLINE + '" stroke="' + OUTLINE + '" stroke-width="3" stroke-linejoin="round"/><path d="M-13,35.5 H13 V40 H-13Z" fill="#fff"/>' + TONGUE + line("M-21,38 q-3,3 -1,7 M21,38 q3,3 1,7", 3),
  chatter: '<rect x="-11" y="41" width="22" height="9" rx="2.5" fill="#fff" stroke="' + OUTLINE + '" stroke-width="3.5"/><path d="M-5.5,41 v9 M0,41 v9 M5.5,41 v9" stroke="' + OUTLINE + '" stroke-width="2"/>' + line("M-14,40 l-3,-2 M14,40 l3,-2", 2.5),
  grinHot: '<path d="M-13,39 Q2,58 15,37Z" fill="#fff" stroke="' + OUTLINE + '" stroke-width="3.5" stroke-linejoin="round"/><path d="M-8,44.5 Q2,50 11,43.5" fill="none" stroke="' + OUTLINE + '" stroke-width="2"/>',
  set: line("M-11,46 H11", 5),
  smug: line("M-10,45 q12,7 20,-7", 4),
  disbelief: line("M-8,45 q8,-3 16,0", 4),
};

// Expressions: how the brows sit (angle turns the inner ends down in degrees, lift moves them down, liftRight is the right brow alone), the eyes
// and mouth to use instead of the player's own (null keeps his own), and whether the mouthguard shows.
export const EXPRESSION_PARTS = {
  neutral: { browAngle: 0, browLift: 0, eyes: null, mouth: null, guard: false },
  intense: { browAngle: 24, browLift: 8, eyes: "narrow", mouth: "set", guard: true, flatMouth: true },
  celebrating: { browAngle: -8, browLift: -4, eyes: "happy", mouth: "cheer", guard: false },
  shocked: { browAngle: -8, browLift: -8, eyes: "wide", mouth: "shock", guard: false },
  angry: { browAngle: 24, browLift: 8, eyes: null, mouth: "gritted", guard: true },
  frustrated: { browAngle: -14, browLift: 3, eyes: "down", mouth: "frownWavy", guard: false },
  smug: { browAngle: 10, browLift: 3, browLiftRight: -6, eyes: "halfLid", mouth: "smug", guard: false },
  gassed: { browAngle: -10, browLift: 5, eyes: "droop", mouth: "pant", guard: false },
  hurt: { browAngle: -16, browLift: 3, eyes: "squint", mouth: "hurt", guard: false },
  disbelief: { browAngle: -4, browLift: -7, eyes: "wide", mouth: "disbelief", guard: false },
  laughing: { browAngle: -6, browLift: -4, eyes: "happy", mouth: "laugh", guard: false },
  cold: { browAngle: -12, browLift: 2, eyes: "shiver", mouth: "chatter", guard: false },
  hot: { browAngle: 10, browLift: 3, eyes: "confident", mouth: "grinHot", guard: false },
};

export function drawBrows(styleId, expressionId) {
  const style = BROW_PARTS[styleId];
  const pose = EXPRESSION_PARTS[expressionId];
  const y = 3 + pose.browLift;
  const yRight = 3 + (pose.browLiftRight === undefined ? pose.browLift : pose.browLiftRight);
  const attrs = 'fill="none" stroke="' + OUTLINE + '" stroke-width="' + style.width + '" stroke-linecap="round"';
  let out = "";
  if (style.join) {
    out += '<path d="M-14,' + (y + 2) + " H14" + '" ' + attrs + "/>";
  }
  out += '<path d="' + style.d + '" transform="translate(-26,' + y + ") rotate(" + pose.browAngle + ')" ' + attrs + "/>";
  out += '<path d="' + style.d + '" transform="translate(26,' + yRight + ") scale(-1,1) rotate(" + pose.browAngle + ')" ' + attrs + "/>";
  return out;
}

// Heat, from -2 (frozen) to 2 (on fire). behind goes under the head, tint over the skin, front on top of the hair, and cheeks tell the temperature.
const SHIVER = '<path d="M-86,-4 q-5,6 0,12 q5,6 0,12 M86,-4 q5,6 0,12 q-5,6 0,12" fill="none" stroke="#8fd0f0" stroke-width="3.5" stroke-linecap="round"/>';
const SHARD = function (x, y, angle, size) {
  return '<path d="M-6,0 L0,' + -size + ' L6,0Z" transform="translate(' + x + "," + y + ") rotate(" + angle + ')" fill="#d9f0ff" ' + stroke(3) + "/>";
};
const FLAME = function (x, y, scale) {
  return (
    '<g transform="translate(' + x + "," + y + ") scale(" + scale + ')"><path d="M0,0 C-14,-14 -4,-24 -8,-42 C8,-30 20,-22 14,-8 C20,-10 24,-2 16,4Z" fill="#f58a38" ' + stroke(3.5) + '/><path d="M2,-2 C-6,-10 0,-16 -1,-26 C7,-18 12,-12 9,-4Z" fill="#f2c230"/></g>'
  );
};
export function getHeat(heat) {
  const level = heat === undefined ? 0 : Math.max(-2, Math.min(2, Math.round(heat)));
  const result = { behind: "", tint: null, cheeks: "", front: "" };
  if (level === 0) {
    return result;
  }
  if (level < 0) {
    result.tint = { color: "#8fd0f0", opacity: level === -1 ? 0.22 : 0.42 };
    result.cheeks = '<ellipse cx="-34" cy="38" rx="9" ry="6" fill="#8fd0f0" opacity="0.55"/><ellipse cx="34" cy="38" rx="9" ry="6" fill="#8fd0f0" opacity="0.55"/>';
    result.behind = SHIVER;
    if (level === -2) {
      result.front = SHARD(-34, -58, -22, 22) + SHARD(0, -68, 0, 30) + SHARD(34, -58, 22, 22) + SHARD(-52, -40, -44, 16) + SHARD(52, -40, 44, 16);
    }
    return result;
  }
  result.behind = '<circle cx="0" cy="-4" r="' + (level === 1 ? 82 : 88) + '" fill="#f58a38" opacity="' + (level === 1 ? 0.14 : 0.26) + '"/>';
  result.cheeks = '<ellipse cx="-34" cy="38" rx="9" ry="6" fill="#ff5a3a" opacity="' + (level === 1 ? 0.38 : 0.55) + '"/><ellipse cx="34" cy="38" rx="9" ry="6" fill="#ff5a3a" opacity="' + (level === 1 ? 0.38 : 0.55) + '"/>';
  if (level === 2) {
    result.front = FLAME(-26, -58, 0.8) + FLAME(0, -62, 1.15) + FLAME(26, -58, 0.8);
  }
  return result;
}
