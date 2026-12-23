import { OUTLINE, stroke } from "./avatarParts.js";

// More face parts of the avatar (Ola's design): ears, earrings, facial hair, skin marks, eyewear and the mouthguard. Same rules as avatarParts.js:
// one registry per kind, one entry is one part, the recipe in player.look points at entries by id. Everything is drawn in head space (the head is
// centered on 0,0, about 124 wide, eyes at y 20, mouth at y 42).

// Ears sit behind the head, so only the outer half shows. Each is a function of the skin colors.
export const EAR_PARTS = {
  small: function (skin) {
    return ear(skin, 8, 11, 62);
  },
  normal: function (skin) {
    return ear(skin, 10, 14, 63);
  },
  big: function (skin) {
    return ear(skin, 12, 17, 64);
  },
  sticking: function (skin) {
    return ear(skin, 11, 15, 68);
  },
};

function ear(skin, rx, ry, x) {
  let out = "";
  for (const side of [-1, 1]) {
    out += '<ellipse cx="' + side * x + '" cy="16" rx="' + rx + '" ry="' + ry + '" fill="' + skin.skin + '" ' + stroke(4.5) + '/><ellipse cx="' + side * (x + 2) + '" cy="16" rx="' + rx * 0.4 + '" ry="' + ry * 0.5 + '" fill="' + skin.shade + '" opacity="0.6"/>';
  }
  return out;
}

// Earrings are drawn over the ear. sides: "both", "left" or "right". color is the metal or stone.
function earringAt(side, draw) {
  return '<g transform="translate(' + side * 66 + ',27)">' + draw(side) + "</g>";
}
export const EARRING_PARTS = {
  stud: function (color) {
    return '<circle r="4.5" fill="' + color + '" ' + stroke(3) + '/><circle cx="-1.2" cy="-1.2" r="1.3" fill="#fff" opacity="0.8"/>';
  },
  hoop: function (color) {
    return '<circle cy="6" r="7.5" fill="none" stroke="' + OUTLINE + '" stroke-width="6.5"/><circle cy="6" r="7.5" fill="none" stroke="' + color + '" stroke-width="3"/>';
  },
  drop: function (color) {
    return '<path d="M0,-2 V8" stroke="' + OUTLINE + '" stroke-width="2.5"/><path d="M0,6 L5,13 Q0,19 -5,13Z" fill="' + color + '" ' + stroke(3) + "/>";
  },
};
export function drawEarrings(earring) {
  if (earring === null) {
    return "";
  }
  const part = EARRING_PARTS[earring.part];
  let out = "";
  for (const side of [-1, 1]) {
    const wanted = earring.sides === "both" || (earring.sides === "left" && side === -1) || (earring.sides === "right" && side === 1);
    if (wanted) {
      out += earringAt(side, function () {
        return part(earring.color);
      });
    }
  }
  return out;
}

// Facial hair is drawn over the lower face, under the mouth. mouthPatch: true leaves the mouth area bare (beards). Called with the color.
function facial(path, width) {
  return function (color) {
    return '<path d="' + path + '" fill="' + color + '" ' + stroke(width === undefined ? 3.5 : width) + "/>";
  };
}
const MUSTACHE = "M-17,35 Q-8,29 0,34 Q8,29 17,35 Q9,41 0,38 Q-9,41 -17,35Z";
const GOATEE = "M-12,49 Q0,44 12,49 Q10,62 0,65 Q-10,62 -12,49Z";
export const FACIAL_HAIR_PARTS = {
  stubble: {
    mouthPatch: false,
    draw: function (color) {
      return '<path d="M-57,16 Q-60,52 0,62 Q60,52 57,16 Q44,34 0,37 Q-44,34 -57,16Z" fill="' + color + '" opacity="0.32"/>';
    },
  },
  mustache: { mouthPatch: false, draw: facial(MUSTACHE) },
  goatee: { mouthPatch: false, draw: facial(GOATEE) },
  soulPatch: {
    mouthPatch: false,
    draw: facial("M-4,49 Q0,47 4,49 Q3,56 0,57 Q-3,56 -4,49Z", 3),
  },
  mustacheGoatee: {
    mouthPatch: true,
    draw: function (color) {
      return facial("M-20,34 Q-10,28 0,33 Q10,28 20,34 Q24,50 8,56 Q0,62 -8,56 Q-24,50 -20,34Z")(color);
    },
  },
  chinstrap: {
    mouthPatch: false,
    draw: facial("M-59,16 Q-58,53 0,62 Q58,53 59,16 L52,18 Q51,46 0,54 Q-51,46 -52,18Z", 3.5),
  },
  beardShort: {
    mouthPatch: true,
    draw: facial("M-60,10 Q-64,52 0,63 Q64,52 60,10 L52,16 Q48,34 30,37 Q0,31 -30,37 Q-48,34 -52,16Z"),
  },
  beardFull: {
    mouthPatch: true,
    draw: facial("M-62,6 Q-68,62 0,74 Q68,62 62,6 L54,14 Q52,30 34,34 Q18,29 0,34 Q-18,29 -34,34 Q-52,30 -54,14Z"),
  },
  beardLong: {
    mouthPatch: true,
    draw: facial("M-62,6 Q-70,66 -8,96 Q0,100 8,96 Q70,66 62,6 L54,14 Q52,30 34,34 Q18,29 0,34 Q-18,29 -34,34 Q-52,30 -54,14Z"),
  },
};
export function drawFacialHair(facialHair, skin) {
  if (facialHair === null) {
    return "";
  }
  const part = FACIAL_HAIR_PARTS[facialHair.part];
  const patch = part.mouthPatch ? '<ellipse cx="0" cy="44" rx="15" ry="8.5" fill="' + skin.skin + '"/>' : "";
  return part.draw(facialHair.color) + patch;
}

// Skin marks, drawn on the skin before the facial hair. Called with the skin colors.
export const MARK_PARTS = {
  freckles: function (skin) {
    let out = "";
    for (const p of [[28, 34], [36, 30], [22, 31], [32, 40], [26, 38]]) {
      out += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="1.9" fill="' + skin.shade + '"/><circle cx="' + -p[0] + '" cy="' + p[1] + '" r="1.9" fill="' + skin.shade + '"/>';
    }
    return out;
  },
  moleCheek: function () {
    return '<circle cx="34" cy="38" r="3" fill="' + OUTLINE + '" opacity="0.8"/>';
  },
  moleChin: function () {
    return '<circle cx="-14" cy="52" r="2.8" fill="' + OUTLINE + '" opacity="0.8"/>';
  },
  scarBrow: function () {
    return '<path d="M-36,-2 L-22,20" stroke="#b45a50" stroke-width="4" stroke-linecap="round"/><path d="M-34,6 l7,-3 M-30,12 l7,-3" stroke="#b45a50" stroke-width="2" stroke-linecap="round"/>';
  },
  scarCheek: function () {
    return '<path d="M30,28 L44,46" stroke="#b45a50" stroke-width="4" stroke-linecap="round"/><path d="M32,38 l7,-3 M37,44 l7,-3" stroke="#b45a50" stroke-width="2" stroke-linecap="round"/>';
  },
};
export function drawMarks(marks, skin) {
  let out = "";
  for (const id of marks) {
    out += MARK_PARTS[id](skin);
  }
  return out;
}

// Eyewear is drawn over the eyes. Called with the frame color and the lens (a color for tinted lenses, null for clear).
function lens(tint) {
  return tint === null ? 'fill="#cfe9ff" fill-opacity="0.18"' : 'fill="' + tint + '" fill-opacity="0.6"';
}
export const EYEWEAR_PARTS = {
  glassesRound: function (frame, tint) {
    const temples = '<path d="M-41,18 L-62,14 M41,18 L62,14" stroke="' + frame + '" stroke-width="3.5" stroke-linecap="round"/>';
    return temples + '<circle cx="-24" cy="20" r="17" ' + lens(tint) + ' stroke="' + frame + '" stroke-width="4"/><circle cx="24" cy="20" r="17" ' + lens(tint) + ' stroke="' + frame + '" stroke-width="4"/><path d="M-8,18 Q0,13 8,18" fill="none" stroke="' + frame + '" stroke-width="3.5"/>';
  },
  glassesSquare: function (frame, tint) {
    const temples = '<path d="M-41,16 L-62,12 M41,16 L62,12" stroke="' + frame + '" stroke-width="3.5" stroke-linecap="round"/>';
    return temples + '<rect x="-42" y="5" width="36" height="30" rx="7" ' + lens(tint) + ' stroke="' + frame + '" stroke-width="4.5"/><rect x="6" y="5" width="36" height="30" rx="7" ' + lens(tint) + ' stroke="' + frame + '" stroke-width="4.5"/><path d="M-6,14 H6" stroke="' + frame + '" stroke-width="3.5"/>';
  },
  glassesWide: function (frame, tint) {
    const temples = '<path d="M-44,13 L-62,10 M44,13 L62,10" stroke="' + frame + '" stroke-width="3.5" stroke-linecap="round"/>';
    return temples + '<rect x="-44" y="7" width="38" height="24" rx="5" ' + lens(tint) + ' stroke="' + frame + '" stroke-width="4"/><rect x="6" y="7" width="38" height="24" rx="5" ' + lens(tint) + ' stroke="' + frame + '" stroke-width="4"/><path d="M-6,13 H6" stroke="' + frame + '" stroke-width="3.5"/>';
  },
  aviators: function (frame, tint) {
    const temples = '<path d="M-44,12 L-62,10 M44,12 L62,10" stroke="' + frame + '" stroke-width="3" stroke-linecap="round"/>';
    return temples + '<path d="M-44,8 H-6 Q-8,38 -26,38 Q-44,36 -44,8Z" ' + lens(tint) + ' stroke="' + frame + '" stroke-width="3.5" stroke-linejoin="round"/><path d="M44,8 H6 Q8,38 26,38 Q44,36 44,8Z" ' + lens(tint) + ' stroke="' + frame + '" stroke-width="3.5" stroke-linejoin="round"/><path d="M-6,12 Q0,8 6,12" fill="none" stroke="' + frame + '" stroke-width="3"/>';
  },
  sportGoggles: function (frame, tint) {
    const strap = '<path d="M-66,18 H-48 M48,18 H66" stroke="' + OUTLINE + '" stroke-width="10" stroke-linecap="round"/><path d="M-66,18 H-48 M48,18 H66" stroke="' + frame + '" stroke-width="6" stroke-linecap="round"/>';
    return strap + '<rect x="-50" y="3" width="100" height="36" rx="16" ' + lens(tint) + ' stroke="' + OUTLINE + '" stroke-width="8"/><rect x="-50" y="3" width="100" height="36" rx="16" fill="none" stroke="' + frame + '" stroke-width="4.5"/><path d="M-38,10 q10,-4 22,-2" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity="0.5" fill="none"/>';
  },
};
export function drawEyewear(eyewear) {
  return eyewear === null ? "" : EYEWEAR_PARTS[eyewear.part](eyewear.frame, eyewear.tint);
}

// The mouthguard replaces the mouth on faces with a set jaw. chews: the strap hangs out of the mouth (the chewing habit).
export function drawMouthguard(mouthguard) {
  const c = mouthguard.color;
  let out = '<path d="M-12,39 H12 Q14,40 14,43 V46 Q0,52 -14,46 V43 Q-14,40 -12,39Z" fill="' + c + '" ' + stroke(3.5) + '/><path d="M-9,42 H9" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity="0.5"/>';
  if (mouthguard.chews) {
    out += '<path d="M12,45 Q22,50 20,60 Q19,66 24,70" fill="none" stroke="' + OUTLINE + '" stroke-width="7" stroke-linecap="round"/><path d="M12,45 Q22,50 20,60 Q19,66 24,70" fill="none" stroke="' + c + '" stroke-width="3.5" stroke-linecap="round"/>';
  }
  return out;
}
