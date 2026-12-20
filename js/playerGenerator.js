import { createName } from "./nameGenerator.js"
import { getRandomItem, clamp, randomBell } from "./utils.js"
import { MIN_RATING, MAX_RATING, positions, baseRatings, basketballAttributeNames, MIN_AGE, MAX_AGE, RATING_VARIATION } from "../data/playerConfig.js"

export function createPlayer(id) {
  const position = getRandomItem(positions);
  const names = createName();

  const player = {
    id: id,
    firstName: names.firstName,
    lastName: names.lastName,
    region: names.region,
    positions: [position],
    age: randomBell(MIN_AGE, MAX_AGE),
  };

  for (const name of basketballAttributeNames) {
    const base = baseRatings[position][name];
    player[name] = clamp(base + randomBell(-RATING_VARIATION, RATING_VARIATION), MIN_RATING, MAX_RATING);
  }

  return player;
}

export function generatePlayers(count) {
  const players = [];
  for (let i = 1; i <= count; i++) {
    players.push(createPlayer(i));
  }
  return players;
}
