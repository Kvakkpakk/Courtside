// Plays one game of the match3 engine between two generated teams and prints the box score. Run it with: node tools/simulateGame.js --seed 3 [--log]
import { generateLeague } from "../js/generation/teamGenerator.js";
import { runGame } from "../js/match3/flow/runGame.js";
import { buildMatchSetup } from "../js/season/matchSummary.js";
import { describeLog } from "../js/log3/describeLog.js";
import { getShortName } from "../js/shared/names.js";
import { UNITS_PER_MINUTE } from "../data/match3/readersConfig.js";

function getOption(name, fallback) {
  const index = process.argv.indexOf("--" + name);
  return index === -1 ? fallback : Number(process.argv[index + 1]);
}
const SEED = getOption("seed", 1);
const SHOW_LOG = process.argv.includes("--log");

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

const league = generateLeague(2);
function getRoster(teamId) {
  return league.players.filter(function (player) {
    return player.teamId === teamId;
  });
}

const rosters = { home: getRoster(1), away: getRoster(2) };
const names = { home: "Team 1", away: "Team 2" };
const result = runGame(buildMatchSetup(rosters, { seed: SEED }));

if (SHOW_LOG) {
  const sides = { home: { name: names.home, players: rosters.home }, away: { name: names.away, players: rosters.away } };
  for (const line of describeLog(result, sides)) {
    console.log(line.period + "  " + String(line.score.home).padStart(3) + "-" + String(line.score.away).padEnd(3) + " " + line.text);
  }
  console.log("");
}

let previous = { home: 0, away: 0 };
const periods = result.periods.map(function (period) {
  const row = period.name + " " + (period.score.home - previous.home) + "-" + (period.score.away - previous.away);
  previous = period.score;
  return row;
});
console.log(names.home + " " + result.score.home + " - " + result.score.away + " " + names.away + "   (" + periods.join(", ") + ")");
for (const key of ["home", "away"]) {
  console.log("\n" + names[key]);
  console.log("player".padEnd(22) + "pos  MIN  PTS  FG     3P    FT    AST  REB  STL  BLK  TOV");
  for (const player of rosters[key]) {
    const line = result.box.players[player.id];
    if (line === undefined) { continue; }
    console.log(
      getShortName(player).padEnd(22) + player.positions[0].padEnd(5) + (line.units / UNITS_PER_MINUTE).toFixed(0).padStart(3) + "  " + String(line.points).padStart(3) + "  " +
      (line.fgm + "/" + line.fga).padEnd(7) + (line.tpm + "/" + line.tpa).padEnd(6) + (line.ftm + "/" + line.fta).padEnd(6) +
      String(line.assists).padStart(3) + "  " + String(line.oreb + line.dreb).padStart(3) + "  " + String(line.steals).padStart(3) + "  " + String(line.blocks).padStart(3) + "  " + String(line.turnovers).padStart(3),
    );
  }
}
