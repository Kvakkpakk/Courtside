import { GREY_COLOR, GREY_ONSET_MIN, GREY_ONSET_SPREAD, GREY_PREMATURE_YEARS, GREY_SPAN, BEARD_GREY_YEARS_EARLIER, BEARD_GREY_SPEED, BALDING_ONSET_MIN, BALDING_ONSET_SPREAD, BALDING_SPAN, BALDING_RESISTANT_STYLES } from "../../data/player/avatarConfig.js";

// The look at a given age (Ola's design): the hair and facial hair go grey, and the hair recedes for those who go bald. The look itself does not
// change; this returns a copy to draw. look.aging holds the personal traits (see addAgeTraits in js/generation/look.js).

function mixColors(hexA, hexB, amount) {
  const mixed = [1, 3, 5].map(function (i) {
    const a = parseInt(hexA.slice(i, i + 2), 16);
    const b = parseInt(hexB.slice(i, i + 2), 16);
    return Math.round(a + (b - a) * amount)
      .toString(16)
      .padStart(2, "0");
  });
  return "#" + mixed.join("");
}

function progress(age, onset, span) {
  return Math.max(0, Math.min(1, (age - onset) / span));
}

// How grey the hair on the head is, from 0 to 1. The facial hair uses its own (earlier) onset, see getAgedLook.
export function getGreyAmount(look, age) {
  const traits = look.aging;
  const onset = GREY_ONSET_MIN + traits.greyOnset * GREY_ONSET_SPREAD - (traits.premature ? GREY_PREMATURE_YEARS : 0);
  return progress(age, onset, GREY_SPAN);
}

// How far the hair has receded, from 0 (not at all) to 1, or 0 for styles that do not recede.
export function getBaldingAmount(look, age) {
  const traits = look.aging;
  if (traits.balding === null || BALDING_RESISTANT_STYLES.includes(look.hairStyle) || look.hairStyle === "bald") {
    return 0;
  }
  return progress(age, BALDING_ONSET_MIN + traits.balding * BALDING_ONSET_SPREAD, BALDING_SPAN);
}

export function getAgedLook(look, age) {
  if (age === undefined || look.aging === undefined) {
    return look;
  }
  const aged = { ...look };
  const grey = getGreyAmount(look, age);
  aged.hairColor = mixColors(look.hairColor, GREY_COLOR, grey * 0.9);
  if (look.facialHair !== null) {
    const beardGrey = Math.min(1, getGreyAmount(look, age + BEARD_GREY_YEARS_EARLIER) * BEARD_GREY_SPEED);
    aged.facialHair = { ...look.facialHair, color: mixColors(look.facialHair.color, GREY_COLOR, beardGrey) };
  }
  const balding = getBaldingAmount(look, age);
  if (balding >= 0.9 && look.aging.shaves) {
    aged.hairStyle = "bald";
  } else if (balding >= 0.5) {
    aged.hairStyle = "horseshoe";
  } else if (balding >= 0.15) {
    aged.hairStyle = "receding";
  }
  return aged;
}
