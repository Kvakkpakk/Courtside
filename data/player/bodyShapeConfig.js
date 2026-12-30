// The body shape of an avatar (Ola, 25 Dec): each player gets one of 16 round shapes, picked from his BMI and height (see js/generation/bodyShape.js),
// and the whole figure is scaled by his height. The old design (a torso whose width follows the build) is in archive/avatar-v1/.

// "round" draws the new avatar, "classic" the old one (js/shared/avatarBody.js) until it is removed.
export const AVATAR_BODY_STYLE = "round";

// Every shape: kind is the path that draws it (js/shared/avatarRound.js), w is the half width, H the length, T where it starts (the head covers
// the top third), seam where the shorts start (share of the length), numY where the jersey number sits (share of the length).
export const BODY_SHAPES = {
  pill: { kind: "pill", w: 29, H: 104, T: 50, seam: 0.68, numY: 0.5 },
  spindle: { kind: "spindle", w: 34, H: 96, T: 50, seam: 0.7, numY: 0.45 },
  skittle: { kind: "skittle", w: 38, H: 98, T: 50, seam: 0.68, numY: 0.5 },
  invertedEgg: { kind: "invertedEgg", w: 46, H: 84, T: 50, seam: 0.68, numY: 0.5 },
  egg: { kind: "egg", w: 46, H: 81, T: 50, seam: 0.64, numY: 0.5 },
  peanut: { kind: "peanut", w: 46, H: 84, T: 50, seam: 0.7, numY: 0.66 },
  aline: { kind: "aline", w: 50, H: 84, T: 50, seam: 0.64, numY: 0.5 },
  barrel: { kind: "box", w: 50, H: 78, T: 50, seam: 0.66, numY: 0.5 },
  teardrop: { kind: "teardrop", w: 46, H: 84, T: 50, seam: 0.7, numY: 0.68 },
  widePear: { kind: "egg", w: 52, H: 92, T: 50, seam: 0.64, numY: 0.5 },
  block: { kind: "box", w: 52, H: 62, T: 50, seam: 0.62, numY: 0.5 },
  giant: { kind: "box", w: 56, H: 98, T: 50, seam: 0.68, numY: 0.5 },
  dome: { kind: "dome", w: 52, H: 66, T: 50, seam: 0.62, numY: 0.5 },
  bell: { kind: "bell", w: 56, H: 88, T: 52, seam: 0.62, numY: 0.5 },
  ballA: { kind: "ball", w: 46, H: 92, T: 50, seam: 0.66, numY: 0.55 },
  ballB: { kind: "ball", w: 52, H: 104, T: 44, seam: 0.68, numY: 0.55 },
};
// The corner radius of the "box" kind (barrel, block, giant).
export const BOX_CORNER_RADIUS = 26;

// The rule that picks the shape. zMass = (BMI - massAverage) / massSpread, zHeight = (height - heightAverage) / heightSpread (clamped to +-HEIGHT_Z_LIMIT).
// Each shape has a home point; its weight falls with the distance to the player (height counts heightWeight as much as mass). Shapes under
// minShare of the best weight are dropped and the player gets one of the rest by a draw from his identity (fixed for life).
export const BODY_SHAPE_RULE = {
  massAverage: 24.4,
  massSpread: 1.7,
  heightAverage: 200,
  heightSpread: 9,
  heightZLimit: 2.5,
  heightWeight: 0.6,
  reach: 0.7,
  minShare: 0.12,
};
export const BODY_SHAPE_HOMES = {
  pill: { mass: -1.7, height: 0.8 },
  spindle: { mass: -1.3, height: -0.1 },
  skittle: { mass: -1.0, height: -0.9 },
  invertedEgg: { mass: -0.5, height: 0.4 },
  egg: { mass: -0.1, height: -0.5 },
  peanut: { mass: 0.0, height: -1.1 },
  aline: { mass: 0.1, height: 0.3 },
  barrel: { mass: 0.4, height: 0.6 },
  teardrop: { mass: 0.5, height: -0.7 },
  widePear: { mass: 0.6, height: -0.2 },
  block: { mass: 0.8, height: -1.3 },
  giant: { mass: 0.9, height: 1.5 },
  dome: { mass: 1.1, height: -0.9 },
  bell: { mass: 1.4, height: 0.2 },
  ballA: { mass: 1.5, height: -1.2 },
  ballB: { mass: 1.9, height: -0.5 },
};
// A look without a shape (an old save) gets one from its build.
export const BUILD_TO_SHAPE = { lean: "pill", average: "egg", strong: "widePear", heavy: "bell" };
export const DEFAULT_BODY_SHAPE = "egg";

// The whole figure is scaled by height, all figures standing on one baseline (Ola, 25 Dec). The court tokens use the same range.
export const FIGURE_SCALE = { minCm: 170, maxCm: 226, atMin: 0.85, atMax: 1.15 };
// The picture is made for the tallest figure (scale atMax fills it); every other figure is drawn smaller from the baseline. A look without a height
// is drawn as an average player. The standing figure is scaled from the ground (y), the seated one from the cut at the bottom of its picture.
export const FIGURE_UNKNOWN_HEIGHT_CM = 200;
export const FIGURE_PIVOT_Y = 200;
export const FIGURE_PIVOT_Y_SEATED = 110;

// Parts of the round figure.
export const ROUND_FIGURE = {
  shoeOffsetX: 25, // how far each shoe sits from the middle
  shoeTopBelowBody: 7, // the top edge of each shoe sits this far below the bottom of the body (a 2 unit gap below the shorts, Ola 25 Dec)
  shoeScaleHigh: 1.0, // high-top shoes
  shoeScaleLow: 1.3, // low shoes
  handScale: 1.5,
  handOutward: 10, // hands sit this far out from where the old arm ended
  handMaxX: 86, // a hand's middle never sits further out than this (the picture is 110 to each side, the hand is about 22 across)
  towelShiftX: -9,
  towelShiftY: 4,
  handRaise: 16, // hands that hang low are raised by this much
  shadowY: 200,
};

// Coaches, referees and commentators have a build but no height or weight, so their shape is a seeded draw from the shapes of their build, and their height
// a seeded bell around the average (centimetres).
export const PERSON_SHAPE_POOLS = {
  lean: ["pill", "spindle", "skittle", "invertedEgg"],
  average: ["egg", "invertedEgg", "aline", "peanut", "barrel", "teardrop"],
  strong: ["widePear", "barrel", "giant", "aline", "teardrop", "block"],
  heavy: ["bell", "ballA", "ballB", "dome", "block", "widePear"],
};
export const PERSON_HEIGHT = { average: 184, spread: 7, min: 166, max: 204 };
