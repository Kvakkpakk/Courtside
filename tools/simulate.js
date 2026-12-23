// The simulation harness. Run it from the project folder with: node tools/simulate.js
// Options: --focus singles|pairs|all|"threePoint,threePoint+offTheDribble" --leagues 20 --pairs 40 --possessions 300 --seed 1 --start random|best|value --sets all|real --scheme standard|tight|packed|drop|hedge|switch|trap (the defensive scheme of every team)
// It plays many games between teams of equal talent where one team is improved in one stat or in two stats together (Ola: no styles,
// just improved stats), against baseline teams of random players, and prints what the improvement is worth.
import { createPlayerPool, createFocusPlayers, parseFocus, getFocusName, OFFENSE_STATS, TARGET_OVERALL } from "./statTeams.js";
import { createMatchTeam } from "../js/match/matchTeam.js";
import { getAllShapes, mirrorShape } from "../js/match/shapes.js";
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
// --start random (default): any of the five players has the first touch. --start best: the best ball handler starts.
const SCHEME = process.argv.includes("--scheme") ? process.argv[process.argv.indexOf("--scheme") + 1] : "standard";
const START = process.argv.includes("--start") ? process.argv[process.argv.indexOf("--start") + 1] : "random";

// League generation uses Math.random. Seeding it makes the same --seed give the same players and teams on every run,
// so two runs of different code can be compared.
(function seedMathRandom() {
  let state = (SEED * 2654435761) >>> 0;
  Math.random = function () {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
})();

function createTotals() {
  return {
    possessions: 0, points: 0, fga: 0, fgm: 0, tpa: 0, tpm: 0, fta: 0, ftm: 0, turnovers: 0, assists: 0, orb: 0, misses: 0, passes: 0, postMoves: 0, postMovesStopped: 0, blocks: 0, helps: 0, rotations: 0,
    kinds: { three: { att: 0, made: 0, blocked: 0 }, mid: { att: 0, made: 0, blocked: 0 }, rim: { att: 0, made: 0, blocked: 0 }, post: { att: 0, made: 0, blocked: 0 } },
    sets: {},
    assistFrom: {},
  };
}

function addResult(totals, result) {
  totals.possessions++;
  totals.points += result.points;
  totals.fta += result.fta;
  totals.ftm += result.ftm;
  totals.turnovers += result.turnover ? 1 : 0;
  totals.assists += result.assists;
  for (const zone of Object.keys(result.assistFrom)) {
    totals.assistFrom[zone] = (totals.assistFrom[zone] || 0) + result.assistFrom[zone];
  }
  totals.orb += result.offensiveRebounds;
  totals.passes += result.passes;
  totals.blocks += result.blocks || 0;
  for (const event of result.events) {
    if (event.type === "drive" && (event.from === "blockLeft" || event.from === "blockRight")) {
      totals.postMoves++;
      totals.postMovesStopped += event.stopped ? 1 : 0;
    }
  }
  totals.helps += result.helps || 0;
  totals.rotations += result.rotations || 0;
  for (const shot of result.shots) {
    totals.fga++;
    totals.fgm += shot.made ? 1 : 0;
    totals.kinds[shot.kind].att++;
    totals.kinds[shot.kind].made += shot.made ? 1 : 0;
    totals.kinds[shot.kind].blocked += shot.blocked ? 1 : 0;
    if (shot.kind === "three") {
      totals.tpa++;
      totals.tpm += shot.made ? 1 : 0;
    }
  }
}

// --sets all (default): in every game each team plays a random one of the 132 shapes with its five players in random slots
// (the shape's zones in random order), not the best fitting of the 5 real sets. --sets real: the best fitting real set.
const SETS = process.argv.includes("--sets") && process.argv[process.argv.indexOf("--sets") + 1] === "real" ? "real" : "all";
const allShapes = getAllShapes();

function withRandomShape(team, rng) {
  const shape = allShapes[Math.floor(rng() * allShapes.length)];
  const zoneList = rng() < 0.5 ? shape.zones : mirrorShape(shape.zones);
  const order = team.players.map(function (player) { return player.id; });
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const zoneOf = {};
  order.forEach(function (id, index) { zoneOf[id] = zoneList[index]; });
  return { ...team, setId: shape.family, assignment: order, zoneOf };
}

// Plays one game: the two teams take turns. Adds what each offense did to the totals.
function playGame(realTeamA, realTeamB, totalsA, totalsB, seedText) {
  let counter = 0;
  const rng = function () {
    return getSeededRandom(seedText, counter++);
  };
  const teamA = { ...(SETS === "all" ? withRandomShape(realTeamA, rng) : realTeamA), schemeId: SCHEME };
  const teamB = { ...(SETS === "all" ? withRandomShape(realTeamB, rng) : realTeamB), schemeId: SCHEME };
  totalsA.sets[teamA.setId] = (totalsA.sets[teamA.setId] || 0) + 1;
  for (let i = 0; i < POSSESSIONS; i++) {
    addResult(totalsA, simulatePossession(teamA, teamB, rng, { starter: START }));
    addResult(totalsB, simulatePossession(teamB, teamA, rng, { starter: START }));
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
      return kind + " " + pct(kinds[kind].att, totals.fga) + " (" + pct(kinds[kind].made, kinds[kind].att) + ", blocked " + pct(kinds[kind].blocked, kinds[kind].att) + ")";
    }).join(" | "),
    fta100: (100 * totals.fta / p).toFixed(1),
    ftRate: (totals.fta / totals.fga).toFixed(2),
    tov100: (100 * totals.turnovers / p).toFixed(1),
    astFg: pct(totals.assists, totals.fgm),
    orbPerMiss: pct(totals.orb, totals.fga - totals.fgm + totals.orb - totals.orb),
    fga100: (100 * totals.fga / p).toFixed(1),
    passes: (totals.passes / p).toFixed(2),
    postMoves100: (100 * totals.postMoves / p).toFixed(1),
    postMoveStopped: pct(totals.postMovesStopped, totals.postMoves),
    blk100: (100 * totals.blocks / p).toFixed(1),
    blkShare: pct(totals.blocks, totals.fga),
    helps100: (100 * totals.helps / p).toFixed(1),
    rot100: (100 * totals.rotations / p).toFixed(1),
    assistZones: Object.entries(totals.assistFrom).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 6).map(function (entry) { return entry[0] + " " + pct(entry[1], totals.assists); }).join(", "),
  };
}

// What to improve: a list of one or two stats each. "singles" is every offensive stat alone, "pairs" every pair of them, "all" both.
const DEFAULT_FOCUS = "threePoint,threePoint+offTheDribble,midRange,midRange+offTheDribble,offTheDribble,layup,dunk,hook,fadeaway,postControl,strength,speed,ballHandling,passing";
const FOCUS_ARG = process.argv.includes("--focus") ? process.argv[process.argv.indexOf("--focus") + 1] : DEFAULT_FOCUS;

function getFocusList(text) {
  const singles = OFFENSE_STATS.map(function (name) {
    return [name];
  });
  const pairs = [];
  OFFENSE_STATS.forEach(function (first, i) {
    OFFENSE_STATS.slice(i + 1).forEach(function (second) {
      pairs.push([first, second]);
    });
  });
  if (text === "singles") {
    return singles;
  }
  if (text === "pairs") {
    return pairs;
  }
  if (text === "all") {
    return [...singles, ...pairs];
  }
  return text.split(",").map(parseFocus);
}

const startTime = Date.now();
const pool = createPlayerPool(LEAGUES);
const focusList = getFocusList(FOCUS_ARG);
const teamRng = (function () {
  let n = 0;
  return function () {
    return getSeededRandom("teams", SEED, n++);
  };
})();

function createTeams(focus) {
  const teams = [];
  for (let i = 0; i < PAIRS; i++) {
    teams.push(createMatchTeam(createFocusPlayers(pool, focus, teamRng)));
  }
  return teams;
}

// Plays the focus teams against the baseline teams and returns the numbers of the focus offense and of the baseline offense.
function playAgainstBaseline(name, teams, baseline) {
  const own = createTotals();
  const other = createTotals();
  for (let i = 0; i < PAIRS; i++) {
    playGame(teams[i], baseline[(i + 1) % PAIRS], own, other, "game-" + SEED + "-" + name + "-" + i);
  }
  return { own, other };
}

const baselineTeams = createTeams(null);
const reference = playAgainstBaseline("baseline", baselineTeams, createTeams(null));
const referencePoints = reference.own.points / reference.own.possessions * 100;

const rows = [];
for (const focus of focusList) {
  const name = getFocusName(focus);
  const played = playAgainstBaseline(name, createTeams(focus), baselineTeams);
  const offense = summarize(played.own);
  const allowed = played.other.points / played.other.possessions * 100;
  const shares = ["three", "mid", "rim", "post"].map(function (kind) {
    return Math.round(100 * played.own.kinds[kind].att / played.own.fga);
  });
  rows.push({ name, offense: offense.per100, allowed, net: offense.per100 - allowed, fg: offense.fg, tp: offense.tp, shares, tov: offense.tov100, ast: offense.astFg });
}
rows.sort(function (a, b) {
  return b.net - a.net;
});

const referenceSummary = summarize(reference.own);
console.log("Pool: " + pool.length + " players, target overall " + TARGET_OVERALL + ". " + PAIRS + " teams per focus, " + POSSESSIONS + " possessions per team per game, scheme " + SCHEME + ".");
console.log("Baseline (random players) against baseline: " + referencePoints.toFixed(1) + " points per 100 | FG " + referenceSummary.fg + " | 3P " + referenceSummary.tp + ".");
console.log("\nA team improved in these stats against baseline teams. net = points per 100 scored minus allowed, offense = points scored, allowed = points the baseline scores against it.");
console.log("shots = three/mid/rim/post share of its shots.\n");
console.log("focus".padEnd(30) + "net".padStart(7) + "offense".padStart(9) + "allowed".padStart(9) + "   FG      3P      shots (3/mid/rim/post)   TOV   AST/FGM");
for (const row of rows) {
  console.log(
    row.name.padEnd(30) + row.net.toFixed(1).padStart(7) + row.offense.toFixed(1).padStart(9) + row.allowed.toFixed(1).padStart(9) +
    "   " + row.fg.padEnd(8) + row.tp.padEnd(8) + row.shares.join("/").padEnd(25) + row.tov.padEnd(6) + row.ast,
  );
}
console.log("\nTime: " + ((Date.now() - startTime) / 1000).toFixed(1) + " s");
