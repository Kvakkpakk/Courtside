import * as config from "../../data/league/contractConfig.js";
import { ROSTER_SIZE } from "../../data/league/teamConfig.js";
import { positions } from "../../data/player/playerConfig.js";
import { createPlayer } from "../generation/playerGenerator.js";
import { agePlayer, shouldRetire, chooseFocus, getProgress } from "../progression/progression.js";
import { getPlayerValue, getPlayerPotential } from "./value.js";
import { getMarketSalary, getContractYears, getAskedSalary, getPayroll } from "./contracts.js";
import { createSeededRandom, hashText } from "../shared/seeded.js";
import { getFocusPlayerIds } from "./seats.js";
import { getChain } from "./command.js";
import { ensureTraits } from "./personality.js";
import { clamp } from "../shared/utils.js";
import { getRecruitBonus, rosterOf, sign, settleContractMinutes, runOwnerMarket, runStaffMarket, runPlayerMarket } from "./market.js";
import { isMaxed } from "../progression/progression.js";
import { randomBellAround } from "../shared/utils.js";

// The offseason (Ola's order, docs/planned/league.md): the year ends (age, decline, retirements), contracts run out, teams re-sign, the draft, free agency, the pool is trimmed.
// Everything is seeded from the year, so the same league gives the same offseason. runOffseason changes save.playerDatabase and returns a report for the season page.
// Players who retire or leave are removed from the database and kept in save.retired (name, age, year).

function nextId(save) {
  let max = 0;
  for (const list of [save.playerDatabase, save.coaches, save.commentators, save.referees, save.journalists || []]) {
    for (const person of list) {
      max = Math.max(max, person.id);
    }
  }
  return max + 1;
}

// 1. The year ends: everyone is a year older, the decline is taken, the old retire.
function endYear(save, report, seedText) {
  const players = save.playerDatabase;
  const ranked = players.slice().sort(function (a, b) { return getPlayerValue(b) - getPlayerValue(a); });
  const rank = new Map(ranked.map(function (player, index) { return [player.id, index]; }));
  const keep = [];
  for (const player of players) {
    agePlayer(player);
    if (shouldRetire(player, rank.get(player.id), players.length, seedText)) {
      save.retired.push({ id: player.id, firstName: player.firstName, lastName: player.lastName, age: player.age, year: save.year, teamId: player.teamId });
      if (save.seat && save.seat.kind === "player" && save.seat.playerId === player.id) {
        save.seat.retired = true;
        report.playerRetired = true;
      }
      report.retired.push({ playerId: player.id, name: player.firstName.charAt(0) + ". " + player.lastName, age: player.age, teamId: player.teamId });
      continue;
    }
    keep.push(player);
  }
  save.playerDatabase = keep;
}

// 2 and 3. Contracts run a year down; the ones that end go to their team's re-sign decision, the rest of the team keeps playing.
function expireAndResign(save, report, random) {
  const players = save.playerDatabase;
  const free = [];
  for (const team of save.teams) {
    const roster = rosterOf(players, team.id);
    for (const player of roster) {
      player.contract.years -= 1;
    }
    const expiring = roster.filter(function (player) { return player.contract.years <= 0; });
    const byValue = roster.slice().sort(function (a, b) { return getPlayerValue(b) - getPlayerValue(a); });
    for (const player of expiring) {
      const rank = byValue.indexOf(player);
      const ask = getAskedSalary(player, random);
      const room = config.SALARY_CAP - getPayroll(players, team.id) + player.contract.salary;
      if (rank < config.RESIGN_RANK && random() < config.RESIGN_CHANCE && ask <= room) {
        player.contract = { salary: ask, years: getContractYears(player.age, random) };
        report.resigned += 1;
      } else {
        player.teamId = null;
        player.contract = null;
        free.push(player);
      }
    }
  }
  report.expired = free.length;
  return free;
}

// 4. The draft class: the graduates of the academies.
function createDraftClass(save, startId, random) {
  const prospects = [];
  const count = config.ACADEMY_COUNT * config.ACADEMY_CLASS_SIZE;
  for (let index = 0; index < count; index++) {
    const age = config.PROSPECT_AGES[Math.floor(random() * config.PROSPECT_AGES.length)];
    const shift = randomBellAround(config.PROSPECT_CEILING_AVERAGE, config.PROSPECT_CEILING_SPREAD, -20, 12);
    const prospect = createPlayer(startId + index, { position: positions[index % positions.length] }, { age: age, ceilingShift: shift });
    prospect.teamId = null;
    prospect.contract = null;
    prospect.academyId = (index % config.ACADEMY_COUNT) + 1;
    prospect.draftYear = save.year;
    prospects.push(prospect);
  }
  // A player created at the start (data/league/startConfig.js) who waits for the draft joins the class in place of generated prospects of the same academy (or the last ones).
  const waiting = save.playerDatabase.filter(function (player) { return player.prospect === true && player.teamId === null; });
  for (const player of waiting) {
    const same = prospects.filter(function (entry) { return entry.academyId === player.academyId && !entry.createdByUser; });
    const out = (same.length > 0 ? same : prospects.filter(function (entry) { return !entry.createdByUser; })).pop();
    prospects.splice(prospects.indexOf(out), 1, player);
    delete player.prospect;
    player.draftYear = save.year;
  }
  save.playerDatabase = save.playerDatabase.filter(function (player) { return !waiting.includes(player); });
  return prospects;
}

// The draft order. Teams that missed the Cup pick first in reverse circuit points, the first LOTTERY_PICKS of them drawn with weights by lottery;
// then the Cup teams in reverse points. Round 2 is the same order without a lottery.
function getDraftOrder(save, random) {
  const season = save.season;
  const cupTeams = season.cup.teams;
  const reverse = function (ids) {
    return ids.slice().sort(function (a, b) { return season.points[a] - season.points[b] || b - a; });
  };
  const missed = reverse(save.teams.map(function (team) { return team.id; }).filter(function (id) { return !cupTeams.includes(id); }));
  const lottery = [];
  const left = missed.slice();
  for (let pick = 0; pick < Math.min(config.LOTTERY_PICKS, left.length); pick++) {
    const weights = left.map(function (id, index) { return config.LOTTERY_WEIGHTS[missed.indexOf(id)] || 0.1; });
    let roll = random() * weights.reduce(function (sum, value) { return sum + value; }, 0);
    let chosen = 0;
    for (let index = 0; index < left.length; index++) {
      roll -= weights[index];
      if (roll <= 0) {
        chosen = index;
        break;
      }
    }
    lottery.push(left.splice(chosen, 1)[0]);
  }
  const firstRound = lottery.concat(left, reverse(cupTeams));
  const all = [];
  for (let round = 0; round < config.DRAFT_ROUNDS; round++) {
    all.push(...firstRound);
  }
  return all;
}

function getRookieSalary(pickNumber) {
  const picks = config.DRAFT_ROUNDS * 16;
  const share = (pickNumber - 1) / (picks - 1);
  return Math.round(config.ROOKIE_SALARY_FIRST - (config.ROOKIE_SALARY_FIRST - config.ROOKIE_SALARY_LAST) * share);
}

// How a team values a prospect (no luck): value against potential, shifted by the owner (a winning owner wants players who help now, a developing one wants potential),
// plus the GM's and the coach's wish for the team's style (getRecruitBonus).
export function getDraftScore(save, team, prospect) {
  const owner = getChain(save, team.id).owner;
  const traits = ensureTraits(owner, "owner");
  const nowShare = clamp(0.5 + (traits.winning - traits.development) / 200, 0.2, 0.8);
  return nowShare * getPlayerValue(prospect) + (1 - nowShare) * getPlayerPotential(prospect) + getRecruitBonus(save, team, prospect);
}

// A mock draft: the order, every team taking the best prospect left by its own score, no luck. Returns [{ pick, teamId, playerId }].
function getMockDraft(save, prospects, order) {
  const pool = prospects.slice();
  return order.map(function (teamId, index) {
    const team = save.teams.find(function (entry) { return entry.id === teamId; });
    let best = pool[0];
    for (const prospect of pool) {
      if (getDraftScore(save, team, prospect) > getDraftScore(save, team, best)) {
        best = prospect;
      }
    }
    pool.splice(pool.indexOf(best), 1);
    return { pick: index + 1, teamId: teamId, playerId: best.id };
  });
}

// 4. The draft: each pick takes the best prospect left as the team sees him (value and potential, with some noise). A pick is a right: the team signs him if it has a spot
// (or he is better than its worst player), otherwise he goes to the pool.
function runDraft(save, prospects, free, report, random, order) {
  const pool = prospects.slice();
  const teamsById = new Map(save.teams.map(function (team) { return [team.id, team]; }));
  report.draft = [];
  order.forEach(function (teamId, index) {
    const team = teamsById.get(teamId);
    const roster = rosterOf(save.playerDatabase, teamId);
    let best = null;
    let bestScore = -Infinity;
    for (const prospect of pool) {
      const score = getDraftScore(save, team, prospect) + (random() - 0.5) * 6;
      if (score > bestScore) {
        bestScore = score;
        best = prospect;
      }
    }
    pool.splice(pool.indexOf(best), 1);
    const worst = roster.reduce(function (low, player) { return Math.min(low, getPlayerValue(player)); }, Infinity);
    const pickNumber = index + 1;
    const salary = getRookieSalary(pickNumber);
    const room = config.SALARY_CAP - getPayroll(save.playerDatabase, teamId) >= salary;
    const spot = roster.length < ROSTER_SIZE || (getPlayerValue(best) > worst && roster.length < ROSTER_SIZE + 1);
    report.draft.push({ pick: pickNumber, teamId: teamId, playerId: best.id, signed: spot && room });
    save.playerDatabase.push(best);
    if (spot && room) {
      sign(best, team, salary, config.ROOKIE_YEARS);
    } else {
      free.push(best);
    }
  });
  // Undrafted: a share hangs around (the better ones first), the rest leave the league.
  const stay = Math.round(pool.length * config.UNDRAFTED_STAY_SHARE);
  pool.sort(function (a, b) { return getPlayerValue(b) - getPlayerValue(a); });
  // The player of the player seat never leaves the league by going undrafted: he stays in the pool.
  const seatId = save.seat && save.seat.kind === "player" ? save.seat.playerId : null;
  const staying = pool.slice(0, stay).concat(pool.slice(stay).filter(function (player) { return player.id === seatId; }));
  staying.forEach(function (player) {
    save.playerDatabase.push(player);
    free.push(player);
  });
  report.undraftedLeft = pool.length - staying.length;
}

// 6. A team over the roster size releases its lowest-valued players to the pool.
function trimRosters(save) {
  for (const team of save.teams) {
    const roster = rosterOf(save.playerDatabase, team.id).sort(function (a, b) { return getPlayerValue(a) - getPlayerValue(b); });
    while (roster.length > ROSTER_SIZE) {
      const out = roster.shift();
      out.teamId = null;
      out.contract = null;
    }
  }
}

// 7. The pool keeps POOL_MAX players; the weakest and oldest leave the league.
function trimPool(save, report) {
  const pool = save.playerDatabase.filter(function (player) { return player.teamId === null; });
  pool.sort(function (a, b) { return (getPlayerValue(b) - 0.3 * b.age) - (getPlayerValue(a) - 0.3 * a.age); });
  // The player of the player seat is never pushed out of the league: he stays in the pool until a team takes him.
  const seatId = save.seat && save.seat.kind === "player" ? save.seat.playerId : null;
  const out = pool.slice(config.POOL_MAX).filter(function (player) { return player.id !== seatId; });
  for (const player of out) {
    save.retired.push({ id: player.id, firstName: player.firstName, lastName: player.lastName, age: player.age, year: save.year, teamId: null, left: true });
  }
  const gone = new Set(out.map(function (player) { return player.id; }));
  save.playerDatabase = save.playerDatabase.filter(function (player) { return !gone.has(player.id); });
  report.leftPool = out.length;
}

// A new training focus for every player (the AI's pick), now that the year's units are empty.
// The players whose focus the user chooses keep theirs unless that stat has maxed out (then it is empty until he picks another).
function chooseFocuses(save) {
  const own = getFocusPlayerIds(save);
  for (const player of save.playerDatabase) {
    const progress = getProgress(player);
    if (own.has(player.id)) {
      if (progress.focus !== null && isMaxed(player, progress.focus)) {
        progress.focus = null;
      }
      continue;
    }
    progress.focus = chooseFocus(player);
  }
}

export function runOffseason(save) {
  const seedText = "offseason|" + save.year;
  const random = createSeededRandom(hashText(seedText));
  const report = { year: save.year, retired: [], resigned: 0, expired: 0, draft: [], signed: [], undraftedLeft: 0, leftPool: 0 };
  if (save.retired === undefined) {
    save.retired = [];
  }
  endYear(save, report, seedText);
  const free = expireAndResign(save, report, random);
  const prospects = createDraftClass(save, nextId(save), random);
  // The order and a mock draft first. Then the owners' market: a new owner right before the draft can change a team's board (his traits count in getDraftScore), and the report
  // keeps what the mock draft said and what changed. The staff of that season (GM and coach) still run the draft; they are replaced after it (js/league/market.js).
  const order = getDraftOrder(save, random);
  report.mockDraft = getMockDraft(save, prospects, order);
  runOwnerMarket(save, report, random);
  const mockAfter = getMockDraft(save, prospects, order);
  report.boardShifts = mockAfter.filter(function (entry, index) { return entry.playerId !== report.mockDraft[index].playerId && report.ownerSales.some(function (sale) { return sale.teamId === entry.teamId; }); }).map(function (entry) {
    return { pick: entry.pick, teamId: entry.teamId, wasPlayerId: report.mockDraft[entry.pick - 1].playerId, nowPlayerId: entry.playerId };
  });
  runDraft(save, prospects, free, report, random, order);
  runStaffMarket(save, report, random);
  runPlayerMarket(save, report, random);
  trimRosters(save);
  runPlayerMarket(save, report, random);
  trimPool(save, report);
  settleContractMinutes(save, report);
  chooseFocuses(save);
  return report;
}
