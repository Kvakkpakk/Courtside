import { NAME_POOLS } from "../../data/player/namePools.js"
import { getRandomItem } from "../shared/utils.js"

const regionNames = Object.keys(NAME_POOLS);

// Creates a name based on the names in the names "database"
export function createName() {
  const region = getRandomItem(regionNames);
  const pool = NAME_POOLS[region];
  return {
    firstName: getRandomItem(pool.first),
    lastName: getRandomItem(pool.last),
    region: region,
  };
}