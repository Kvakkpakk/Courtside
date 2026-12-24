import * as wealth from "../../data/league/wealthConfig.js";
import { TRAITS, TRAIT_MEANS, TRAIT_SPREAD, COACHABILITY_BY_TYPE } from "../../data/league/personalityConfig.js";
import { clamp } from "../shared/utils.js";
import { createSeededRandom, hashText } from "../shared/seeded.js";

// One trait set for everybody (data/league/personalityConfig.js): player, coach, GM, owner, journalist. Traits are made when first needed, seeded by the
// person's id, so the same person always has the same traits and old saves get them without migration.

function normal(random) {
  return Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
}

export function ensureTraits(person, kind) {
  if (person.traits !== undefined) {
    return person.traits;
  }
  const random = createSeededRandom(hashText("traits|" + person.id));
  const means = TRAIT_MEANS[kind];
  const traits = {};
  for (const trait of TRAITS) {
    traits[trait.id] = Math.round(clamp(means[trait.id] + normal(random) * TRAIT_SPREAD, 5, 95));
  }
  if (kind === "player" && person.coachability !== undefined && COACHABILITY_BY_TYPE[person.coachability] !== undefined) {
    traits.coachability = COACHABILITY_BY_TYPE[person.coachability] + Math.round((random() - 0.5) * 10);
  }
  person.traits = traits;
  return traits;
}

export function getTrait(person, kind, id) {
  return ensureTraits(person, kind)[id];
}

export { TRAITS };

// ---- Wealth of owners (data/league/wealthConfig.js) -------------------------------------------------------------------------------------------------------

export function drawWealth() {
  const total = wealth.WEALTH_LEVELS.reduce(function (sum, entry) { return sum + entry.weight; }, 0);
  let roll = Math.random() * total;
  for (const entry of wealth.WEALTH_LEVELS) {
    roll -= entry.weight;
    if (roll <= 0) {
      return entry.level;
    }
  }
  return 1;
}

// The wealth entry of an owner (level, label, effects).
export function getWealth(owner) {
  const level = owner.wealth === undefined ? wealth.DEFAULT_WEALTH : owner.wealth;
  return wealth.WEALTH_LEVELS.find(function (entry) { return entry.level === level; });
}
