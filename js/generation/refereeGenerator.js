import { createName } from "./nameGenerator.js";
import { randomBellAround } from "../shared/utils.js";
import { REFEREE_AGE, REFEREE_SHIRT_COLORS } from "../../data/player/coachLookConfig.js";

// A referee (Ola): a person with a name, a region, an age and a gray shirt, made when the game is made, like a commentator. The face comes from his identity
// (getCoachLook in js/generation/look.js). The id comes from the same counter as the players', coaches' and commentators'.
export function createReferee(id) {
  const names = createName();
  return {
    id,
    firstName: names.firstName,
    lastName: names.lastName,
    region: names.region,
    age: randomBellAround(REFEREE_AGE.average, REFEREE_AGE.spread, REFEREE_AGE.min, REFEREE_AGE.max),
    outfit: "referee",
    // IQ stats like the other roles (Ola): ruleIQ reads contact right, positionIQ is being in the right place. strictness is a tendency, not a skill: more calls over fewer.
    ruleIQ: randomBellAround(55, 14, 20, 95),
    positionIQ: randomBellAround(55, 14, 20, 95),
    strictness: randomBellAround(50, 15, 10, 90),
    shirt: REFEREE_SHIRT_COLORS[Math.floor(Math.random() * REFEREE_SHIRT_COLORS.length)],
  };
}
