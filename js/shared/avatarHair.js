import { OUTLINE, stroke } from "./avatarParts.js";

// Hair styles of the avatar. Each style has a front part drawn over the head (HAIR_PARTS) and, for long hair, braids and ponytails, a back part
// drawn behind it (HAIR_BACK_PARTS). Both are functions of the hair color. The head is centered on 0,0 and about 124 wide, the forehead is
// around y -14, so hair stays above that in the middle. One entry is one style: add an entry here and it is used by the look generator.

const CAP = "M-63,-14 C-64,-60 -30,-69 0,-69 C30,-69 64,-60 63,-14 Q0,-34 -63,-14Z";
const GLOSS = '<path d="M-40,-52 q16,-10 36,-10" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.3"/>';

function shape(d, color, width) {
  return '<path d="' + d + '" fill="' + color + '" ' + stroke(width === undefined ? 5 : width) + "/>";
}

function cap(color) {
  return shape(CAP, color) + GLOSS;
}

// Shaved temples: a darker, see-through strip on each side of the head.
function fadeStrips(color, top) {
  const t = top === undefined ? -62 : top;
  return (
    '<path d="M-63,-14 C-64,-40 -58,' + (t + 6) + " -46," + t + ' L-46,-30 Q-56,-26 -63,-14Z" fill="' + color + '" opacity="0.4"/>' +
    '<path d="M63,-14 C64,-40 58,' + (t + 6) + " 46," + t + ' L46,-30 Q56,-26 63,-14Z" fill="' + color + '" opacity="0.4"/>'
  );
}

function circles(color, list) {
  let out = "";
  for (const c of list) {
    out += '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="' + c[2] + '" fill="' + color + '" ' + stroke(4.5) + "/>";
  }
  return out;
}

// Rods (twists, locs, braids): list of [x1, y1, x2, y2]. An outline is drawn first, then the colored rod on top, so the rods read as shapes.
function rods(color, list, width) {
  let outline = "";
  let fill = "";
  for (const r of list) {
    const d = "M" + r[0] + "," + r[1] + " L" + r[2] + "," + r[3];
    outline += '<path d="' + d + '" stroke="' + OUTLINE + '" stroke-width="' + (width + 5) + '" stroke-linecap="round" fill="none"/>';
    fill += '<path d="' + d + '" stroke="' + color + '" stroke-width="' + width + '" stroke-linecap="round" fill="none"/>';
  }
  return outline + fill;
}

// Points on the top of the head, angle in degrees (270 is straight up), radius scale 1 is the edge of the hair.
function topPoint(angle, scale) {
  const radian = (angle * Math.PI) / 180;
  return [Math.round(60 * Math.cos(radian) * scale), Math.round(-12 + 58 * Math.sin(radian) * scale)];
}

function radialRods(color, angles, length, width, scale) {
  const list = [];
  for (const angle of angles) {
    const from = topPoint(angle, scale === undefined ? 0.95 : scale);
    const to = topPoint(angle, (scale === undefined ? 0.95 : scale) + length / 60);
    list.push([from[0], from[1], to[0], to[1]]);
  }
  return rods(color, list, width);
}

// A scrunchie or hair tie around a ponytail, bun or braid: a small rounded band with two bumps. x, y is the center, width is its width.
function tie(color, x, y, width) {
  const w = width === undefined ? 24 : width;
  return (
    '<rect x="' + (x - w / 2) + '" y="' + (y - 4) + '" width="' + w + '" height="8" rx="4" fill="' + color + '" ' + stroke(3) + "/>" +
    '<circle cx="' + (x - w / 2 + 3) + '" cy="' + y + '" r="3.5" fill="' + color + '" ' + stroke(2.5) + '/><circle cx="' + (x + w / 2 - 3) + '" cy="' + y + '" r="3.5" fill="' + color + '" ' + stroke(2.5) + "/>"
  );
}

function beads(color, points) {
  let out = "";
  for (const p of points) {
    out += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="4" fill="' + color + '" stroke="' + OUTLINE + '" stroke-width="2"/>';
  }
  return out;
}

function line(d, width, opacity) {
  return '<path d="' + d + '" fill="none" stroke="' + OUTLINE + '" stroke-width="' + width + '" stroke-linecap="round" opacity="' + opacity + '"/>';
}

// One braid as a stack of small ovals going from a start point down.
function braid(color, x, y, length, sway) {
  let out = "";
  const count = Math.round(length / 13);
  for (let i = 0; i < count; i++) {
    const px = x + (sway * i) / count;
    out += '<ellipse cx="' + px + '" cy="' + (y + i * 13) + '" rx="8" ry="8" fill="' + color + '" ' + stroke(3.5) + "/>";
  }
  return out;
}

const TOP_ANGLES = [200, 218, 236, 254, 270, 286, 304, 322, 340];

export const HAIR_PARTS = {
  bald: function () {
    return "";
  },
  buzz: function (color) {
    return shape("M-62,-20 C-62,-58 -30,-67 0,-67 C30,-67 62,-58 62,-20 Q0,-32 -62,-20Z", color, 4).replace("<path", '<path opacity="0.75"');
  },
  cap: cap,
  lowFade: function (color) {
    return fadeStrips(color) + shape("M-58,-24 C-60,-58 -30,-67 0,-67 C30,-67 60,-58 58,-24 Q0,-36 -58,-24Z", color, 4.5) + GLOSS;
  },
  highFade: function (color) {
    return fadeStrips(color, -66) + shape("M-44,-30 C-46,-62 -30,-74 0,-74 C30,-74 46,-62 44,-30 Q0,-40 -44,-30Z", color) + GLOSS;
  },
  taper: function (color) {
    return fadeStrips(color) + shape("M-60,-22 C-62,-62 -30,-70 0,-70 C30,-70 62,-62 60,-22 L44,-26 Q0,-34 -44,-26Z", color) + line("M-44,-26 Q0,-34 44,-26", 2.5, 0.5) + GLOSS;
  },
  flatTop: function (color) {
    return fadeStrips(color) + shape("M-48,-30 L-50,-82 Q-50,-86 -44,-86 H44 Q50,-86 50,-82 L48,-30 Q0,-40 -48,-30Z", color) + '<path d="M-40,-76 H-8" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.3"/>';
  },
  crop: function (color) {
    return shape("M-63,-6 C-66,-62 -30,-70 0,-70 C30,-70 66,-62 63,-6 Q50,-20 30,-24 L8,-18 L-12,-26 L-34,-20 L-50,-24 Z", color) + GLOSS;
  },
  caesar: function (color) {
    return shape("M-63,-8 C-66,-62 -30,-70 0,-70 C30,-70 66,-62 63,-8 Q52,-20 0,-22 Q-52,-20 -63,-8Z", color) + GLOSS;
  },
  waves: function (color) {
    return cap(color) + line("M-50,-30 q8,-6 16,0 t16,0 t16,0 t16,0 t16,0", 2.5, 0.45) + line("M-46,-42 q8,-6 16,0 t16,0 t16,0 t16,0 t12,0", 2.5, 0.45) + line("M-36,-54 q7,-5 14,0 t14,0 t14,0 t14,0", 2.5, 0.45);
  },
  shortAfro: function (color) {
    return shape("M-68,-10 C-78,-50 -52,-84 0,-84 C52,-84 78,-50 68,-10 Q0,-34 -68,-10Z", color) + GLOSS;
  },
  shortCurls: function (color) {
    const list = [];
    for (const angle of [200, 225, 250, 270, 290, 315, 340]) {
      const p = topPoint(angle, 1);
      list.push([p[0], p[1], 12.5]);
    }
    return circles(color, list) + shape(CAP, color, 4.5) + GLOSS;
  },
  tall: function (color) {
    return fadeStrips(color, -66) + shape("M-60,-16 C-66,-66 -42,-94 0,-94 C42,-94 66,-66 60,-16 Q0,-38 -60,-16Z", color) + '<path d="M-36,-72 q14,-12 32,-12" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.3"/>';
  },
  bigAfro: function (color) {
    return shape("M-80,-4 C-96,-60 -60,-98 0,-98 C60,-98 96,-60 80,-4 Q0,-30 -80,-4Z", color) + '<path d="M-52,-72 q20,-16 44,-16" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity="0.25"/>';
  },
  curlyTop: function (color) {
    return fadeStrips(color) + circles(color, [[-40, -48, 14], [40, -48, 14], [-24, -64, 15], [24, -64, 15], [0, -72, 15], [0, -52, 13]]);
  },
  sidePart: function (color) {
    return shape("M-64,0 C-68,-62 -30,-72 0,-72 C30,-72 66,-62 63,-14 Q36,-34 4,-42 Q-32,-34 -64,0Z", color) + line("M4,-42 Q2,-58 6,-70", 3, 0.5) + GLOSS;
  },
  slickedBack: function (color) {
    return shape("M-61,-18 C-64,-62 -30,-70 0,-70 C30,-70 64,-62 61,-18 Q0,-48 -61,-18Z", color) + '<path d="M-40,-42 q40,-16 80,0 M-30,-56 q30,-10 60,0" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity="0.3"/>';
  },
  messy: function (color) {
    return shape("M-62,-14 L-66,-52 L-52,-46 L-48,-72 L-32,-56 L-22,-82 L-8,-62 L6,-86 L18,-62 L34,-80 L40,-54 L56,-66 L58,-44 L66,-48 L62,-14 Q0,-34 -62,-14Z", color);
  },
  pompadour: function (color) {
    return fadeStrips(color) + shape("M-60,-16 C-66,-56 -50,-76 -20,-86 C10,-96 50,-86 60,-50 C64,-34 62,-24 60,-16 Q0,-38 -60,-16Z", color) + '<path d="M-40,-66 q22,-14 50,-8" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.3"/>';
  },
  undercut: function (color) {
    return fadeStrips(color, -58) + shape("M-40,-30 C-52,-70 -20,-92 14,-84 C50,-76 52,-50 44,-30 Q0,-44 -40,-30Z", color) + '<path d="M-26,-70 q12,-12 30,-12" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.3"/>';
  },
  fauxHawk: function (color) {
    return shape("M-62,-20 C-62,-58 -30,-67 0,-67 C30,-67 62,-58 62,-20 Q0,-32 -62,-20Z", color, 4).replace("<path", '<path opacity="0.45"') + shape("M-24,-22 C-30,-62 -16,-88 0,-90 C16,-88 30,-62 24,-22 Q0,-34 -24,-22Z", color);
  },
  mohawk: function (color) {
    return fadeStrips(color) + shape("M-14,-30 L-18,-92 Q0,-106 18,-92 L14,-30 Q0,-38 -14,-30Z", color);
  },
  bowl: function (color) {
    return shape("M-66,0 C-70,-62 -30,-72 0,-72 C30,-72 70,-62 66,0 L56,-8 Q40,-26 0,-26 Q-40,-26 -56,-8Z", color) + GLOSS;
  },
  shaggy: function (color) {
    return shape("M-68,6 C-74,-62 -30,-74 0,-74 C30,-74 74,-62 68,6 L58,-8 L48,2 L36,-16 L22,-4 L8,-22 L-8,-6 L-22,-20 L-36,-4 L-48,-16 L-56,0 Z", color) + GLOSS;
  },
  shortTwists: function (color) {
    return cap(color) + radialRods(color, TOP_ANGLES, 14, 9);
  },
  twistOut: function (color) {
    const list = [];
    for (const angle of [190, 210, 230, 250, 270, 290, 310, 330, 350]) {
      const p = topPoint(angle, 1.08);
      list.push([p[0], p[1], 15]);
    }
    return circles(color, list) + shape(CAP, color, 4.5) + GLOSS;
  },
  longTwists: function (color) {
    return cap(color) + radialRods(color, [220, 245, 270, 295, 320], 10, 9);
  },
  cornrows: function (color) {
    return cap(color) + line("M-38,-26 Q-34,-50 -24,-66 M-19,-28 Q-16,-50 -10,-68 M0,-30 V-68 M19,-28 Q16,-50 10,-68 M38,-26 Q34,-50 24,-66", 3, 0.5);
  },
  cornrowsPatterned: function (color) {
    return cap(color) + line("M-44,-24 Q-30,-38 -42,-50 Q-30,-60 -20,-68 M44,-24 Q30,-38 42,-50 Q30,-60 20,-68 M0,-30 V-68", 3, 0.5);
  },
  boxBraids: function (color) {
    return cap(color) + radialRods(color, [215, 235, 255, 275, 295, 315, 335], 8, 7);
  },
  fulani: function (color) {
    return cap(color) + line("M0,-28 V-68 M-18,-28 Q-16,-50 -10,-68 M18,-28 Q16,-50 10,-68", 3, 0.5) + beads("#f2c230", [[-58, 6], [-58, 24], [58, 6], [58, 24]]);
  },
  bantuKnots: function (color) {
    const list = [];
    for (const angle of [205, 230, 255, 285, 310, 335]) {
      const p = topPoint(angle, 1);
      list.push([p[0], p[1], 13]);
    }
    return circles(color, list) + shape(CAP, color, 4.5) + GLOSS;
  },
  shortLocs: function (color) {
    return cap(color) + radialRods(color, [195, 215, 235, 255, 275, 295, 315, 335, 355], 20, 10);
  },
  longLocs: function (color) {
    return cap(color) + radialRods(color, [220, 245, 270, 295, 320], 14, 10);
  },
  locsTiedUp: function (color, tieColor) {
    return cap(color) + circles(color, [[0, -86, 20]]) + tie(tieColor, 0, -68, 34) + rods(color, [[-10, -90, -4, -78], [0, -92, 0, -78], [10, -90, 4, -78]], 5);
  },
  puffs: function (color) {
    return circles(color, [[-38, -68, 19], [38, -68, 19]]) + shape(CAP, color) + GLOSS;
  },
  manBun: function (color, tieColor) {
    return cap(color) + circles(color, [[0, -84, 16]]) + tie(tieColor, 0, -69, 28);
  },
  topKnot: function (color, tieColor) {
    return fadeStrips(color, -60) + shape("M-50,-22 C-52,-58 -26,-68 0,-68 C26,-68 52,-58 50,-22 Q0,-38 -50,-22Z", color) + circles(color, [[8, -82, 13]]) + tie(tieColor, 8, -70, 24);
  },
  ponytail: function (color, tieColor) {
    return cap(color) + tie(tieColor, 46, -48, 16);
  },
  longLoose: function (color) {
    return cap(color) + line("M0,-66 V-36", 3, 0.4);
  },
  halfUp: function (color, tieColor) {
    return cap(color) + circles(color, [[0, -84, 14]]) + tie(tieColor, 0, -70, 24);
  },
  dutchBraids: function (color) {
    return cap(color) + line("M-14,-66 Q-26,-40 -56,-22 M14,-66 Q26,-40 56,-22", 3, 0.5);
  },
  singleBraid: function (color) {
    return cap(color) + line("M-8,-66 Q-30,-40 -58,-16", 3, 0.4);
  },
};

// Hair for older heads (js/shared/aging.js): a receding hairline and a horseshoe of hair on the sides. They are not picked when a look is made.
export const AGED_HAIR_PARTS = {
  receding: function (color) {
    return shape("M-63,-8 C-66,-60 -30,-69 0,-69 C30,-69 66,-60 63,-8 Q58,-24 40,-34 Q28,-46 14,-40 Q0,-32 -14,-40 Q-28,-46 -40,-34 Q-58,-24 -63,-8Z", color) + GLOSS;
  },
  horseshoe: function (color) {
    return shape("M-63,-2 C-66,-30 -62,-44 -52,-52 L-46,-38 Q-50,-22 -54,-12 L-56,-2Z M63,-2 C66,-30 62,-44 52,-52 L46,-38 Q50,-22 54,-12 L56,-2Z", color, 4.5) + shape("M-50,-52 Q0,-80 50,-52 L48,-46 Q0,-68 -48,-46Z", color, 4).replace("<path", '<path opacity="0.9"');
  },
};

export const HAIR_BACK_PARTS = {
  longTwists: function (color) {
    const left = [];
    const right = [];
    for (let i = 0; i < 4; i++) {
      left.push([-52 - i * 4, -30 + i * 8, -66 - i * 4, 62 + i * 4]);
      right.push([52 + i * 4, -30 + i * 8, 66 + i * 4, 62 + i * 4]);
    }
    return rods(color, left.concat(right), 10);
  },
  boxBraids: function (color) {
    const list = [];
    for (let i = 0; i < 6; i++) {
      list.push([-50 - i * 3, -30 + i * 6, -62 - i * 3, 64 + (i % 2) * 8]);
      list.push([50 + i * 3, -30 + i * 6, 62 + i * 3, 64 + (i % 2) * 8]);
    }
    return rods(color, list, 7) + beads("#ffffff", [[-62, 70], [-71, 74], [62, 70], [71, 74]]);
  },
  fulani: function (color) {
    return (
      rods(color, [[-56, -2, -62, 56], [-52, -2, -54, 56], [56, -2, 62, 56], [52, -2, 54, 56]], 8) +
      beads("#f2c230", [[-62, 52], [-54, 52], [62, 52], [54, 52]])
    );
  },
  shortLocs: function (color) {
    return rods(color, [[-56, -10, -66, 16], [56, -10, 66, 16]], 10);
  },
  longLocs: function (color) {
    const list = [];
    for (let i = 0; i < 5; i++) {
      list.push([-54 - i * 3, -30 + i * 8, -66 - i * 4, 70 + (i % 2) * 6]);
      list.push([54 + i * 3, -30 + i * 8, 66 + i * 4, 70 + (i % 2) * 6]);
    }
    return rods(color, list, 11);
  },
  ponytail: function (color) {
    return shape("M44,-50 Q84,-62 80,-8 Q78,16 66,36 Q70,-6 54,-28Z", color);
  },
  longLoose: function (color) {
    return shape("M-62,-24 C-86,20 -78,72 -58,86 L-36,62 L-40,0Z", color) + shape("M62,-24 C86,20 78,72 58,86 L36,62 L40,0Z", color);
  },
  halfUp: function (color) {
    return shape("M-62,-24 C-86,20 -78,72 -58,86 L-36,62 L-40,0Z", color) + shape("M62,-24 C86,20 78,72 58,86 L36,62 L40,0Z", color);
  },
  dutchBraids: function (color, tieColor) {
    return braid(color, -58, -6, 70, -6) + braid(color, 58, -6, 70, 6) + tie(tieColor, -64, 60, 18) + tie(tieColor, 64, 60, 18);
  },
  singleBraid: function (color, tieColor) {
    return braid(color, -62, -8, 80, -8) + tie(tieColor, -70, 72, 18);
  },
};
