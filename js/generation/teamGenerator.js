import { createPlayer } from "./playerGenerator.js";
import { TEAM_COUNT, ROSTER_TEMPLATE } from "../../data/league/teamConfig.js";

// Creates the teams and fills each one by following the roster template.
export function generateLeague(
  teamCount = TEAM_COUNT,
  template = ROSTER_TEMPLATE,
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

  return { teams: teams, players: players };
}
