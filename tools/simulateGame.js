// Plays one game between two generated teams and prints the box score. Run it with: node tools/simulateGame.js --seed 3 [--log]
import { generateLeague } from "../js/generation/teamGenerator.js";
import { simulateGame } from "../js/match/game.js";
import { describeGame } from "../js/match/log.js";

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

const result = simulateGame(
  { home: { name: "Team 1", roster: getRoster(1) }, away: { name: "Team 2", roster: getRoster(2) } },
  { seed: SEED },
);

if (SHOW_LOG) {
  for (const line of describeGame(result)) {
    console.log(line.period + "  " + String(line.score.home).padStart(3) + "-" + String(line.score.away).padEnd(3) + " " + line.text);
  }
  console.log("");
}

console.log(result.sides.home.name + " " + result.score.home + " - " + result.score.away + " " + result.sides.away.name + "   (" + result.periods.map(function (p) {
  return p.label + " " + p.home + "-" + p.away;
}).join(", ") + ")");
for (const key of ["home", "away"]) {
  const side = result.sides[key];
  console.log("\n" + side.name + " (" + side.setId + ")");
  console.log("player".padEnd(22) + "pos  MIN  PTS  FG     3P    FT    AST  REB  STL  BLK  TOV  ENERGY");
  for (const player of side.roster) {
    const line = result.box[key][player.id];
    const minutes = (48 * line.possessions / result.possessions).toFixed(0);
    console.log(
      (player.firstName + " " + player.lastName).padEnd(22) + player.positions[0].padEnd(5) + minutes.padStart(3) + "  " + String(line.points).padStart(3) + "  " +
      (line.fgm + "/" + line.fga).padEnd(7) + (line.tpm + "/" + line.tpa).padEnd(6) + (line.ftm + "/" + line.fta).padEnd(6) +
      String(line.assists).padStart(3) + "  " + String(line.oreb + line.dreb).padStart(3) + "  " + String(line.steals).padStart(3) + "  " + String(line.blocks).padStart(3) + "  " + String(line.turnovers).padStart(3) + "  " + side.energy[player.id].toFixed(0).padStart(5),
    );
  }
}
