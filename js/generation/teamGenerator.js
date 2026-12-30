import { createPlayer } from "./playerGenerator.js";
import { createCoach } from "./coachGenerator.js";
import { createPapers } from "./paperGenerator.js";
import { createCommentator } from "./commentatorGenerator.js";
import { createReferee } from "./refereeGenerator.js";
import { createTeamIdentities } from "./teamIdentity.js";
import { assignStartContracts } from "../league/contracts.js";
import { COMMENTATOR_COUNT } from "../../data/player/coachLookConfig.js";
import { REFEREE_POOL_SIZE, REFEREE_FREE_AGENT_MIN } from "../../data/league/refereeConfig.js";
import { assignCoachability } from "./behavior.js";
import {
  TEAM_COUNT,
  ROSTER_TEMPLATE,
  FREE_AGENT_POOL_SIZE,
  FREE_AGENT_CEILING_SHIFT,
  STARTER_COUNT,
  TEAM_AGE_LEAN_SPREAD,
  TEAM_AGE_LEAN_MAX,
  TEAM_STRENGTH_SPREAD,
  TEAM_STRENGTH_MAX,
  STAR_POWER_STARTER_SHIFT,
  STAR_POWER_STAR_BONUS,
} from "../../data/league/teamConfig.js";
import { positions } from "../../data/player/playerConfig.js";
import { randomBellAround } from "../shared/utils.js";

// Draws a team's three dials: age lean (years), strength (ceiling points) and star power (-1 to 1).
function createTeamDials() {
  return {
    ageLean: randomBellAround(0, TEAM_AGE_LEAN_SPREAD, -TEAM_AGE_LEAN_MAX, TEAM_AGE_LEAN_MAX),
    strength: randomBellAround(0, TEAM_STRENGTH_SPREAD, -TEAM_STRENGTH_MAX, TEAM_STRENGTH_MAX),
    starPower: Math.random() + Math.random() - 1,
  };
}

// The ceiling shift for one roster spot: the slot's own shift, the team's strength, and star power
// (starters up and bench down when star-led, the other way when deep, plus a bonus for the one star).
function getSlotShift(slot, slotIndex, starIndex, dials) {
  const slotShift = slot.ceilingShift === undefined ? 0 : slot.ceilingShift;
  const isStarter = slotIndex < STARTER_COUNT;
  let shift = slotShift + dials.strength;
  shift += (isStarter ? 1 : -1) * dials.starPower * STAR_POWER_STARTER_SHIFT;
  if (slotIndex === starIndex && dials.starPower > 0) {
    shift += dials.starPower * STAR_POWER_STAR_BONUS;
  }
  return shift;
}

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
    const dials = createTeamDials();
    const team = { id: teamId, name: "Team " + teamId, startDials: dials };
    teams.push(team);

    // The star is one of the starters.
    const starIndex = Math.floor(Math.random() * Math.min(STARTER_COUNT, template.length));

    template.forEach(function (slot, slotIndex) {
      const player = createPlayer(nextPlayerId, slot, {
        ceilingShift: getSlotShift(slot, slotIndex, starIndex, dials),
        ageShift: dials.ageLean,
      });
      player.teamId = teamId;
      players.push(player);
      nextPlayerId++;
    });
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

  // Ego follows a player's rank in the league, so coachability is set once everyone exists.
  assignCoachability(players);

  // One coach for each team, after the players so the players come out the same as without coaches. The id comes from the same counter.
  const coaches = [];
  for (const team of teams) {
    const coach = createCoach(nextPlayerId, team.id);
    team.coachId = coach.id;
    coaches.push(coach);
    nextPlayerId++;
  }

  // Two commentators, made last so that nothing else changes.
  const commentators = [];
  for (let index = 0; index < COMMENTATOR_COUNT; index++) {
    commentators.push(createCommentator(nextPlayerId));
    nextPlayerId++;
  }

  // The referee pool (js/league/referees.js), made after the commentators for the same reason: the working referees, then the free agents.
  const referees = [];
  for (let index = 0; index < REFEREE_POOL_SIZE + REFEREE_FREE_AGENT_MIN; index++) {
    referees.push(createReferee(nextPlayerId, { freeAgent: index >= REFEREE_POOL_SIZE }));
    nextPlayerId++;
  }

  // Names, colors and kits for the teams, drawn last so nothing else changes.
  const identities = createTeamIdentities(teams.length);
  teams.forEach(function (team, index) {
    Object.assign(team, identities[index]);
  });

  // Newspapers and journalists, after the team names (a paper has a home team and its city).
  const media = createPapers(teams, nextPlayerId);

  // Contracts, from the player values (no random draws from the shared stream).
  assignStartContracts(players, teams);

  return { teams: teams, players: players, coaches: coaches, commentators: commentators, referees: referees, papers: media.papers, journalists: media.journalists };
}
