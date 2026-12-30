// The match profile: plays seeded games and writes (1) a hash of the outcome of every game, (2) a hash of the court frames, (3) the stat profile, (4) the speed.
//   node tools/matchProfile.mjs [--games 200] [--live 40] [--out tools/profiles/name.json] [--compare tools/profiles/other.json]
// Used as the safety net while the old engine is being touched (the hashes must stay the same) and as the acceptance target for the new engine
// (it cannot match the hashes; its stat profile must land close to this one, see docs/planned/redo-and-refactor.md sections 1 and 9).
//
// The hashes are over rounded numbers (6 decimals): the same game played in Node, Chromium and WebKit differs in the last digits of some numbers,
// the outcomes are the same (checked 25 Dec 2026). Frames are hashed separately from the rest of an event, so a change that only adds frame fields
// keeps the outcome hash.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { generateLeague } from "../js/generation/teamGenerator.js";
import { simulateGame, playGame } from "../js/match/game.js";
import { getSeededRandom } from "../js/match/seededRandom.js";
import { GAME_MINUTES } from "../data/match/gameConfig.js";

function getOption(name, fallback) {
  const index = process.argv.indexOf("--" + name);
  return index === -1 ? fallback : process.argv[index + 1];
}
const GAMES = Number(getOption("games", 200));
const LIVE_GAMES = Number(getOption("live", 40));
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

function round(key, value) {
  return typeof value === "number" && !Number.isInteger(value) ? Number(value.toFixed(6)) : value;
}
function hash(text) {
  return crypto.createHash("sha1").update(text).digest("hex").slice(0, 12);
}
// The hash of the outcome: every event without its frame and the final state of the game; the hash of the frames: the frames only.
function hashGame(game) {
  const events = game.events.map(function (event) {
    const { frame, ...rest } = event;
    return rest;
  });
  const frames = game.events.map(function (event) {
    return event.frame === undefined ? null : event.frame;
  });
  return {
    outcome: hash(JSON.stringify({ events, score: game.score, box: game.box, possessions: game.possessions }, round)),
    frames: hash(JSON.stringify(frames, round)),
  };
}

function fingerprintEngine() {
  const files = [];
  for (const dir of ["js/match", "data/match"]) {
    for (const name of fs.readdirSync(dir).sort()) {
      if (name.endsWith(".js")) {
        files.push(path.join(dir, name));
      }
    }
  }
  const all = crypto.createHash("sha1");
  for (const file of files) {
    all.update(file + "\n" + fs.readFileSync(file));
  }
  return { files: files.length, sha1: all.digest("hex").slice(0, 12) };
}

const leagues = new Map();
function getLeague(index) {
  if (!leagues.has(index)) {
    seedRandom(100 + index);
    leagues.set(index, generateLeague(LEAGUE_SIZE));
  }
  return leagues.get(index);
}
function createTeams(gameIndex) {
  const league = getLeague(Math.floor(gameIndex / GAMES_PER_LEAGUE));
  const ids = [...new Set(league.players.map((player) => player.teamId))].filter((id) => id !== undefined && id !== null);
  const home = ids[gameIndex % ids.length];
  let away = ids[(gameIndex + 1 + Math.floor(gameIndex / ids.length)) % ids.length];
  if (away === home) {
    away = ids[(ids.indexOf(home) + 1) % ids.length];
  }
  const coachOf = (id) => league.coaches.find((coach) => coach.teamId === id) || league.coaches[id - 1];
  const roster = (id) => league.players.filter((player) => player.teamId === id);
  return { home: { name: "H" + home, roster: roster(home), coach: coachOf(home) }, away: { name: "A" + away, roster: roster(away), coach: coachOf(away) } };
}

// A live game: the home team is "controlled" and every prompt is answered by a seeded policy, so the same run gives the same game.
function playLive(teams, seed) {
  const generator = playGame(teams, { seed, control: { side: "home", mode: "team" } });
  let step = generator.next();
  let asked = 0;
  while (!step.done) {
    const options = step.value.prompt === undefined ? undefined : step.value.prompt.options;
    const answer = options !== undefined && options.length > 0 ? Math.floor(getSeededRandom(seed, "autoAnswer", asked) * options.length) : undefined;
    asked += 1;
    step = generator.next(answer);
  }
  return { game: step.value, asked };
}

function createTotals() {
  return { games: 0, teamGames: 0, points: 0, fga: 0, fgm: 0, tpa: 0, tpm: 0, fta: 0, ftm: 0, assists: 0, oreb: 0, dreb: 0, steals: 0, blocks: 0, turnovers: 0, fouls: 0, possessions: 0, overtimes: 0, margin: 0, pointsSquares: 0 };
}
function addGame(totals, game) {
  totals.games += 1;
  totals.possessions += game.possessions;
  totals.overtimes += Math.max(0, game.periods.length - 4);
  totals.margin += Math.abs(game.score.home - game.score.away);
  for (const side of ["home", "away"]) {
    totals.teamGames += 1;
    totals.points += game.score[side];
    totals.pointsSquares += game.score[side] * game.score[side];
    for (const line of Object.values(game.box[side])) {
      totals.fga += line.fga; totals.fgm += line.fgm; totals.tpa += line.tpa; totals.tpm += line.tpm;
      totals.fta += line.fta; totals.ftm += line.ftm; totals.assists += line.assists;
      totals.oreb += line.oreb; totals.dreb += line.dreb; totals.steals += line.steals; totals.blocks += line.blocks;
      totals.turnovers += line.turnovers; totals.fouls += line.fouls;
    }
  }
}
function summarize(totals, minuteShares) {
  const perTeamGame = (value) => Number((value / totals.teamGames).toFixed(2));
  const share = (a, b) => Number((a / b).toFixed(4));
  const mean = totals.points / totals.teamGames;
  minuteShares.sort((a, b) => b - a);
  const at = (fraction) => Number((minuteShares[Math.min(minuteShares.length - 1, Math.floor(minuteShares.length * fraction))] * GAME_MINUTES).toFixed(1));
  return {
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
    blocksPerTeamGame: perTeamGame(totals.blocks),
    turnoversPerTeamGame: perTeamGame(totals.turnovers),
    foulsPerTeamGame: perTeamGame(totals.fouls),
    minutesByRank: { topPlayer: at(0), p25: at(0.25), median: at(0.5), p75: at(0.75) },
  };
}
function collectMinuteShares(game, into) {
  for (const side of ["home", "away"]) {
    for (const line of Object.values(game.box[side])) {
      if (line.possessions > 0) {
        into.push(line.possessions / game.possessions);
      }
    }
  }
}

// --- sim mode
const hashes = { outcome: [], frames: [] };
const simTotals = createTotals();
const simMinutes = [];
let simMilliseconds = 0;
for (let index = 0; index < GAMES; index++) {
  const teams = createTeams(index);
  const seed = 1000 + index;
  seedRandom(seed);
  const started = performance.now();
  const game = simulateGame(teams, { seed });
  simMilliseconds += performance.now() - started;
  const h = hashGame(game);
  hashes.outcome.push(h.outcome);
  hashes.frames.push(h.frames);
  addGame(simTotals, game);
  collectMinuteShares(game, simMinutes);
}

// --- live mode (the same teams; a seeded answerer)
const liveHashes = [];
const liveTotals = createTotals();
const liveMinutes = [];
let promptsAnswered = 0;
for (let index = 0; index < LIVE_GAMES; index++) {
  const teams = createTeams(index);
  const seed = 5000 + index;
  seedRandom(seed);
  const { game, asked } = playLive(teams, seed);
  promptsAnswered += asked;
  liveHashes.push(hashGame(game).outcome);
  addGame(liveTotals, game);
  collectMinuteShares(game, liveMinutes);
}

const profile = {
  meta: { date: new Date().toISOString().slice(0, 10), games: GAMES, liveGames: LIVE_GAMES, engine: fingerprintEngine(), node: process.version },
  sim: {
    outcomeHash: hash(hashes.outcome.join(",")),
    frameHash: hash(hashes.frames.join(",")),
    gamesPerSecond: Number((GAMES / (simMilliseconds / 1000)).toFixed(2)),
    stats: summarize(simTotals, simMinutes),
  },
  live: { outcomeHash: hash(liveHashes.join(",")), promptsAnswered, stats: summarize(liveTotals, liveMinutes) },
  perGame: { outcome: hashes.outcome, frames: hashes.frames, live: liveHashes },
};

console.log("engine", profile.meta.engine.sha1, "(" + profile.meta.engine.files + " files)");
console.log("sim  outcome", profile.sim.outcomeHash, "frames", profile.sim.frameHash, "|", profile.sim.gamesPerSecond, "games/s");
console.log("live outcome", profile.live.outcomeHash, "| prompts answered", promptsAnswered);
console.log("sim stats", JSON.stringify(profile.sim.stats));
console.log("live stats", JSON.stringify(profile.live.stats));

if (OUT !== undefined) {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(profile, null, 1));
  console.log("written", OUT);
}
if (COMPARE !== undefined) {
  const before = JSON.parse(fs.readFileSync(COMPARE, "utf8"));
  const lines = [];
  const same = (a, b) => (a === b ? "same" : "DIFFERENT");
  lines.push("outcome hash (sim): " + same(before.sim.outcomeHash, profile.sim.outcomeHash));
  lines.push("frame hash (sim):   " + same(before.sim.frameHash, profile.sim.frameHash));
  lines.push("outcome hash (live): " + same(before.live.outcomeHash, profile.live.outcomeHash));
  const differing = before.perGame.outcome.map((h, i) => (h === profile.perGame.outcome[i] ? -1 : i)).filter((i) => i >= 0);
  lines.push("games with a different outcome: " + differing.length + (differing.length > 0 ? " (first: " + differing.slice(0, 8).join(", ") + ")" : ""));
  for (const key of Object.keys(profile.sim.stats)) {
    const a = before.sim.stats[key];
    const b = profile.sim.stats[key];
    if (typeof a === "number" && a !== b) {
      lines.push("  " + key + ": " + a + " -> " + b);
    }
  }
  console.log("compared with", COMPARE + "\n" + lines.join("\n"));
}
