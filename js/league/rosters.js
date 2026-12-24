import { getPlayerValue } from "./value.js";
import { positions } from "../../data/player/playerConfig.js";
import { ROSTER_SIZE, STARTER_COUNT } from "../../data/league/teamConfig.js";

// A team's players in playing order: the first five start, one for each position where possible (the best of each position), then the bench by value.
// This is what the AI coach plays; a human coach sets his own order on the coach screen.
export function orderRoster(players) {
  const left = players.slice().sort(function (a, b) { return getPlayerValue(b) - getPlayerValue(a); });
  const starters = [];
  for (const position of positions) {
    const index = left.findIndex(function (player) { return player.positions[0] === position; });
    if (index >= 0) {
      starters.push(left.splice(index, 1)[0]);
    }
  }
  while (starters.length < STARTER_COUNT && left.length > 0) {
    starters.push(left.shift());
  }
  return starters.concat(left);
}

export function getRosterPlayers(players, teamId) {
  return orderRoster(players.filter(function (player) { return player.teamId === teamId; }));
}

export { ROSTER_SIZE };
