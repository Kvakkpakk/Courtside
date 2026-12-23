// How often is the usual matchup (position on position) the best way to guard? For random pairs of teams of equal talent it finds the
// assignment of the five defenders to the five offensive players that allows the fewest points (the sum of each player's best shot
// against his man, in a half-court set) and compares it with the usual matchup. Run: node tools/matchups.js [--pairs 300] [--seed 1]
import { createPlayerPool, createFocusPlayers } from "./statTeams.js";
import { createMatchTeam } from "../js/match/matchTeam.js";
import { getHalfCourtMatchupTable } from "../js/match/possession.js";
import { MATCHUP_SWITCH_THRESHOLD } from "../data/match/matchupConfig.js";

function getOption(name, fallback) {
  const index = process.argv.indexOf("--" + name);
  return index === -1 ? fallback : Number(process.argv[index + 1]);
}
const PAIRS = getOption("pairs", 300);
let state = getOption("seed", 1) * 2654435761 % 2147483647 || 1;
function rng() {
  state = (state * 16807) % 2147483647;
  return state / 2147483647;
}
Math.random = rng;

function* permutations(items) {
  if (items.length <= 1) {
    yield items;
    return;
  }
  for (let i = 0; i < items.length; i++) {
    for (const rest of permutations([...items.slice(0, i), ...items.slice(i + 1)])) {
      yield [items[i], ...rest];
    }
  }
}

const pool = createPlayerPool(20);
const positions = ["pg", "sg", "sf", "pf", "c"];
const matrix = {};
for (const a of positions) {
  matrix[a] = Object.fromEntries(positions.map(function (b) { return [b, 0]; }));
}
let usualBest = 0;
let changed = 0;
let gainSum = 0;
let gainWhenChanged = 0;
const swapCounts = {};

for (let n = 0; n < PAIRS; n++) {
  const offense = createMatchTeam(createFocusPlayers(pool, null, rng));
  const defense = createMatchTeam(createFocusPlayers(pool, null, rng));
  const { runners, defenders, table } = getHalfCourtMatchupTable(offense, defense);
  const usual = [0, 1, 2, 3, 4].reduce(function (sum, i) { return sum + table[i][i]; }, 0);
  let best = usual;
  let bestAssignment = [0, 1, 2, 3, 4];
  for (const assignment of permutations([0, 1, 2, 3, 4])) {
    const total = assignment.reduce(function (sum, j, i) { return sum + table[i][j]; }, 0);
    if (total < best) {
      best = total;
      bestAssignment = assignment;
    }
  }
  const gain = usual - best;
  gainSum += gain;
  if (gain <= MATCHUP_SWITCH_THRESHOLD) {
    usualBest++;
    bestAssignment = [0, 1, 2, 3, 4];
  } else {
    changed++;
    gainWhenChanged += gain;
  }
  bestAssignment.forEach(function (j, i) {
    matrix[runners[i].positions[0]][defenders[j].positions[0]]++;
    if (j !== i) {
      const key = runners[i].positions[0] + " guarded by " + defenders[j].positions[0];
      swapCounts[key] = (swapCounts[key] || 0) + 1;
    }
  });
}

const sameShare = positions.reduce(function (sum, p) { return sum + matrix[p][p]; }, 0) / (PAIRS * 5);
console.log(PAIRS + " pairs of teams of equal talent (random players), half court, nobody open.");
console.log("Usual matchup (position on position) is within " + MATCHUP_SWITCH_THRESHOLD + " points of the best: " + (100 * usualBest / PAIRS).toFixed(0) + "% of the pairs.");
console.log("Another assignment is better by more than that in " + (100 * changed / PAIRS).toFixed(0) + "% of the pairs, by " + (changed === 0 ? 0 : gainWhenChanged / changed).toFixed(2) + " points on average (all pairs: " + (gainSum / PAIRS).toFixed(3) + ").");
console.log("In the best assignment (kept where the gain is small), " + (100 * sameShare).toFixed(0) + "% of the players guard a man of his own position.\n");
console.log("Who guards whom in the best assignment (rows: the offensive player's position, columns: the position of his defender, share of the row):");
console.log("      " + positions.map(function (p) { return p.padStart(6); }).join(""));
for (const a of positions) {
  const total = positions.reduce(function (sum, b) { return sum + matrix[a][b]; }, 0);
  console.log(a.padEnd(6) + positions.map(function (b) { return (100 * matrix[a][b] / total).toFixed(0).padStart(5) + "%"; }).join(""));
}
console.log("\nThe most common changes:");
Object.entries(swapCounts).sort(function (x, y) { return y[1] - x[1]; }).slice(0, 6).forEach(function ([key, count]) {
  console.log("  " + key + ": " + count);
});
