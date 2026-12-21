// The simulation harness. Run it from the project folder with: node tools/simulate.js
// Options: --leagues 20 --pairs 40 --possessions 300 --seed 1
// It plays many games between style teams of equal talent and prints the numbers next to the targets in docs/planned/match.md.
import { createPlayerPool, createStylePlayers, styles, TARGET_OVERALL } from "./styleTeams.js";
import { createMatchTeam } from "../js/match/matchTeam.js";
import { simulatePossession } from "../js/match/possession.js";
import { getSeededRandom } from "../js/match/seededRandom.js";

function getOption(name, fallback) {
  const index = process.argv.indexOf("--" + name);
  return index === -1 ? fallback : Number(process.argv[index + 1]);
}

const LEAGUES = getOption("leagues", 20);
const PAIRS = getOption("pairs", 40);
const POSSESSIONS = getOption("possessions", 300);
const SEED = getOption("seed", 1);

function createTotals() {
  return {
    possessions: 0, points: 0, fga: 0, fgm: 0, tpa: 0, tpm: 0, fta: 0, ftm: 0, turnovers: 0, assists: 0, orb: 0, misses: 0, passes: 0,
    kinds: { three: { att: 0, made: 0 }, mid: { att: 0, made: 0 }, rim: { att: 0, made: 0 }, post: { att: 0, made: 0 } },
    sets: {},
  };
}

function addResult(totals, result) {
  totals.possessions++;
  totals.points += result.points;
  totals.fta += result.fta;
  totals.ftm += result.ftm;
  totals.turnovers += result.turnover ? 1 : 0;
  totals.assists += result.assists;
  totals.orb += result.offensiveRebounds;
  totals.passes += result.passes;
  for (const shot of result.shots) {
    totals.fga++;
    totals.fgm += shot.made ? 1 : 0;
    totals.kinds[shot.kind].att++;
    totals.kinds[shot.kind].made += shot.made ? 1 : 0;
    if (shot.kind === "three") {
      totals.tpa++;
      totals.tpm += shot.made ? 1 : 0;
    }
  }
}

// Plays one game: the two teams take turns. Adds what each offense did to the totals.
function playGame(teamA, teamB, totalsA, totalsB, seedText) {
  let counter = 0;
  const rng = function () {
    return getSeededRandom(seedText, counter++);
  };
  for (let i = 0; i < POSSESSIONS; i++) {
    addResult(totalsA, simulatePossession(teamA, teamB, rng));
    addResult(totalsB, simulatePossession(teamB, teamA, rng));
  }
}

function pct(part, whole) {
  return whole === 0 ? "-" : (100 * part / whole).toFixed(1) + "%";
}

function summarize(totals) {
  const p = totals.possessions;
  const kinds = totals.kinds;
  const twoAtt = totals.fga - totals.tpa;
  const twoMade = totals.fgm - totals.tpm;
  return {
    ppp: totals.points / p,
    per100: 100 * totals.points / p,
    fg: pct(totals.fgm, totals.fga),
    tp: pct(totals.tpm, totals.tpa),
    twoP: pct(twoMade, twoAtt),
    threeShare: pct(totals.tpa, totals.fga),
    mix: ["three", "mid", "rim", "post"].map(function (kind) {
      return kind + " " + pct(kinds[kind].att, totals.fga) + " (" + pct(kinds[kind].made, kinds[kind].att) + ")";
    }).join(" | "),
    fta100: (100 * totals.fta / p).toFixed(1),
    ftRate: (totals.fta / totals.fga).toFixed(2),
    tov100: (100 * totals.turnovers / p).toFixed(1),
    astFg: pct(totals.assists, totals.fgm),
    orbPerMiss: pct(totals.orb, totals.fga - totals.fgm + totals.orb - totals.orb),
    fga100: (100 * totals.fga / p).toFixed(1),
    passes: (totals.passes / p).toFixed(2),
  };
}

const startTime = Date.now();
const pool = createPlayerPool(LEAGUES);
const styleNames = Object.keys(styles);
const teamRng = (function () {
  let n = 0;
  return function () {
    return getSeededRandom("teams", SEED, n++);
  };
})();

// Teams per style.
const teamsByStyle = {};
for (const name of styleNames) {
  teamsByStyle[name] = [];
  for (let i = 0; i < PAIRS; i++) {
    teamsByStyle[name].push(createMatchTeam(createStylePlayers(pool, name, teamRng)));
  }
}

// Every style against every style.
const matrix = {};
const ownTotals = {};
const setCounts = {};
for (const a of styleNames) {
  ownTotals[a] = createTotals();
  setCounts[a] = {};
  for (const team of teamsByStyle[a]) {
    setCounts[a][team.setId] = (setCounts[a][team.setId] || 0) + 1;
  }
}
for (const a of styleNames) {
  matrix[a] = {};
  for (const b of styleNames) {
    const totalsA = createTotals();
    const totalsB = createTotals();
    for (let i = 0; i < PAIRS; i++) {
      playGame(teamsByStyle[a][i], teamsByStyle[b][(i + 1) % PAIRS], totalsA, totalsB, "game-" + SEED + "-" + a + "-" + b + "-" + i);
    }
    matrix[a][b] = totalsA.points / totalsA.possessions * 100 - totalsB.points / totalsB.possessions * 100;
    // Add A's offense to the own totals, but only once (against balanced) so each style is counted evenly.
    if (b === "balanced") {
      for (const key of Object.keys(totalsA)) {
        if (typeof totalsA[key] === "number") {
          ownTotals[a][key] += totalsA[key];
        }
      }
      for (const kind of Object.keys(totalsA.kinds)) {
        ownTotals[a].kinds[kind].att += totalsA.kinds[kind].att;
        ownTotals[a].kinds[kind].made += totalsA.kinds[kind].made;
      }
    }
  }
}

console.log("Pool: " + pool.length + " players, target overall " + TARGET_OVERALL + ". " + PAIRS + " teams per style, " + POSSESSIONS + " possessions per team per game.");
console.log("\nEach style on offense against balanced teams:");
for (const name of styleNames) {
  const s = summarize(ownTotals[name]);
  console.log("\n" + name.padEnd(11) + "pts/100 " + s.per100.toFixed(1) + " | FG " + s.fg + " | 3P " + s.tp + " | 2P " + s.twoP + " | 3PA share " + s.threeShare + " | FGA/100 " + s.fga100);
  console.log("            " + s.mix);
  console.log("            FTA/100 " + s.fta100 + " | FT per FGA " + s.ftRate + " | TOV/100 " + s.tov100 + " | AST per FGM " + s.astFg + " | passes/poss " + s.passes);
  console.log("            sets: " + JSON.stringify(setCounts[name]));
}

console.log("\nNet rating (points per 100 possessions, row against column):");
console.log("".padEnd(12) + styleNames.map(function (n) { return n.padStart(11); }).join(""));
for (const a of styleNames) {
  console.log(a.padEnd(12) + styleNames.map(function (b) { return matrix[a][b].toFixed(1).padStart(11); }).join(""));
}
console.log("\nTime: " + ((Date.now() - startTime) / 1000).toFixed(1) + " s");
