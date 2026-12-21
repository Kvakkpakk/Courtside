import { createPlayer } from "./playerGenerator.js";
import { TEAM_COUNT, ROSTER_TEMPLATE, FREE_AGENT_POOL_SIZE, FREE_AGENT_CEILING_SHIFT } from "../../data/league/teamConfig.js";
import { positions } from "../../data/player/playerConfig.js";

// Creates the teams and fills each one by following the roster template.
// Then it creates the free-agent pool: weaker players with no team (teamId is null).
export function generateLeague(
  teamCount = TEAM_COUNT,
  template = ROSTER_TEMPLATE,
  poolSize = FREE_AGENT_POOL_SIZE,
) {
  const teams = [];
  const players = [];
  let nextPlayerId = 1;

  for (let teamId = 1; teamId <= teamCount; teamId++) {
    teams.push({ id: teamId, name: "Team " + teamId });

    for (const slot of template) {
      const player = createPlayer(nextPlayerId, slot);
      player.teamId = teamId;
      players.push(player);
      nextPlayerId++;
    }
  }

  // The pool cycles through the positions, so every position has about the same number of free agents.
  for (let i = 0; i < poolSize; i++) {
    const slot = { position: positions[i % positions.length] };
    const player = createPlayer(nextPlayerId, slot, {
      ceilingShift: FREE_AGENT_CEILING_SHIFT,
      allowOutlier: false,
    });
    player.teamId = null;
    players.push(player);
    nextPlayerId++;
  }

  return { teams: teams, players: players };
}
