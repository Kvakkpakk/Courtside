import { basketballAttributes, MIN_RATING, MAX_RATING } from "../../../../../data/player/playerConfig.js";

// The one list of stats the engine may read by name. Nothing in match3 hardcodes how many stats there are (decided 25 Dec): a stat is added in the
// player data and the registry sees it. A name that is not in the registry is an error in the rule that asked for it.
const BY_NAME = {};
for (const attribute of basketballAttributes) {
  BY_NAME[attribute.name] = attribute;
}

export function hasStat(name) {
  return BY_NAME[name] !== undefined;
}

export function getStatDefinition(name) {
  const definition = BY_NAME[name];
  if (definition === undefined) {
    throw new Error("Unknown stat: " + name);
  }
  return definition;
}

export function getStatNames() {
  return Object.keys(BY_NAME);
}

export const RATING_MIN = MIN_RATING;
export const RATING_MAX = MAX_RATING;
