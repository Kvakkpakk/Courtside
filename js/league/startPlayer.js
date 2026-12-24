import * as start from "../../data/league/startConfig.js";
import * as contract from "../../data/league/contractConfig.js";
import { createPlayer } from "../generation/playerGenerator.js";
import { getPlayerValue } from "./value.js";
import { getAskedSalary, getContractYears, getMarketSalary } from "./contracts.js";
import { createSeededRandom, hashText } from "../shared/seeded.js";
import { nextId } from "./command.js";
import { rosterOf, sign, getRankMinutes } from "./market.js";
import { clamp } from "../shared/utils.js";
import { getTeamProfiles } from "../generation/teamProfile.js";

// Creating a player for the player seat (Ola, 24 Dec; data/league/startConfig.js). spec = { firstName, lastName, position, age, talent, start }.
// The body and stats are a random draw ("draw another" is a new draw); the seed is only for the academy picks and the offers.

export function createStartPlayer(save, spec, seed) {
  const talent = start.TALENTS.find(function (entry) { return entry.id === spec.talent; });
  const prospect = spec.start === "academy" || spec.start === "draft";
  const shift = (prospect ? contract.PROSPECT_CEILING_AVERAGE : 0) + talent.shift;
  const player = createPlayer(nextId(save), { position: spec.position }, { age: spec.age, ceilingShift: shift });
  player.firstName = spec.firstName;
  player.lastName = spec.lastName;
  player.teamId = null;
  player.contract = null;
  player.createdByUser = true;
  player.startSeed = seed;
  return player;
}

// Putting the player on a team in place of its weakest player (who goes to the pool). Returns the player who was let go.
export function placeOnTeam(save, player, team, salary, years) {
  const weakest = rosterOf(save.playerDatabase, team.id).sort(function (a, b) { return getPlayerValue(a) - getPlayerValue(b); })[0];
  if (weakest !== undefined) {
    weakest.teamId = null;
    weakest.contract = null;
  }
  if (!save.playerDatabase.includes(player)) {
    save.playerDatabase.push(player);
  }
  sign(player, team, salary, years);
  return weakest;
}

export function getAcademyChance(save, player, academy) {
  const values = save.playerDatabase.map(getPlayerValue).sort(function (a, b) { return a - b; });
  const mean = values[Math.floor(values.length * 0.3)];
  return clamp(0.5 + start.ACADEMY_SLOPE * (getPlayerValue(player) - (mean + academy.level)), 0.05, 0.95);
}

// The academies he applied to pick or not, in the order he listed them. Returns { academyId or null, chances: [{ academyId, chance, picked }] }.
export function runAcademyPicks(save, player, academyIds, seed) {
  const random = createSeededRandom(hashText("academy|" + seed + "|" + player.id));
  const chances = [];
  let academyId = null;
  for (const id of academyIds.slice(0, start.ACADEMY_APPLY_LIMIT)) {
    const academy = start.ACADEMIES.find(function (entry) { return entry.id === id; });
    const chance = getAcademyChance(save, player, academy);
    const picked = academyId === null && random() < chance;
    chances.push({ academyId: id, chance: chance, picked: picked });
    if (picked) {
      academyId = id;
    }
  }
  return { academyId: academyId, chances: chances };
}

// Offers from teams of the level he picked: [{ teamId, salary, years, minutes }], the best placed first.
export function getFreeAgentOffers(save, player, levelId, seed) {
  const level = start.FREE_AGENT_LEVELS.find(function (entry) { return entry.id === levelId; });
  if (level === undefined || level.count === 0) {
    return [];
  }
  const profiles = getTeamProfiles(save.teams, save.playerDatabase);
  const ordered = save.teams.slice().sort(function (a, b) { return profiles[b.id].measures.strength - profiles[a.id].measures.strength; });
  const teams = ordered.slice(level.from, level.from + level.count);
  const random = createSeededRandom(hashText("offers|" + seed + "|" + player.id));
  const chosen = teams.slice().sort(function () { return random() - 0.5; }).slice(0, start.FREE_AGENT_OFFERS);
  return chosen.map(function (team) {
    const better = rosterOf(save.playerDatabase, team.id).filter(function (other) { return getPlayerValue(other) > getPlayerValue(player); }).length;
    return { teamId: team.id, salary: getAskedSalary(player, random), years: getContractYears(player.age, random), minutes: getRankMinutes(better) };
  });
}

// The market salary of a player placed directly on a team.
export function getPlacedContract(player, random) {
  return { salary: getMarketSalary(getPlayerValue(player)), years: getContractYears(player.age, random) };
}

// A copy of a player from another world (Ola, 24 Dec): his stats, potential, body, cards and looks, and nothing that happened to him (no achievements, items, nickname,
// contract, team, relationships or morale). He gets a new id in this save.
const NOT_COPIED = ["id", "teamId", "contract", "holds", "nickname", "createdByUser", "prospect", "academyId", "draftYear", "startSeed", "morale", "agingCurve"];

export function copyPlayer(save, source) {
  const copy = JSON.parse(JSON.stringify(source));
  for (const field of NOT_COPIED) {
    delete copy[field];
  }
  copy.id = nextId(save);
  copy.teamId = null;
  copy.contract = null;
  copy.createdByUser = true;
  return copy;
}
