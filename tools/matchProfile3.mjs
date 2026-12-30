// The stat profile of the new engine (js/match3/): plays seeded games on the same leagues and matchups as archive/match-v2/tools/matchProfile.mjs and prints the same stat profile, next to the old
// engine's stored one (tools/profiles/old-engine-2026-12-25.json) when --compare is given. This is the "after" of docs/planned/rewrite-scorecard.md (step 6).
//   node tools/matchProfile3.mjs [--games 60] [--out tools/profiles/match3-name.json] [--compare tools/profiles/old-engine-2026-12-25.json]
import fs from "node:fs";
import path from "node:path";
import { generateLeague } from "../js/generation/teamGenerator.js";
import { buildMatchSetup } from "../js/season/matchSummary.js";
import { runGame } from "../js/match3/flow/runGame.js";

function getOption(name, fallback) {
  const index = process.argv.indexOf("--" + name);
  return index === -1 ? fallback : process.argv[index + 1];
}
const GAMES = Number(getOption("games", 60));
const OUT = getOption("out", undefined);
const COMPARE = getOption("compare", undefined);
const LEAGUE_SIZE = 8;
const GAMES_PER_LEAGUE = 10;

function seedRandom(seed) {
  let state = (seed * 2654435761) >>> 0;
  Math.random = function () {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const leagues = new Map();
function getLeague(index) {
  if (!leagues.has(index)) {
    seedRandom(100 + index);
    leagues.set(index, generateLeague(LEAGUE_SIZE));
  }
  return leagues.get(index);
}

function createRosters(gameIndex) {
  const league = getLeague(Math.floor(gameIndex / GAMES_PER_LEAGUE));
  const ids = [...new Set(league.players.map((player) => player.teamId))].filter((id) => id !== undefined && id !== null);
  const home = ids[gameIndex % ids.length];
  let away = ids[(gameIndex + 1 + Math.floor(gameIndex / ids.length)) % ids.length];
  if (away === home) {
    away = ids[(ids.indexOf(home) + 1) % ids.length];
  }
  const coachOf = (id) => league.coaches.find((coach) => coach.teamId === id) || league.coaches[id - 1];
  const roster = (id) => league.players.filter((player) => player.teamId === id);
  return { rosters: { home: roster(home), away: roster(away) }, coaches: { home: coachOf(home), away: coachOf(away) } };
}

const totals = { games: 0, teamGames: 0, points: 0, pointsSquares: 0, fga: 0, fgm: 0, tpa: 0, tpm: 0, fta: 0, ftm: 0, assists: 0, oreb: 0, dreb: 0, steals: 0, turnovers: 0, fouls: 0, possessions: 0, overtimes: 0, margin: 0 };
const minuteShares = [];
let milliseconds = 0;
for (let index = 0; index < GAMES; index++) {
  const { rosters, coaches } = createRosters(index);
  const seed = 1000 + index;
  seedRandom(seed);
  const started = performance.now();
  const result = runGame(buildMatchSetup(rosters, { seed, referees: undefined, coaches }));
  milliseconds += performance.now() - started;
  totals.games += 1;
  totals.possessions += result.possessions;
  totals.overtimes += Math.max(0, result.periods.length - 4);
  totals.margin += Math.abs(result.score.home - result.score.away);
  for (const side of ["home", "away"]) {
    const team = result.box.teams[side];
    totals.teamGames += 1;
    totals.points += result.score[side];
    totals.pointsSquares += result.score[side] * result.score[side];
    for (const key of ["fga", "fgm", "tpa", "tpm", "fta", "ftm", "assists", "oreb", "dreb", "steals", "turnovers", "fouls"]) {
      totals[key] += team[key];
    }
  }
  const unitsOfGame = Object.values(result.box.players).reduce((sum, line) => sum + line.units, 0) / 10;
  for (const line of Object.values(result.box.players)) {
    if (line.units > 0) {
      minuteShares.push(line.units / unitsOfGame);
    }
  }
}

const perTeamGame = (value) => Number((value / totals.teamGames).toFixed(2));
const share = (a, b) => Number((a / b).toFixed(4));
const mean = totals.points / totals.teamGames;
minuteShares.sort((a, b) => b - a);
const at = (fraction) => Number((minuteShares[Math.min(minuteShares.length - 1, Math.floor(minuteShares.length * fraction))] * 48).toFixed(1));
const stats = {
  games: totals.games,
  pointsPerTeamGame: perTeamGame(totals.points),
  pointsSd: Number(Math.sqrt(totals.pointsSquares / totals.teamGames - mean * mean).toFixed(2)),
  possessionsPerGame: Number((totals.possessions / totals.games).toFixed(1)),
  meanMargin: Number((totals.margin / totals.games).toFixed(2)),
  overtimesPerGame: Number((totals.overtimes / totals.games).toFixed(3)),
  fgaPerTeamGame: perTeamGame(totals.fga),
  fgPct: share(totals.fgm, totals.fga),
  threeAttemptShare: share(totals.tpa, totals.fga),
  threePct: share(totals.tpm, totals.tpa),
  ftaPerTeamGame: perTeamGame(totals.fta),
  ftPct: share(totals.ftm, totals.fta),
  assistsPerTeamGame: perTeamGame(totals.assists),
  orebPerTeamGame: perTeamGame(totals.oreb),
  drebPerTeamGame: perTeamGame(totals.dreb),
  stealsPerTeamGame: perTeamGame(totals.steals),
  turnoversPerTeamGame: perTeamGame(totals.turnovers),
  foulsPerTeamGame: perTeamGame(totals.fouls),
  minutesByRank: { topPlayer: at(0), p25: at(0.25), median: at(0.5), p75: at(0.75) },
};
console.log("match3 stats", JSON.stringify(stats), "| seconds per game", (milliseconds / 1000 / GAMES).toFixed(1));
if (OUT !== undefined) {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify({ meta: { date: new Date().toISOString().slice(0, 10), games: GAMES, node: process.version }, stats }, null, 1));
  console.log("written", OUT);
}
if (COMPARE !== undefined) {
  const before = JSON.parse(fs.readFileSync(COMPARE, "utf8")).sim.stats;
  for (const key of Object.keys(stats)) {
    if (typeof stats[key] === "number" && typeof before[key] === "number") {
      console.log(key.padEnd(24), String(before[key]).padStart(8), "->", String(stats[key]).padStart(8));
    }
  }
}
