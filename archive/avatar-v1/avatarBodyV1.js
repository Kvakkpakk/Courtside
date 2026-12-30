import { OUTLINE, stroke, limbOutline } from "../../js/shared/avatarParts.js";

// The body parts of the avatar (Ola's design): jersey patterns, jersey cuts, builds, arm gear and the towel. A kit is
// { jersey, shorts, trim, pattern, numberColor } and belongs to a team (js/generation/kit.js). Same rules as avatarParts.js: one registry per kind.

let bodyCount = 0;
export function nextBodyId() {
  bodyCount += 1;
  return "avatar-body-" + bodyCount;
}

export const TORSO_PATH = "M-36,56 Q0,46 36,56 Q41,84 38,112 Q0,122 -38,112 Q-41,84 -36,56Z";

// Jersey patterns are drawn in the trim color inside the torso. Called with the trim color.
export const PATTERN_PARTS = {
  solid: function () {
    return "";
  },
  sideStripes: function (t) {
    return '<path d="M-33,48 H-26 V124 H-33Z M26,48 H33 V124 H26Z" fill="' + t + '"/>';
  },
  sidePanels: function (t) {
    return '<path d="M-46,48 H-25 V124 H-46Z M25,48 H46 V124 H25Z" fill="' + t + '"/>';
  },
  topBand: function (t) {
    return '<path d="M-46,56 H46 V64 H-46Z" fill="' + t + '"/>';
  },
  yoke: function (t) {
    return '<path d="M-46,46 H46 V62 Q0,72 -46,62Z" fill="' + t + '"/>';
  },
  pinstripes: function (t) {
    let out = "";
    for (let x = -30; x <= 30; x += 10) {
      out += '<path d="M' + x + ",48 V124" + '" stroke="' + t + '" stroke-width="2.2" opacity="0.75"/>';
    }
    return out;
  },
  hoops: function (t) {
    return '<path d="M-46,64 H46 V70 H-46Z M-46,96 H46 V102 H-46Z M-46,110 H46 V116 H-46Z" fill="' + t + '"/>';
  },
  chevron: function (t) {
    return '<path d="M-46,56 L0,80 L46,56 V64 L0,88 L-46,64Z" fill="' + t + '"/>';
  },
  sash: function (t) {
    return '<path d="M-46,62 L-34,50 L46,104 V118 Z" fill="' + t + '"/>';
  },
};

// Builds: torso width, hip width (shorts) and how far the arms move out. Later the build follows from the player's weight and height.
export const BUILD_PARTS = {
  lean: { torso: 0.88, hips: 0.9 },
  average: { torso: 1, hips: 1 },
  strong: { torso: 1.12, hips: 1.08 },
  heavy: { torso: 1.26, hips: 1.2 },
};

// Jersey cuts: tank (the default), shooting shirt (short sleeves in the jersey color) and undershirt (long sleeves under the tank).
export const CUT_PARTS = {
  tank: { sleeveFrom: null },
  shooting: { sleeveFrom: 0.02, sleeveTo: 0.4, color: "jersey" },
  undershirt: { sleeveFrom: 0.02, sleeveTo: 0.93, color: "under" },
};

// Arm paths per pose (left arm; the right arm is the mirror). dx moves the arm out for wider builds.
const ARM_POINTS = {
  stand: [[-34, 64], [-50, 80], [-48, 102]],
  hold: [[-34, 64], [-58, 98], [-24, 108]],
};
// More arm poses for the portraits (data/media/poseConfig.js). Each side has its own three points (shoulder, bend, hand), and the hand sits at the last point.
// A point on the outer side moves out with a wider build (dx times outer), a point across the body does not move.
const SIDED_POSES = {
  crossed: { left: [[-34, 64], [-46, 98], [22, 88]], right: [[34, 64], [46, 102], [-22, 98]], outer: 0.4 },
  hips: { left: [[-34, 64], [-66, 88], [-36, 106]], right: [[34, 64], [66, 88], [36, 106]], outer: 1 },
  cheer: { left: [[-34, 64], [-78, 52], [-82, 6]], right: [[34, 64], [78, 52], [82, 6]], outer: 0.5 },
  fist: { left: [[-34, 64], [-50, 80], [-48, 102]], right: [[34, 64], [80, 50], [80, 8]], outer: 0.5 },
  point: { left: [[-34, 64], [-50, 80], [-48, 102]], right: [[34, 64], [62, 62], [86, 56]], outer: 0.5 },
  clap: { left: [[-34, 64], [-44, 92], [-8, 90]], right: [[34, 64], [44, 92], [8, 90]], outer: 0.4 },
  rest: { left: [[-34, 64], [-66, 70], [-85, 80]], right: [[34, 64], [66, 70], [85, 80]], outer: 0.3 },
  shrug: { left: [[-34, 64], [-62, 84], [-60, 62]], right: [[34, 64], [62, 84], [60, 62]], outer: 0.8 },
};
export const EXTRA_ARM_POSES = Object.keys(SIDED_POSES);

function getSidedPoints(pose, side, dx) {
  const entry = SIDED_POSES[pose];
  return entry[side === -1 ? "left" : "right"].map(function (p, i) {
    const outward = Math.sign(p[0]) === side;
    return [p[0] + (outward ? side * dx * entry.outer * (i === 0 ? 1 : 0.8) : 0), p[1]];
  });
}

// Where the hand goes for a pose with its own arms: { x, y, flip } for the side (-1 left, 1 right).
export function getHandSpot(pose, side, dx) {
  const points = getSidedPoints(pose, side, dx);
  const last = points[2];
  return { x: last[0], y: last[1] + 6, flip: side === -1 ? 1 : -1 };
}

export function armPath(pose, side, dx) {
  if (SIDED_POSES[pose] !== undefined) {
    const points = getSidedPoints(pose, side, dx);
    return "M" + points[0][0] + "," + points[0][1] + " Q" + points[1][0] + "," + points[1][1] + " " + points[2][0] + "," + points[2][1];
  }
  const shift = pose === "hold" ? dx * 0.3 : dx;
  const points = ARM_POINTS[pose].map(function (p, i) {
    const x = Math.abs(p[0]) + (i === 0 ? dx : shift);
    return [side * x, p[1]];
  });
  return "M" + points[0][0] + "," + points[0][1] + " Q" + points[1][0] + "," + points[1][1] + " " + points[2][0] + "," + points[2][1];
}

// A sleeve or pad on part of an arm: from and to are fractions (0 shoulder, 1 hand) of the arm path.
function armPiece(d, from, to, color, width) {
  const length = to - from;
  return '<path d="' + d + '" pathLength="100" fill="none" stroke="' + color + '" stroke-width="' + width + '" stroke-dasharray="' + length * 100 + ' 300" stroke-dashoffset="' + -from * 100 + '" stroke-linecap="butt"/>';
}
function armPad(d, from, to, color) {
  const length = to - from;
  return '<path d="' + d + '" pathLength="100" fill="none" stroke="' + OUTLINE + '" stroke-width="' + limbOutline(20, 3.5) + '" stroke-dasharray="' + length * 100 + ' 300" stroke-dashoffset="' + -from * 100 + '" stroke-linecap="butt"/>' + armPiece(d, from, to, color, 20);
}

// All the sleeves and gear on the arms. look.armGear: { shootingSleeve: { side, color } | null, armSleeves: color | null, elbowPad: { side, color } | null }.
export function drawArmGear(look, kit, pose, dx) {
  let out = "";
  const cut = CUT_PARTS[look.jerseyCut === undefined ? "tank" : look.jerseyCut];
  const gear = look.armGear === undefined ? { shootingSleeve: null, armSleeves: null, elbowPad: null } : look.armGear;
  for (const side of [-1, 1]) {
    const d = armPath(pose, side, dx);
    if (cut.sleeveFrom !== null) {
      out += armPiece(d, cut.sleeveFrom, cut.sleeveTo, cut.color === "jersey" ? kit.jersey : look.undershirt, 18);
    }
    if (gear.armSleeves !== null) {
      out += armPiece(d, 0.5, 0.95, gear.armSleeves, 17);
    }
    if (gear.shootingSleeve !== null && (gear.shootingSleeve.side === "both" || gear.shootingSleeve.side === (side === -1 ? "left" : "right"))) {
      out += armPiece(d, 0.04, 0.97, gear.shootingSleeve.color, 17.5);
    }
    if (gear.elbowPad !== null && gear.elbowPad.side === (side === -1 ? "left" : "right")) {
      out += armPad(d, 0.4, 0.6, gear.elbowPad.color);
    }
  }
  return out;
}

// The shorts, with a stripe of trim down each outside edge for the patterns that have trim.
export function drawShorts(kit, build) {
  const left = "M-33,106 H-5 V136 Q-5,142 -11,142 H-27 Q-33,142 -33,136Z";
  const right = "M33,106 H5 V136 Q5,142 11,142 H27 Q33,142 33,136Z";
  const stripes = kit.pattern === "solid" ? "" : '<path d="M-30,108 V138 M30,108 V138" stroke="' + kit.trim + '" stroke-width="4" stroke-linecap="round"/>';
  return '<g transform="scale(' + build.hips + ',1)"><path d="' + left + '" fill="' + kit.shorts + '" ' + stroke(5) + '/><path d="' + right + '" fill="' + kit.shorts + '" ' + stroke(5) + "/>" + stripes + "</g>";
}

// The jersey: torso, pattern, collar trim, and the undershirt neck for that cut. The number stays unscaled on top.
export function drawJersey(look, kit, build, number) {
  const id = nextBodyId();
  const cut = look.jerseyCut === undefined ? "tank" : look.jerseyCut;
  const pattern = PATTERN_PARTS[kit.pattern] === undefined ? "" : PATTERN_PARTS[kit.pattern](kit.trim);
  const under = cut === "undershirt" ? '<path d="M-21,51 Q0,68 21,51" fill="none" stroke="' + OUTLINE + '" stroke-width="10" stroke-linecap="round"/><path d="M-21,51 Q0,68 21,51" fill="none" stroke="' + look.undershirt + '" stroke-width="6" stroke-linecap="round"/>' : "";
  return (
    '<g transform="scale(' + build.torso + ',1)"><clipPath id="' + id + '"><path d="' + TORSO_PATH + '"/></clipPath>' +
    '<path d="' + TORSO_PATH + '" fill="' + kit.jersey + '" ' + stroke(5) + '/><g clip-path="url(#' + id + ')">' + pattern + '<path d="M16,50.5 L36,56 Q41,84 38,112 Q28,114.5 16,115.5Z" fill="#000" opacity="0.18"/></g>' +
    '<path d="M-17,50.5 Q0,63 17,50.5" fill="none" stroke="' + kit.trim + '" stroke-width="3.5" stroke-linecap="round"/>' + under + "</g>" +
    '<text x="0" y="92" text-anchor="middle" font-size="24" font-weight="500" fill="' + kit.numberColor + '" font-family="sans-serif">' + Math.round(number) + "</text>"
  );
}

// A towel over the left shoulder. Only on the player card, not on the court. look.towel is { color } or null.
export function drawTowel(towel) {
  if (towel === null || towel === undefined) {
    return "";
  }
  const c = towel.color;
  return (
    '<path d="M-26,44 L-8,48 L-16,112 L-40,108 L-38,62Z" fill="' + c + '" ' + stroke(4.5) + "/>" +
    '<path d="M-32,70 H-12 M-34,84 H-14 M-36,98 H-16" stroke="' + OUTLINE + '" stroke-width="2.2" opacity="0.35"/>' +
    '<path d="M-24,46 Q-16,52 -10,48" fill="none" stroke="' + OUTLINE + '" stroke-width="2.5" opacity="0.5"/>'
  );
}
