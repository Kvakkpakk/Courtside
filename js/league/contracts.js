import * as config from "../../data/league/contractConfig.js";
import { getPlayerValue } from "./value.js";
import { createSeededRandom, hashText } from "../shared/seeded.js";

const START_CAP_LIMIT = 0.97;

// Contracts: player.contract = { salary, years } (years left, counting the season in play), null for a free agent.

export function getMarketSalary(value) {
  const share = Math.max(0, Math.min(1, (value - config.VALUE_FLOOR) / (config.VALUE_TOP - config.VALUE_FLOOR)));
  return Math.round(config.SALARY_MIN + (config.SALARY_MAX - config.SALARY_MIN) * Math.pow(share, config.VALUE_POWER));
}

export function getContractYears(age, random) {
  const band = config.CONTRACT_YEARS.find(function (entry) { return age <= entry.maxAge; });
  return band.min + Math.floor(random() * (band.max - band.min + 1));
}

// The salary a player asks for now (the market salary with his own bargaining).
export function getAskedSalary(player, random) {
  const factor = config.ASK_MIN + random() * (config.ASK_MAX - config.ASK_MIN);
  return Math.max(config.SALARY_MIN, Math.min(config.SALARY_MAX, Math.round(getMarketSalary(getPlayerValue(player)) * factor)));
}

export function getPayroll(players, teamId) {
  return players.reduce(function (sum, player) {
    return player.teamId === teamId && player.contract ? sum + player.contract.salary : sum;
  }, 0);
}

// Contracts for a new league: market salaries scaled so the average payroll is START_PAYROLL_SHARE of the cap, random years left.
export function assignStartContracts(players, teams) {
  const random = createSeededRandom(hashText("startContracts|" + players.length));
  const raw = players.map(function (player) { return getMarketSalary(getPlayerValue(player)); });
  const rawTotal = players.reduce(function (sum, player, index) { return player.teamId === null ? sum : sum + raw[index]; }, 0);
  const scale = (config.SALARY_CAP * config.START_PAYROLL_SHARE * teams.length) / rawTotal;
  players.forEach(function (player, index) {
    if (player.teamId === null) {
      player.contract = null;
      return;
    }
    const salary = Math.max(config.SALARY_MIN, Math.min(config.SALARY_MAX, Math.round(raw[index] * scale)));
    player.contract = { salary: salary, years: 1 + Math.floor(random() * 4) };
  });
  // No team starts over the cap: a team that would be is scaled down (never below the minimum salary).
  for (const team of teams) {
    const roster = players.filter(function (player) { return player.teamId === team.id; });
    const payroll = roster.reduce(function (sum, player) { return sum + player.contract.salary; }, 0);
    const limit = config.SALARY_CAP * START_CAP_LIMIT;
    if (payroll > limit) {
      for (const player of roster) {
        player.contract.salary = Math.max(config.SALARY_MIN, Math.floor(player.contract.salary * limit / payroll));
      }
    }
  }
}
