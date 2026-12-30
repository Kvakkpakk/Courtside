import { createName } from "./nameGenerator.js";
import { randomBellAround } from "../shared/utils.js";
import { REFEREE_AGE, REFEREE_SHIRT_COLORS } from "../../data/player/coachLookConfig.js";
import { REFEREE_RETIRE_AGE, REFEREE_FREE_AGENT_AGE } from "../../data/league/refereeConfig.js";

// A referee (Ola): a person with a name, a region, an age and a gray shirt, made when the game is made, like a commentator. The face comes from his identity
// (getCoachLook in js/generation/look.js). The id comes from the same counter as the players', coaches' and commentators'.
// options.freeAgent: a new referee for the free-agent pool (younger, see refereeConfig.js).
export function createReferee(id, options = {}) {
  const names = createName();
  const ages = options.freeAgent === true ? REFEREE_FREE_AGENT_AGE : REFEREE_AGE;
  const ruleIQ = randomBellAround(55, 14, 20, 95);
  const positionIQ = randomBellAround(55, 14, 20, 95);
  return {
    id,
    firstName: names.firstName,
    lastName: names.lastName,
    region: names.region,
    age: randomBellAround(ages.average, ages.spread, ages.min, ages.max),
    outfit: "referee",
    // The pool (js/league/referees.js): status is "active" (works), "freeAgent" (waits) or "retired"; rating is his standing (the talent at first, then what he showed on the court);
    // retireAge is when his career ends; record keeps one line per year.
    status: options.freeAgent === true ? "freeAgent" : "active",
    rating: Math.round((ruleIQ + positionIQ) / 2),
    retireAge: randomBellAround(REFEREE_RETIRE_AGE.average, REFEREE_RETIRE_AGE.spread, REFEREE_RETIRE_AGE.min, REFEREE_RETIRE_AGE.max),
    record: [],
    // IQ stats like the other roles (Ola): ruleIQ reads contact right, positionIQ is being in the right place. strictness is a tendency, not a skill: more calls over fewer.
    ruleIQ,
    positionIQ,
    strictness: randomBellAround(50, 15, 10, 90),
    shirt: REFEREE_SHIRT_COLORS[Math.floor(Math.random() * REFEREE_SHIRT_COLORS.length)],
  };
}
