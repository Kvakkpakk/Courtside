// The parts library of the avatar (Ola's design). Every kind of part is a registry: one entry is one part, and the recipe in player.look
// points at entries by id. To add a hair style, a shoe, a mouth and so on, add one entry here: js/generation/look.js picks from the
// ids of each registry, and js/shared/avatar.js draws whatever the recipe points at. Colors and weights are in data/player/avatarConfig.js.

import { OUTLINE_SCALE, COURT_OUTLINE_SCALE } from "../../data/player/avatarConfig.js";

export const OUTLINE = "#1f1b3a";

let currentScale = OUTLINE_SCALE;

// Draws something with the court's thinner outline (the drawing is synchronous, so the scale is only changed while it runs).
export function withCourtOutline(draw) {
  currentScale = COURT_OUTLINE_SCALE;
  try {
    return draw();
  } finally {
    currentScale = OUTLINE_SCALE;
  }
}

export function stroke(width) {
  return 'stroke="' + OUTLINE + '" stroke-width="' + (Math.round(width * currentScale * 100) / 100) + '" stroke-linejoin="round"';
}

// The width of the outline stroke under a limb: the limb's own width plus the outline on both sides (5 on each side in the first design).
export function limbOutline(inner, side = 5) {
  return Math.round((inner + 2 * side * currentScale) * 100) / 100;
}

// Face shapes: the head outline is the same dome on top and a different lower half. scaleX stretches the whole head sideways.
const HEAD_TOP = "M-62,10 C-66,-60 -30,-68 0,-68 C30,-68 66,-60 62,10";
export const FACE_SHAPE_PARTS = {
  round: { scaleX: 1, lower: "C60,48 30,58 0,58 C-30,58 -60,48 -62,10Z" },
  wide: { scaleX: 1.08, lower: "C60,48 30,58 0,58 C-30,58 -60,48 -62,10Z" },
  narrow: { scaleX: 0.93, lower: "C60,48 30,58 0,58 C-30,58 -60,48 -62,10Z" },
  square: { scaleX: 1, lower: "C62,40 56,58 40,58 H-40 C-56,58 -62,40 -62,10Z" },
  squareWide: { scaleX: 1.07, lower: "C62,40 56,58 40,58 H-40 C-56,58 -62,40 -62,10Z" },
  pointed: { scaleX: 1, lower: "C58,34 24,62 0,66 C-24,62 -58,34 -62,10Z" },
  long: { scaleX: 1, lower: "C56,46 30,66 0,66 C-30,66 -56,46 -62,10Z" },
  longNarrow: { scaleX: 0.92, lower: "C56,46 30,66 0,66 C-30,66 -56,46 -62,10Z" },
  chubby: { scaleX: 1, lower: "C70,36 46,58 0,58 C-46,58 -70,36 -62,10Z" },
  jaw: { scaleX: 1, lower: "C60,36 52,58 34,60 H-34 C-52,58 -60,36 -62,10Z" },
  diamond: { scaleX: 1, lower: "C64,28 40,52 0,62 C-40,52 -64,28 -62,10Z" },
};

export function getHeadPath(shapeId) {
  return HEAD_TOP + " " + FACE_SHAPE_PARTS[shapeId].lower;
}

// Eyes: each style is a function that draws one eye at x = center, y = 20 (side is -1 for the left eye, 1 for the right).
function glint(cx, y, r) {
  return '<circle cx="' + (cx + 3) + '" cy="' + y + '" r="' + (r === undefined ? 3.5 : r) + '" fill="#fff"/>';
}
function ink(shapeMarkup) {
  return shapeMarkup.replace("/>", ' fill="' + OUTLINE + '"/>');
}
export const EYE_PARTS = {
  oval: function (cx) {
    return '<ellipse cx="' + cx + '" cy="20" rx="11" ry="13" fill="' + OUTLINE + '"/>' + glint(cx, 15);
  },
  round: function (cx) {
    return '<circle cx="' + cx + '" cy="20" r="12" fill="' + OUTLINE + '"/>' + glint(cx, 15);
  },
  narrow: function (cx) {
    return '<ellipse cx="' + cx + '" cy="21" rx="12" ry="9" fill="' + OUTLINE + '"/>' + glint(cx, 17, 3);
  },
  sleepy: function (cx) {
    return '<path d="M' + (cx - 11) + ",19 H" + (cx + 11) + " A11,11 0 0 1 " + (cx - 11) + ',19Z" fill="' + OUTLINE + '"/><path d="M' + (cx - 14) + ",19 H" + (cx + 14) + '" stroke="' + OUTLINE + '" stroke-width="4" stroke-linecap="round"/>' + glint(cx, 22, 2.8);
  },
  bigEyes: function (cx) {
    return '<circle cx="' + cx + '" cy="20" r="14" fill="#fff" stroke="' + OUTLINE + '" stroke-width="3.5"/><circle cx="' + cx + '" cy="21" r="8" fill="' + OUTLINE + '"/>' + glint(cx, 17, 3);
  },
  dots: function (cx) {
    return '<circle cx="' + cx + '" cy="21" r="6.5" fill="' + OUTLINE + '"/>';
  },
  slantUp: function (cx, side) {
    return '<ellipse cx="' + cx + '" cy="21" rx="12" ry="8.5" transform="rotate(' + -side * -13 + " " + cx + ' 21)" fill="' + OUTLINE + '"/>' + glint(cx, 18, 3);
  },
  slantDown: function (cx, side) {
    return '<ellipse cx="' + cx + '" cy="21" rx="12" ry="8.5" transform="rotate(' + -side * 13 + " " + cx + ' 21)" fill="' + OUTLINE + '"/>' + glint(cx, 18, 3);
  },
  bigShine: function (cx) {
    return '<ellipse cx="' + cx + '" cy="20" rx="12" ry="14" fill="' + OUTLINE + '"/><circle cx="' + (cx + 4) + '" cy="14" r="4.5" fill="#fff"/><circle cx="' + (cx - 4) + '" cy="26" r="2.5" fill="#fff"/>';
  },
  lidded: function (cx) {
    return '<ellipse cx="' + cx + '" cy="21" rx="11" ry="11" fill="' + OUTLINE + '"/><path d="M' + (cx - 14) + ",15 H" + (cx + 14) + '" stroke="' + OUTLINE + '" stroke-width="5" stroke-linecap="round"/>' + glint(cx, 20, 3);
  },
};

// Mouths: each has a drawing for a neutral face and for an intense face (a set jaw).
function mouthLine(d, width) {
  return '<path d="' + d + '" fill="none" stroke="' + OUTLINE + '" stroke-width="' + (width === undefined ? 4 : width) + '" stroke-linecap="round" stroke-linejoin="round"/>';
}
const MOUTH_FLAT = mouthLine("M-7,43 h14");
const TEETH_CLENCHED = '<rect x="-12" y="38" width="24" height="9" rx="3" fill="#fff" stroke="' + OUTLINE + '" stroke-width="3.5"/><path d="M-6,38 v9 M0,38 v9 M6,38 v9" stroke="' + OUTLINE + '" stroke-width="2"/>';
export const MOUTH_PARTS = {
  smile: { neutral: mouthLine("M-8,42 q8,5 16,0"), intense: MOUTH_FLAT },
  flat: { neutral: MOUTH_FLAT, intense: MOUTH_FLAT },
  smirk: { neutral: mouthLine("M-8,43 q10,6 17,-3"), intense: mouthLine("M-8,43 q10,6 17,-3") },
  smirkLeft: { neutral: mouthLine("M8,43 q-10,6 -17,-3"), intense: mouthLine("M8,43 q-10,6 -17,-3") },
  grin: { neutral: '<path d="M-12,38 Q0,54 12,38Z" fill="#fff" stroke="' + OUTLINE + '" stroke-width="3.5" stroke-linejoin="round"/><path d="M-9,43 H9" stroke="' + OUTLINE + '" stroke-width="2"/>', intense: TEETH_CLENCHED },
  smallO: { neutral: '<ellipse cx="0" cy="44" rx="4.5" ry="5.5" fill="' + OUTLINE + '"/>', intense: MOUTH_FLAT },
  frown: { neutral: mouthLine("M-8,46 q8,-5 16,0"), intense: mouthLine("M-8,46 q8,-5 16,0") },
  toothy: { neutral: mouthLine("M-10,40 q10,5 20,0") + '<path d="M-6,43 h12 v6.5 h-12Z M0,43 v6.5" fill="#fff" stroke="' + OUTLINE + '" stroke-width="2" stroke-linejoin="round"/>', intense: MOUTH_FLAT },
  wideSmile: { neutral: mouthLine("M-14,38 Q0,56 14,38"), intense: MOUTH_FLAT },
  openSmile: { neutral: '<path d="M-11,39 Q0,56 11,39Z" fill="' + OUTLINE + '" stroke="' + OUTLINE + '" stroke-width="3" stroke-linejoin="round"/><ellipse cx="0" cy="48" rx="5" ry="3" fill="#e86a7a"/>', intense: MOUTH_FLAT },
  pout: { neutral: '<ellipse cx="0" cy="44" rx="6" ry="3.5" fill="none" stroke="' + OUTLINE + '" stroke-width="3.5"/>', intense: '<ellipse cx="0" cy="44" rx="6" ry="3.5" fill="none" stroke="' + OUTLINE + '" stroke-width="3.5"/>' },
  tinyDot: { neutral: '<circle cx="0" cy="44" r="2.8" fill="' + OUTLINE + '"/>', intense: '<circle cx="0" cy="44" r="2.8" fill="' + OUTLINE + '"/>' },
  wavy: { neutral: mouthLine("M-9,43 q3,-4 6,0 t6,0 t6,0", 3.5), intense: mouthLine("M-9,43 q3,-4 6,0 t6,0 t6,0", 3.5) },
};

// Headwear is drawn over the hair, called with its color. covers: true means it hides the front hair (durag, bandana); the back hair
// of long styles still shows.
export const HEADWEAR_PARTS = {
  band: {
    covers: false,
    draw: function (color) {
      return '<path d="M-64,-10 Q0,-30 64,-10 L64,2 Q0,-18 -64,2Z" fill="' + color + '" ' + stroke(4.5) + "/>";
    },
  },
  thickBand: {
    covers: false,
    draw: function (color) {
      return '<path d="M-64,-20 Q0,-40 64,-20 L64,6 Q0,-14 -64,6Z" fill="' + color + '" ' + stroke(4.5) + '/><path d="M-50,-18 Q-20,-30 10,-30" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.3"/>';
    },
  },
  doubleBand: {
    covers: false,
    draw: function (color) {
      return '<path d="M-64,-18 Q0,-38 64,-18 L64,-10 Q0,-30 -64,-10Z" fill="' + color + '" ' + stroke(4) + '/><path d="M-64,-2 Q0,-22 64,-2 L64,6 Q0,-14 -64,6Z" fill="' + color + '" ' + stroke(4) + "/>";
    },
  },
  durag: {
    covers: true,
    draw: function (color) {
      return (
        '<path d="M-63,-12 C-64,-60 -30,-69 0,-69 C30,-69 64,-60 63,-12 Q0,-30 -63,-12Z" fill="' + color + '" ' + stroke(5) + "/>" +
        '<path d="M0,-66 V-24" fill="none" stroke="' + OUTLINE + '" stroke-width="2.5" opacity="0.5"/>' +
        '<path d="M-64,-14 Q0,-34 64,-14 L64,-4 Q0,-24 -64,-4Z" fill="' + color + '" ' + stroke(4) + '/><path d="M-44,-52 q14,-10 30,-12" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.3"/>'
      );
    },
  },
  cap: {
    covers: true,
    draw: function (color) {
      return (
        '<path d="M-63,-12 C-64,-62 -30,-70 0,-70 C30,-70 64,-62 63,-12 Q0,-26 -63,-12Z" fill="' + color + '" ' + stroke(5) + "/>" +
        '<path d="M0,-69 V-22 M-30,-64 Q-24,-40 -22,-20 M30,-64 Q24,-40 22,-20" fill="none" stroke="' + OUTLINE + '" stroke-width="2.5" opacity="0.4"/>' +
        '<circle cx="0" cy="-69" r="5" fill="' + color + '" ' + stroke(3.5) + '/><circle cx="0" cy="-40" r="7" fill="#fff" opacity="0.85"/>' +
        '<path d="M-56,-12 Q0,-20 56,-12 Q58,2 0,6 Q-58,2 -56,-12Z" fill="' + color + '" ' + stroke(4.5) + '/><path d="M-40,-8 Q0,-14 40,-8" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity="0.3"/>'
      );
    },
  },
  capBackwards: {
    covers: true,
    draw: function (color) {
      return (
        '<path d="M-63,-12 C-64,-62 -30,-70 0,-70 C30,-70 64,-62 63,-12 Q0,-26 -63,-12Z" fill="' + color + '" ' + stroke(5) + "/>" +
        '<path d="M0,-69 V-30 M-30,-64 Q-24,-44 -22,-30 M30,-64 Q24,-44 22,-30" fill="none" stroke="' + OUTLINE + '" stroke-width="2.5" opacity="0.4"/>' +
        '<circle cx="0" cy="-69" r="5" fill="' + color + '" ' + stroke(3.5) + '/>' +
        '<path d="M-30,-24 Q0,-34 30,-24 L30,-14 Q0,-24 -30,-14Z" fill="' + color + '" ' + stroke(3.5) + '/><path d="M-30,-19 Q0,-29 30,-19" fill="none" stroke="' + OUTLINE + '" stroke-width="2" stroke-dasharray="4 4" opacity="0.6"/>'
      );
    },
  },
  beanie: {
    covers: true,
    draw: function (color) {
      return (
        '<path d="M-64,-8 C-66,-70 -30,-84 0,-84 C30,-84 66,-70 64,-8 Q0,-26 -64,-8Z" fill="' + color + '" ' + stroke(5) + "/>" +
        '<path d="M-65,-16 Q0,-34 65,-16 L65,0 Q0,-18 -65,0Z" fill="' + color + '" ' + stroke(4.5) + '/><path d="M-65,-16 Q0,-34 65,-16 L65,0 Q0,-18 -65,0Z" fill="#fff" opacity="0.15"/>' +
        '<path d="M-48,-22 v14 M-32,-27 v15 M-16,-30 v16 M0,-31 v16 M16,-30 v16 M32,-27 v15 M48,-22 v14" fill="none" stroke="' + OUTLINE + '" stroke-width="2.5" opacity="0.35"/>' +
        '<path d="M-40,-64 q14,-12 32,-14" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.3"/>'
      );
    },
  },
  beaniePom: {
    covers: true,
    draw: function (color) {
      return (
        '<path d="M-64,-8 C-66,-70 -30,-84 0,-84 C30,-84 66,-70 64,-8 Q0,-26 -64,-8Z" fill="' + color + '" ' + stroke(5) + "/>" +
        '<path d="M-65,-16 Q0,-34 65,-16 L65,0 Q0,-18 -65,0Z" fill="' + color + '" ' + stroke(4.5) + '/><path d="M-65,-16 Q0,-34 65,-16 L65,0 Q0,-18 -65,0Z" fill="#fff" opacity="0.15"/>' +
        '<path d="M-48,-22 v14 M-32,-27 v15 M-16,-30 v16 M0,-31 v16 M16,-30 v16 M32,-27 v15 M48,-22 v14" fill="none" stroke="' + OUTLINE + '" stroke-width="2.5" opacity="0.35"/>' +
        '<circle cx="0" cy="-90" r="12" fill="#fff" ' + stroke(4.5) + "/>"
      );
    },
  },
  bandana: {
    covers: true,
    draw: function (color) {
      let dots = "";
      for (const d of [[-40, -34], [-20, -50], [0, -40], [22, -52], [40, -34], [-8, -60], [-52, -48], [52, -46]]) {
        dots += '<circle cx="' + d[0] + '" cy="' + d[1] + '" r="3.5" fill="#fff" opacity="0.85"/>';
      }
      return (
        '<path d="M-64,-10 C-64,-60 -30,-69 0,-69 C30,-69 64,-60 64,-10 Q0,-28 -64,-10Z" fill="' + color + '" ' + stroke(5) + "/>" + dots +
        '<path d="M-64,-12 Q0,-32 64,-12 L64,-2 Q0,-22 -64,-2Z" fill="' + color + '" ' + stroke(4) + "/>" +
        '<path d="M58,-12 L76,-24 L74,-4Z" fill="' + color + '" ' + stroke(3.5) + '/><circle cx="60" cy="-10" r="6" fill="' + color + '" ' + stroke(3.5) + "/>"
      );
    },
  },
};

// A wristband sits on the forearm just above the hand. angle turns it with the arm.
export const WRISTBAND_PARTS = {
  band: function (color, x, y, angle) {
    return '<rect x="-13" y="-5" width="26" height="10" rx="4" transform="translate(' + x + "," + y + ") rotate(" + angle + ')" fill="' + color + '" ' + stroke(4) + "/>";
  },
};

// Shoes are drawn around 0,0 on the right foot (the left is mirrored). Colors c: upper, sole and accent. low: true for shoes that leave the shin bare.
const LACES = '<path d="M-6,-16 l8,0 M-6,-9 l10,0" stroke="' + OUTLINE + '" stroke-width="2.5" stroke-linecap="round"/>';
export const SHOE_PARTS = {
  highTop: {
    low: false,
    draw: function (c) {
      return '<path d="M-14,-12 Q-14,-22 -2,-22 L6,-22 Q10,-22 10,-14 Q32,-10 32,4 Q32,10 24,10 H-12 Q-18,10 -16,2Z" fill="' + c.upper + '" ' + stroke(4.5) + '/><path d="M-17,4 H34 Q36,16 24,16 H-12 Q-20,16 -17,4Z" fill="' + c.sole + '" ' + stroke(4.5) + "/>" + LACES;
    },
  },
  lowTop: {
    low: true,
    draw: function (c) {
      return '<path d="M-14,-6 Q-14,-12 -4,-12 L4,-12 Q9,-12 12,-5 Q32,-3 33,5 Q33,10 26,10 H-12 Q-18,10 -16,2Z" fill="' + c.upper + '" ' + stroke(4.5) + '/><path d="M-17,6 H35 Q36,15 26,15 H-12 Q-19,15 -17,6Z" fill="' + c.sole + '" ' + stroke(4.5) + '/><path d="M-2,-8 Q8,2 22,2" fill="none" stroke="' + c.accent + '" stroke-width="4" stroke-linecap="round"/><path d="M14,-1 h6 M12,-5 h6" stroke="' + OUTLINE + '" stroke-width="2.2" stroke-linecap="round"/>';
    },
  },
  chunky: {
    low: false,
    draw: function (c) {
      return '<path d="M-15,-14 Q-15,-26 -2,-26 L8,-26 Q12,-26 12,-14 Q36,-12 36,0 Q36,6 28,6 H-12 Q-18,6 -16,-2Z" fill="' + c.upper + '" ' + stroke(4.5) + '/><path d="M-18,2 H38 Q40,19 27,19 H-14 Q-22,19 -18,2Z" fill="' + c.sole + '" ' + stroke(4.5) + '/><path d="M12,-12 Q28,-12 33,0 H12Z" fill="' + c.accent + '" ' + stroke(3) + '/><path d="M-6,-20 l8,0 M-6,-13 l10,0" stroke="' + OUTLINE + '" stroke-width="2.5" stroke-linecap="round"/>';
    },
  },
  strap: {
    low: false,
    draw: function (c) {
      return '<path d="M-14,-8 Q-14,-18 -2,-18 L6,-18 Q10,-18 11,-10 Q32,-8 32,4 Q32,10 24,10 H-12 Q-18,10 -16,2Z" fill="' + c.upper + '" ' + stroke(4.5) + '/><path d="M-17,4 H34 Q36,16 24,16 H-12 Q-20,16 -17,4Z" fill="' + c.sole + '" ' + stroke(4.5) + '/><path d="M-8,-6 L16,-9 V-1 L-8,2Z" fill="' + c.accent + '" ' + stroke(4) + '/><path d="M-2,-4 l0,5 M4,-5 l0,5" stroke="' + OUTLINE + '" stroke-width="2" stroke-linecap="round"/>';
    },
  },
  runner: {
    low: true,
    draw: function (c) {
      return '<path d="M-15,-4 Q-15,-12 -5,-12 L4,-12 Q10,-12 14,-4 Q36,0 39,6 Q39,10 31,10 H-12 Q-19,10 -17,2Z" fill="' + c.upper + '" ' + stroke(4.5) + '/><path d="M-17,6 H38 Q40,14 31,14 H-12 Q-20,14 -17,6Z" fill="' + c.sole + '" ' + stroke(4.5) + '/><path d="M-12,-2 Q-2,6 14,2 Q26,0 34,6" fill="none" stroke="' + c.accent + '" stroke-width="4" stroke-linecap="round"/>';
    },
  },
  slide: {
    low: true,
    draw: function (c, skin) {
      return '<path d="M-12,-3 Q-12,-9 -2,-9 H22 Q33,-9 33,2 V6 H-12Z" fill="' + skin + '" ' + stroke(4.5) + '/><path d="M-16,6 H34 Q38,6 38,12 Q38,17 32,17 H-12 Q-18,17 -16,6Z" fill="' + c.sole + '" ' + stroke(4.5) + '/><path d="M2,-10 H15 V7 H2Z" fill="' + c.upper + '" ' + stroke(4) + '/><path d="M24,-4 v8 M29,-3 v7" stroke="' + OUTLINE + '" stroke-width="2" stroke-linecap="round"/>';
    },
  },
  canvas: {
    low: true,
    draw: function (c) {
      return '<path d="M-14,-6 Q-14,-12 -4,-12 L4,-12 Q9,-12 12,-5 Q32,-3 33,5 Q33,10 26,10 H-12 Q-18,10 -16,2Z" fill="' + c.upper + '" ' + stroke(4.5) + '/><path d="M18,-3 Q32,-2 33,5 Q33,10 26,10 H16Z" fill="' + c.accent + '" ' + stroke(3.5) + '/><path d="M-17,7 H35 Q36,14 26,14 H-12 Q-19,14 -17,7Z" fill="' + c.sole + '" ' + stroke(4) + '/><path d="M-4,-8 l4,3 M2,-9 l4,3" stroke="' + OUTLINE + '" stroke-width="2.2" stroke-linecap="round"/>';
    },
  },
  wingHigh: {
    low: false,
    draw: function (c) {
      return '<path d="M-14,-12 Q-14,-24 -2,-24 L6,-24 Q10,-24 10,-14 Q32,-10 32,4 Q32,10 24,10 H-12 Q-18,10 -16,2Z" fill="' + c.upper + '" ' + stroke(4.5) + '/><path d="M-17,4 H34 Q36,16 24,16 H-12 Q-20,16 -17,4Z" fill="' + c.sole + '" ' + stroke(4.5) + '/><path d="M-14,-16 L-30,-28 L-26,-8 L-16,-4Z" fill="' + c.accent + '" ' + stroke(3.5) + '/><path d="M-4,-16 l8,0 M-4,-9 l10,0" stroke="' + OUTLINE + '" stroke-width="2.5" stroke-linecap="round"/>';
    },
  },
  platform: {
    low: true,
    draw: function (c) {
      return '<path d="M-14,-8 Q-14,-14 -4,-14 L4,-14 Q9,-14 12,-6 Q32,-4 33,2 Q33,6 26,6 H-12 Q-18,6 -16,0Z" fill="' + c.upper + '" ' + stroke(4.5) + '/><path d="M-18,4 H36 Q38,22 28,22 H-14 Q-22,22 -18,4Z" fill="' + c.sole + '" ' + stroke(4.5) + '/><path d="M-12,13 H30" stroke="' + c.accent + '" stroke-width="4" stroke-linecap="round"/>';
    },
  },
  velcro: {
    low: false,
    draw: function (c) {
      return '<path d="M-14,-10 Q-14,-20 -2,-20 L6,-20 Q10,-20 11,-12 Q32,-10 32,4 Q32,10 24,10 H-12 Q-18,10 -16,2Z" fill="' + c.upper + '" ' + stroke(4.5) + '/><path d="M-17,4 H34 Q36,16 24,16 H-12 Q-20,16 -17,4Z" fill="' + c.sole + '" ' + stroke(4.5) + '/><path d="M-12,-12 L8,-14 V-8 L-12,-6Z M-12,-2 L12,-4 V2 L-12,4Z" fill="' + c.accent + '" ' + stroke(3.5) + "/>";
    },
  },
  sock: {
    low: false,
    draw: function (c) {
      return '<path d="M-13,-14 Q-13,-20 -2,-20 L6,-20 Q9,-20 9,-14 Q32,-10 32,3 Q32,8 24,8 H-12 Q-17,8 -15,2Z" fill="' + c.upper + '" ' + stroke(4.5) + '/><path d="M-14,-23 H10 V-14 H-14Z" fill="' + c.accent + '" ' + stroke(3.5) + '/><path d="M-10,-22 v8 M-5,-22 v8 M0,-22 v8 M5,-22 v8" stroke="' + OUTLINE + '" stroke-width="1.8" opacity="0.5"/><path d="M-16,6 H34 Q35,13 25,13 H-12 Q-19,13 -16,6Z" fill="' + c.sole + '" ' + stroke(4) + "/>";
    },
  },
  spike: {
    low: false,
    draw: function (c) {
      return '<path d="M-16,-20 L8,-22 L12,-12 L34,-4 L36,8 H-14 L-20,-2Z" fill="' + c.upper + '" ' + stroke(4.5) + '/><path d="M-20,6 L-24,18 H38 L36,6Z" fill="' + c.sole + '" ' + stroke(4.5) + '/><path d="M-2,-14 L18,-2 L-4,0Z" fill="' + c.accent + '" ' + stroke(3.5) + '/><path d="M-20,-2 L-30,6 L-18,8Z" fill="' + c.accent + '" ' + stroke(3.5) + "/>";
    },
  },
  stripe: {
    low: false,
    draw: function (c) {
      return '<path d="M-14,-12 Q-14,-22 -2,-22 L6,-22 Q10,-22 10,-14 Q32,-10 32,4 Q32,10 24,10 H-12 Q-18,10 -16,2Z" fill="' + c.upper + '" ' + stroke(4.5) + '/><path d="M-4,8 L8,-18 M4,8 L16,-12" stroke="' + c.accent + '" stroke-width="4.5" stroke-linecap="round"/><path d="M-17,4 H34 Q36,16 24,16 H-12 Q-20,16 -17,4Z" fill="' + c.sole + '" ' + stroke(4.5) + '/><path d="M-9,-16 l5,0 M-9,-10 l6,0" stroke="' + OUTLINE + '" stroke-width="2.2" stroke-linecap="round"/>';
    },
  },
  toeCap: {
    low: false,
    draw: function (c) {
      return '<path d="M-14,-12 Q-14,-20 -2,-20 L6,-20 Q10,-20 10,-12 Q34,-10 34,4 Q34,10 26,10 H-12 Q-18,10 -16,2Z" fill="' + c.upper + '" ' + stroke(4.5) + '/><path d="M14,-9 Q34,-8 34,4 Q34,10 26,10 H12Z" fill="' + c.accent + '" ' + stroke(4) + '/><path d="M-17,4 H35 Q37,16 25,16 H-12 Q-20,16 -17,4Z" fill="' + c.sole + '" ' + stroke(4.5) + "/>" + LACES;
    },
  },
};
