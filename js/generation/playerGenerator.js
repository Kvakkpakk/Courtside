import { createName } from "./nameGenerator.js"
import { createLoadout } from "./loadoutGenerator.js"
import { getRandomItem, clamp, randomBell, randomBellAround } from "../shared/utils.js"
import { MIN_RATING, MAX_RATING, positions, baseRatings, basketballAttributeNames, MIN_AGE, MAX_AGE, AGE_AVERAGE, AGE_SPREAD, RATING_VARIATION } from "../../data/player/playerConfig.js"

// slot is an entry from the roster template. Without a slot, or with "any", the position is random.
export function createPlayer(id, slot) {
  const wantedPosition = slot === undefined ? "any" : slot.position;
  const position = wantedPosition === "any" ? getRandomItem(positions) : wantedPosition;
  const names = createName();

  const player = {
    id: id,
    firstName: names.firstName,
    lastName: names.lastName,
    region: names.region,
    positions: [position],
    age: randomBellAround(AGE_AVERAGE, AGE_SPREAD, MIN_AGE, MAX_AGE),
  };

  for (const name of basketballAttributeNames) {
    const base = baseRatings[position][name];
    player[name] = clamp(base + randomBell(-RATING_VARIATION, RATING_VARIATION), MIN_RATING, MAX_RATING);
  }

  player.loadout = createLoadout(player);

  return player;
}

export function generatePlayers(count) {
  const players = [];
  for (let i = 1; i <= count; i++) {
    players.push(createPlayer(i));
  }
  return players;
}
