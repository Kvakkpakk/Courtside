import { getRecruitBonus } from "./market.js";
import * as config from "../../data/league/tradeConfig.js";
import { SALARY_CAP, SALARY_MAX } from "../../data/league/contractConfig.js";
import { ROSTER_SIZE } from "../../data/league/teamConfig.js";
import { getPlayerValue, getPlayerPotential } from "./value.js";
import { getMarketSalary, getPayroll } from "./contracts.js";
import { createSeededRandom, hashText } from "../shared/seeded.js";

// What a team is looking for: a contender wants players who help now, a rebuilding team wants young players with potential, in between a bit of both.
// The mode comes from last season's circuit points and from the age lean the team started with.
export function getTeamMode(save, team) {
  const points = save.season.points;
  const order = Object.keys(points).map(Number).sort(function (a, b) { return points[b] - points[a]; });
  const rank = order.indexOf(team.id) + 1;
  const lean = team.startDials === undefined ? 0 : team.startDials.ageLean;
  const rankScore = rank <= config.CONTENDER_RANK_MAX ? 1 : rank >= config.REBUILD_RANK_MIN ? -1 : 0;
  // A veteran team leans to contending, a young one to rebuilding.
  const total = rankScore + (lean > 2 ? 0.5 : lean < -2 ? -0.5 : 0);
  return total >= 1 ? "contender" : total <= -1 ? "rebuilding" : "balanced";
}

// What a team gets from having a player: his value now and potential by its mode, age, a bargain on salary and a need at his position.
export function getTeamWorth(team, mode, player, roster, save) {
  const weights = config.MODES[mode];
  let worth = weights.now * getPlayerValue(player) + weights.potential * getPlayerPotential(player);
  worth += weights.young * Math.max(0, config.YOUNG_AGE - player.age) - weights.old * Math.max(0, player.age - config.OLD_AGE);
  if (player.contract) {
    worth += (config.SALARY_WEIGHT * (getMarketSalary(getPlayerValue(player)) - player.contract.salary)) / 100;
  }
  const count = roster.filter(function (other) { return other.positions[0] === player.positions[0]; }).length;
  worth += count < 2 ? config.NEED_BONUS : count > 3 ? -config.NEED_BONUS : 0;
  // The GM's own wish for the team type and the coach's push (js/league/market.js, getRecruitBonus).
  return worth + getRecruitBonus(save, team, player);
}

// Looks at a trade: players of team A (idsA) for players of team B (idsB). Returns { legal, reason, gainA, gainB } where gain is what each team gets minus what it gives, by its own worth.
export function evaluateTrade(save, teamA, idsA, teamB, idsB) {
  const players = save.playerDatabase;
  const byId = new Map(players.map(function (player) { return [player.id, player]; }));
  const outA = idsA.map(function (id) { return byId.get(id); });
  const outB = idsB.map(function (id) { return byId.get(id); });
  if (outA.concat(outB).some(function (player) { return player === undefined; })) {
    return { legal: false, reason: "A player is not in the league." };
  }
  if (outA.some(function (player) { return player.teamId !== teamA.id; }) || outB.some(function (player) { return player.teamId !== teamB.id; })) {
    return { legal: false, reason: "A player is not on that team." };
  }
  const salary = function (list) { return list.reduce(function (sum, player) { return sum + player.contract.salary; }, 0); };
  const payrollA = getPayroll(players, teamA.id) - salary(outA) + salary(outB);
  const payrollB = getPayroll(players, teamB.id) - salary(outB) + salary(outA);
  const rosterSizeA = players.filter(function (player) { return player.teamId === teamA.id; }).length - outA.length + outB.length;
  const rosterSizeB = players.filter(function (player) { return player.teamId === teamB.id; }).length - outB.length + outA.length;
  if (rosterSizeA > ROSTER_SIZE || rosterSizeB > ROSTER_SIZE || rosterSizeA < ROSTER_SIZE - 1 || rosterSizeB < ROSTER_SIZE - 1) {
    return { legal: false, reason: "A roster would be the wrong size." };
  }
  // A team over the cap after the trade must take back no more salary than it sends.
  if ((payrollA > SALARY_CAP && salary(outB) > salary(outA)) || (payrollB > SALARY_CAP && salary(outA) > salary(outB))) {
    return { legal: false, reason: "A team would be over the cap." };
  }
  const rosterA = players.filter(function (player) { return player.teamId === teamA.id && !idsA.includes(player.id); });
  const rosterB = players.filter(function (player) { return player.teamId === teamB.id && !idsB.includes(player.id); });
  const modeA = getTeamMode(save, teamA);
  const modeB = getTeamMode(save, teamB);
  const worth = function (team, mode, roster, list) {
    return list.reduce(function (sum, player) { return sum + getTeamWorth(team, mode, player, roster, save); }, 0);
  };
  return {
    legal: true,
    gainA: worth(teamA, modeA, rosterA, outB) - worth(teamA, modeA, rosterA, outA),
    gainB: worth(teamB, modeB, rosterB, outA) - worth(teamB, modeB, rosterB, outB),
  };
}

export function executeTrade(teamA, idsA, teamB, idsB, players) {
  for (const player of players) {
    if (idsA.includes(player.id)) {
      player.teamId = teamB.id;
    } else if (idsB.includes(player.id)) {
      player.teamId = teamA.id;
    }
  }
}

// A trade window: the AI teams look for one-for-one trades that both sides gain from (each by what it is looking for). Teams the player controls are left out.
// Returns the trades made: [{ teamA, teamB, outA: [ids], outB: [ids], gainA, gainB }].
export function runTradeWindow(save, seedText, controlledTeamIds) {
  const random = createSeededRandom(hashText("trades|" + seedText));
  const players = save.playerDatabase;
  const teams = save.teams.filter(function (team) { return !controlledTeamIds.includes(team.id); });
  const done = [];
  const used = new Set();
  const counts = new Map();
  for (let attempt = 0; attempt < config.ATTEMPTS && done.length < config.MAX_TRADES; attempt++) {
    const teamA = teams[Math.floor(random() * teams.length)];
    const teamB = teams[Math.floor(random() * teams.length)];
    if (teamA === teamB || (counts.get(teamA.id) || 0) >= config.MAX_PER_TEAM || (counts.get(teamB.id) || 0) >= config.MAX_PER_TEAM) {
      continue;
    }
    const rosterA = players.filter(function (player) { return player.teamId === teamA.id; });
    const rosterB = players.filter(function (player) { return player.teamId === teamB.id; });
    // The owner's orders (js/league/command.js): the GM sells from the trade block first and goes for the wanted block; an ordered trade only has to cost his team nothing.
    const blockIds = (teamA.tradeBlock || []).filter(function (id) { return rosterA.some(function (player) { return player.id === id; }); });
    const wantedIds = (teamA.wantedBlock || []).filter(function (id) { return rosterB.some(function (player) { return player.id === id; }); });
    const ordered = blockIds.length > 0 || wantedIds.length > 0;
    const pool = blockIds.length > 0 ? rosterA.filter(function (player) { return blockIds.includes(player.id); }) : rosterA;
    const giver = pool[Math.floor(random() * pool.length)];
    const targets = wantedIds.length > 0 ? rosterB.filter(function (player) { return wantedIds.includes(player.id); }) : rosterB;
    let best = null;
    for (const other of targets) {
      const result = evaluateTrade(save, teamA, [giver.id], teamB, [other.id]);
      const minA = ordered ? config.ORDERED_MIN_GAIN : config.MIN_GAIN;
      if (!result.legal || result.gainA < minA || result.gainB < config.MIN_GAIN) {
        continue;
      }
      const score = Math.min(result.gainA, result.gainB);
      if (best === null || score > best.score) {
        best = { other: other, score: score, result: result };
      }
    }
    if (best === null) {
      continue;
    }
    executeTrade(teamA, [giver.id], teamB, [best.other.id], players);
    for (const list of ["tradeBlock", "wantedBlock"]) {
      for (const team of [teamA, teamB]) {
        if (team[list] !== undefined) {
          team[list] = team[list].filter(function (id) { return id !== giver.id && id !== best.other.id; });
        }
      }
    }
    counts.set(teamA.id, (counts.get(teamA.id) || 0) + 1);
    counts.set(teamB.id, (counts.get(teamB.id) || 0) + 1);
    used.add(giver.id);
    done.push({ teamA: teamA.id, teamB: teamB.id, outA: [giver.id], outB: [best.other.id], gainA: best.result.gainA, gainB: best.result.gainB, modeA: getTeamMode(save, teamA), modeB: getTeamMode(save, teamB) });
  }
  return done;
}
