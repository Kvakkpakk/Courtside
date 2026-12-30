import { SKIN_TONES, HAIR_COLORS, HEADWEAR_CHANCE, HEADWEAR_COLORS, HAIR_TIE_COLORED_CHANCE, HAIR_TIE_COLORS, WRISTBAND_CHANCE, WRISTBAND_COLORS, SHOE_UPPER_COLORS, SHOE_SOLE_COLORS, SHOE_ACCENT_COLORS, INTENSE_DEFAULT_CHANCE, MAX_JERSEY_NUMBER, DEFAULT_SKIN_WEIGHTS, REGION_SKIN_WEIGHTS, DEFAULT_HAIR_WEIGHTS, REGION_HAIR_WEIGHTS, FACIAL_HAIR_CHANCE, GREY_PREMATURE_CHANCE, BALDING_CHANCE, BALDING_SHAVES_CHANCE, MARK_CHANCES, EYEWEAR_CHANCE, EYEWEAR_FRAME_COLORS, EYEWEAR_TINTS, EARRING_CHANCE, EARRING_COLORS, MOUTHGUARD_CHANCE, MOUTHGUARD_CHEWS_CHANCE, MOUTHGUARD_COLORS, JERSEY_CUT_WEIGHTS, UNDERSHIRT_COLORS, SHOOTING_SLEEVE_CHANCE, ARM_SLEEVE_CHANCE, ELBOW_PAD_CHANCE, GEAR_COLORS, TOWEL_CHANCE, TOWEL_COLORS, ACCESSORY_REPEAT_FACTOR, BUILD_WEIGHTS } from "../../data/player/avatarConfig.js";
import { pickBodyShape, getPersonBody } from "./bodyShape.js";
import { OUTFIT_WEIGHTS, SUIT_COLORS, PANTS_COLORS, SHIRT_COLORS, CLIPBOARD_CHANCE, REFEREE_PANTS_COLOR } from "../../data/player/coachLookConfig.js";
import { BROW_PARTS } from "../shared/avatarExpressions.js";
import { EYE_PARTS, MOUTH_PARTS, SHOE_PARTS, HEADWEAR_PARTS, FACE_SHAPE_PARTS } from "../shared/avatarParts.js";
import { hashText, createSeededRandom } from "../shared/seeded.js";
import { getBuildOf } from "./size.js";
import { HAIR_PARTS } from "../shared/avatarHair.js";
import { EAR_PARTS, EARRING_PARTS, FACIAL_HAIR_PARTS, EYEWEAR_PARTS } from "../shared/avatarFace.js";

// The look of a player: a recipe of choices (see avatarConfig.js). It is made from a hash of the player's identity, not from Math.random,
// so creating a look never changes the random stream that the rest of the generation and the matches use, and the same player always
// gets the same look. Players without a saved look (old saves) get one from getLook.

function pick(random, list) {
  return list[Math.floor(random() * list.length)];
}

// Picks an item with chances given by the weights (same order as the list).
function pickWeighted(random, list, weights) {
  let total = 0;
  for (const weight of weights) {
    total += weight;
  }
  let roll = random() * total;
  for (let i = 0; i < list.length; i++) {
    roll -= weights[i];
    if (roll < 0) {
      return list[i];
    }
  }
  return list[list.length - 1];
}

// Upper, sole and accent are picked on their own; the upper and the sole should not be the same color.
function createShoeColors(random) {
  const upper = pick(random, SHOE_UPPER_COLORS);
  let sole = pick(random, SHOE_SOLE_COLORS);
  if (sole === upper) {
    sole = SHOE_SOLE_COLORS[(SHOE_SOLE_COLORS.indexOf(sole) + 2) % SHOE_SOLE_COLORS.length];
  }
  let accent = pick(random, SHOE_ACCENT_COLORS);
  if (accent === upper) {
    accent = SHOE_ACCENT_COLORS[(SHOE_ACCENT_COLORS.indexOf(accent) + 3) % SHOE_ACCENT_COLORS.length];
  }
  return { upper: upper, sole: sole, accent: accent };
}

// How many accessories a look already has (headwear, colored hair tie, wristband, earrings, eyewear, mouthguard, arm gear, towel). Each one makes the next
// less likely (ACCESSORY_REPEAT_FACTOR), so few players carry many (Ola).
function countAccessories(look) {
  const gear = look.armGear === undefined ? {} : look.armGear;
  return [look.headwear, look.hairTie, look.wristband, look.earrings, look.eyewear, look.mouthguard, gear.shootingSleeve, gear.armSleeves, gear.elbowPad, look.towel].filter((item) => item !== null && item !== undefined).length;
}
function chance(look, base) {
  return base * Math.pow(ACCESSORY_REPEAT_FACTOR, countAccessories(look));
}

export function createLook(player) {
  const random = createSeededRandom(hashText([player.id, player.firstName, player.lastName, player.region, player.height, player.wingspan].join("|")));
  const skinWeights = REGION_SKIN_WEIGHTS[player.region] === undefined ? DEFAULT_SKIN_WEIGHTS : REGION_SKIN_WEIGHTS[player.region];
  const hairWeights = REGION_HAIR_WEIGHTS[player.region] === undefined ? DEFAULT_HAIR_WEIGHTS : REGION_HAIR_WEIGHTS[player.region];
  const look = {
    skin: pickWeighted(random, SKIN_TONES, skinWeights).id,
    hairStyle: pick(random, Object.keys(HAIR_PARTS)),
    hairColor: pickWeighted(random, HAIR_COLORS, hairWeights),
    faceShape: pick(random, Object.keys(FACE_SHAPE_PARTS)),
    brows: pick(random, Object.keys(BROW_PARTS)),
    eyes: pick(random, Object.keys(EYE_PARTS)),
    mouth: pick(random, Object.keys(MOUTH_PARTS)),
    intenseDefault: random() < INTENSE_DEFAULT_CHANCE,
    shoeStyle: pick(random, Object.keys(SHOE_PARTS)),
    shoeColors: createShoeColors(random),
    number: Math.floor(random() * (MAX_JERSEY_NUMBER + 1)),
  };
  look.headwear = random() < chance(look, HEADWEAR_CHANCE) ? { part: pick(random, Object.keys(HEADWEAR_PARTS)), color: pick(random, HEADWEAR_COLORS) } : null;
  look.hairTie = random() < chance(look, HAIR_TIE_COLORED_CHANCE) ? pick(random, HAIR_TIE_COLORS) : null;
  look.wristband = random() < chance(look, WRISTBAND_CHANCE) ? pick(random, WRISTBAND_COLORS) : null;
  addFaceExtras(look, random);
  addBodyExtras(look, random, player);
  addAgeTraits(look, random);
  return look;
}

// Ears, earrings, facial hair, skin marks, eyewear and the mouthguard. The random calls come after the ones above, so the older parts of a look do not change.
function addFaceExtras(look, random) {
  look.ears = pick(random, Object.keys(EAR_PARTS));
  look.earrings = random() < chance(look, EARRING_CHANCE) ? { part: pick(random, Object.keys(EARRING_PARTS)), color: pick(random, EARRING_COLORS), sides: pick(random, ["both", "both", "left", "right"]) } : null;
  look.facialHair = random() < FACIAL_HAIR_CHANCE ? { part: pick(random, Object.keys(FACIAL_HAIR_PARTS)), color: look.hairColor } : null;
  look.marks = [];
  for (const id of Object.keys(MARK_CHANCES)) {
    if (random() < MARK_CHANCES[id]) {
      look.marks.push(id);
    }
  }
  look.eyewear = random() < chance(look, EYEWEAR_CHANCE) ? { part: pick(random, Object.keys(EYEWEAR_PARTS)), frame: pick(random, EYEWEAR_FRAME_COLORS), tint: pick(random, EYEWEAR_TINTS) } : null;
  look.mouthguard = random() < chance(look, MOUTHGUARD_CHANCE) ? { color: pick(random, MOUTHGUARD_COLORS), chews: random() < MOUTHGUARD_CHEWS_CHANCE } : null;
}

// The saved look of the player, or a new one for players made before looks existed.
export function getLook(player) {
  if (player.look === undefined) {
    return createLook(player);
  }
  // A look saved before the body shapes (25 Dec) gets its shape and height from the player: both come from his identity, so they never change.
  if (player.look.bodyShape === undefined && player.weight !== undefined) {
    return Object.assign({}, player.look, { bodyShape: pickBodyShape(player), height: player.height });
  }
  return player.look;
}

// Jersey cut, arm gear, towel (shown on the card only) and build. Same rule: new random calls come last.
function addBodyExtras(look, random, player) {
  look.jerseyCut = pickWeighted(random, Object.keys(JERSEY_CUT_WEIGHTS), Object.values(JERSEY_CUT_WEIGHTS));
  look.undershirt = pick(random, UNDERSHIRT_COLORS);
  look.armGear = {
    shootingSleeve: random() < chance(look, SHOOTING_SLEEVE_CHANCE) ? { side: pick(random, ["left", "right", "right", "both"]), color: pick(random, GEAR_COLORS) } : null,
    armSleeves: random() < chance(look, ARM_SLEEVE_CHANCE) ? pick(random, GEAR_COLORS) : null,
    elbowPad: random() < chance(look, ELBOW_PAD_CHANCE) ? { side: pick(random, ["left", "right"]), color: pick(random, GEAR_COLORS) } : null,
  };
  look.towel = random() < chance(look, TOWEL_CHANCE) ? { color: pick(random, TOWEL_COLORS) } : null;
  // The build follows the weight and height (BMI) when the player has a weight; the random pick is only for players without one.
  const randomBuild = pickWeighted(random, Object.keys(BUILD_WEIGHTS), Object.values(BUILD_WEIGHTS));
  look.build = getBuildOf(player) || randomBuild;
  // The body shape and the height (for the figure scale) come from the player's identity, not from the random stream.
  look.bodyShape = pickBodyShape(player);
  look.height = player.height;
}

// Personal traits for aging (see js/shared/aging.js): when the hair goes grey, whether the hair recedes and when, and whether he shaves it off.
function addAgeTraits(look, random) {
  look.aging = {
    greyOnset: random(),
    premature: random() < GREY_PREMATURE_CHANCE,
    balding: random() < BALDING_CHANCE ? random() : null,
    shaves: random() < BALDING_SHAVES_CHANCE,
  };
}

// The look of a coach: a player's kind of look (the head), without the sports extras, and an outfit (see coachLookConfig.js).
export function getCoachLook(coach) {
  if (coach.look !== undefined) {
    // A look saved before the body shapes (25 Dec) gets a shape and a height from the person's identity.
    return coach.look.bodyShape === undefined || coach.look.height === undefined ? Object.assign({}, coach.look, getPersonBody(coach, coach.look.build)) : coach.look;
  }
  const look = createLook({ ...coach, height: undefined, wingspan: undefined });
  const random = createSeededRandom(hashText([coach.id, coach.firstName, coach.lastName, "coach"].join("|")));
  look.headwear = null;
  look.earrings = null;
  look.mouthguard = null;
  look.wristband = null;
  look.outfit = coach.outfit !== undefined ? coach.outfit : pickWeighted(random, Object.keys(OUTFIT_WEIGHTS), Object.values(OUTFIT_WEIGHTS));
  look.suit = coach.suit !== undefined ? coach.suit : pick(random, SUIT_COLORS);
  look.pants = coach.pants !== undefined ? coach.pants : coach.outfit === "referee" ? REFEREE_PANTS_COLOR : pick(random, PANTS_COLORS);
  look.shirt = coach.shirt !== undefined ? coach.shirt : pick(random, SHIRT_COLORS);
  look.clipboard = coach.outfit === "referee" ? false : random() < CLIPBOARD_CHANCE;
  Object.assign(look, getPersonBody(coach, look.build));
  return look;
}
