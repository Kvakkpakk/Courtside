import { createName } from "./nameGenerator.js";
import { randomBellAround } from "../shared/utils.js";
import { COMMENTATOR_AGE, COMMENTATOR_OUTFIT_WEIGHTS, SUIT_COLORS, SHIRT_COLORS } from "../../data/player/coachLookConfig.js";

// A commentator (Ola): a person with a name, a region, an age and a suit (one of the suit outfits, in a color), made when the game is made, like a coach.
// The face comes from his identity (getCoachLook in js/generation/look.js). The id comes from the same counter as the players' and coaches'.
export function createCommentator(id) {
  const names = createName();
  const outfits = Object.keys(COMMENTATOR_OUTFIT_WEIGHTS);
  const total = outfits.reduce((sum, key) => sum + COMMENTATOR_OUTFIT_WEIGHTS[key], 0);
  let roll = Math.random() * total;
  let outfit = outfits[0];
  for (const key of outfits) {
    roll -= COMMENTATOR_OUTFIT_WEIGHTS[key];
    if (roll < 0) {
      outfit = key;
      break;
    }
  }
  return {
    id,
    firstName: names.firstName,
    lastName: names.lastName,
    region: names.region,
    age: randomBellAround(COMMENTATOR_AGE.average, COMMENTATOR_AGE.spread, COMMENTATOR_AGE.min, COMMENTATOR_AGE.max),
    outfit,
    suit: SUIT_COLORS[Math.floor(Math.random() * SUIT_COLORS.length)],
    shirt: SHIRT_COLORS[Math.floor(Math.random() * SHIRT_COLORS.length)],
  };
}
