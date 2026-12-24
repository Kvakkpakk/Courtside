// Fits the rating system per position from simulated games. Run: node tools/ratingFit.js <samples.json ...> [--write]
// The samples come from tools/ratingSamples.js: two teams of random players, the starters' stats, and the margin of the game.
// Model: margin = sum over the five starting slots (pg, sg, sf, pf, c) and the stats of weight[slot][stat] x (home rating - away rating), fitted with ridge regression.
// The result is a weight for each stat in each position (negative weights are set to 0, each position's weights sum to 1), with an offset and a factor that put the value on the same scale as the average of a player's best stats.
import { readFileSync, writeFileSync } from "node:fs";
import { basketballAttributes, positions } from "../data/player/playerConfig.js";
import { STAT_GROUPS } from "../data/player/statGroups.js";
import { getPlayerStrength } from "../js/generation/teamProfile.js";

const files = process.argv.slice(2).filter(function (arg) { return !arg.startsWith("--"); });
const write = process.argv.includes("--write");
const statNames = basketballAttributes.map(function (attribute) { return attribute.name; });
const samples = [];
for (const file of files) {
  samples.push(...JSON.parse(readFileSync(file, "utf8")));
}
const featureCount = positions.length * statNames.length;

function features(sample) {
  const row = [];
  for (let slot = 0; slot < positions.length; slot++) {
    for (let stat = 0; stat < statNames.length; stat++) {
      row.push((sample.home[slot][stat] - sample.away[slot][stat]) / 10);
    }
  }
  return row;
}

// Ridge regression by the normal equations (X'X + lambda I) w = X'y, solved by Gaussian elimination.
function ridge(rows, targets, lambda) {
  const n = rows[0].length;
  const matrix = [];
  for (let i = 0; i < n; i++) {
    matrix.push(new Array(n + 1).fill(0));
  }
  rows.forEach(function (row, index) {
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        matrix[i][j] += row[i] * row[j];
      }
      matrix[i][n] += row[i] * targets[index];
    }
  });
  for (let i = 0; i < n; i++) {
    matrix[i][i] += lambda;
  }
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let row = col + 1; row < n; row++) {
      if (Math.abs(matrix[row][col]) > Math.abs(matrix[pivot][col])) {
        pivot = row;
      }
    }
    [matrix[col], matrix[pivot]] = [matrix[pivot], matrix[col]];
    for (let row = col + 1; row < n; row++) {
      const factor = matrix[row][col] / matrix[col][col];
      for (let k = col; k <= n; k++) {
        matrix[row][k] -= factor * matrix[col][k];
      }
    }
  }
  const weights = new Array(n).fill(0);
  for (let row = n - 1; row >= 0; row--) {
    let sum = matrix[row][n];
    for (let k = row + 1; k < n; k++) {
      sum -= matrix[row][k] * weights[k];
    }
    weights[row] = sum / matrix[row][row];
  }
  return weights;
}

// Every game is used twice, as the home team and mirrored (away minus home, negative margin), so the model has no home edge.
const rows = [];
const targets = [];
for (const sample of samples) {
  const row = features(sample);
  rows.push(row, row.map(function (value) { return -value; }));
  targets.push(sample.margin, -sample.margin);
}
function r2(weights, rowSet, targetSet) {
  const mean = targetSet.reduce(function (sum, value) { return sum + value; }, 0) / targetSet.length;
  let residual = 0;
  let total = 0;
  rowSet.forEach(function (row, index) {
    const predicted = row.reduce(function (sum, value, k) { return sum + value * weights[k]; }, 0);
    residual += (targetSet[index] - predicted) ** 2;
    total += (targetSet[index] - mean) ** 2;
  });
  return 1 - residual / total;
}
// Two stages, because 140 stats from 2000 noisy games cannot be fitted one by one: first each position's six stat groups (30 numbers), then the stats
// inside a group as a shrunk deviation from the group's weight (a large lambda keeps a stat at its group's weight unless the games clearly say otherwise).
const groupOf = {};
STAT_GROUPS.forEach(function (group, index) { group.stats.forEach(function (name) { groupOf[name] = index; }); });
const groupSize = STAT_GROUPS.map(function (group) { return group.stats.length; });
function groupRow(row) {
  const out = new Array(positions.length * STAT_GROUPS.length).fill(0);
  for (let slot = 0; slot < positions.length; slot++) {
    statNames.forEach(function (name, stat) {
      out[slot * STAT_GROUPS.length + groupOf[name]] += row[slot * statNames.length + stat] / groupSize[groupOf[name]];
    });
  }
  return out;
}
function expand(groupWeights) {
  const out = new Array(featureCount).fill(0);
  for (let slot = 0; slot < positions.length; slot++) {
    statNames.forEach(function (name, stat) {
      const g = groupOf[name];
      out[slot * statNames.length + stat] = groupWeights[slot * STAT_GROUPS.length + g] / groupSize[g];
    });
  }
  return out;
}
function fit(rowSet, targetSet, lambdaGroup, lambdaStat) {
  const base = expand(ridge(rowSet.map(groupRow), targetSet, lambdaGroup));
  const residual = rowSet.map(function (row, index) { return targetSet[index] - row.reduce(function (sum, value, k) { return sum + value * base[k]; }, 0); });
  const delta = ridge(rowSet, residual, lambdaStat);
  return base.map(function (value, k) { return value + delta[k]; });
}
const split = Math.floor(samples.length * 0.8) * 2;
let best = { lambdaGroup: 0, lambdaStat: 0, score: -Infinity };
for (const lambdaGroup of [30, 300]) {
  for (const lambdaStat of [300, 1000, 3000, 10000, 100000]) {
    const weights = fit(rows.slice(0, split), targets.slice(0, split), lambdaGroup, lambdaStat);
    const score = r2(weights, rows.slice(split), targets.slice(split));
    console.log("group lambda", lambdaGroup, "stat lambda", lambdaStat, "held-out R2", score.toFixed(3));
    if (score > best.score) {
      best = { lambdaGroup: lambdaGroup, lambdaStat: lambdaStat, score: score };
    }
  }
}
const coefficients = fit(rows, targets, best.lambdaGroup, best.lambdaStat);
console.log("games", samples.length, "best", JSON.stringify(best), "all-data R2", r2(coefficients, rows, targets).toFixed(3));

// The games are noisy (held-out R2 about 0.09), so the fitted weights are blended with equal weights for every stat: SHRINK is the share that stays equal.
const SHRINK = 0.4;
const weights = {};
positions.forEach(function (position, slot) {
  const raw = statNames.map(function (_, stat) { return Math.max(0, coefficients[slot * statNames.length + stat]); });
  const total = raw.reduce(function (sum, value) { return sum + value; }, 0);
  weights[position] = {};
  statNames.forEach(function (name, stat) {
    weights[position][name] = Math.round(((1 - SHRINK) * (raw[stat] / total) + SHRINK / statNames.length) * 10000) / 10000;
  });
  const top = statNames.map(function (name) { return [name, weights[position][name]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 8);
  console.log(position.padEnd(3), top.map(function (entry) { return entry[0] + " " + (entry[1] * 100).toFixed(1); }).join(", "));
});

// Put the value on the scale of the strength: the same mean and spread over the starters in the samples.
const values = [];
const strengths = [];
for (const sample of samples) {
  for (const side of [sample.home, sample.away]) {
    side.forEach(function (stats, slot) {
      const position = positions[slot];
      values.push(statNames.reduce(function (sum, name, stat) { return sum + weights[position][name] * stats[stat]; }, 0));
      const player = {};
      statNames.forEach(function (name, stat) { player[name] = stats[stat]; });
      strengths.push(getPlayerStrength(player));
    });
  }
}
function meanOf(list) { return list.reduce(function (sum, value) { return sum + value; }, 0) / list.length; }
function sdOf(list) { const mean = meanOf(list); return Math.sqrt(meanOf(list.map(function (value) { return (value - mean) ** 2; }))); }
const factor = sdOf(strengths) / sdOf(values);
const offset = meanOf(strengths) - factor * meanOf(values);
console.log("scale factor", factor.toFixed(3), "offset", offset.toFixed(2));

if (write) {
  const text = "// The rating system per position: how much each stat counts for a player in that position, made by tools/ratingFit.js from " + samples.length + " simulated games (docs/planned/players.md).\n" +
    "// value = RATING_SCALE.offset + RATING_SCALE.factor x (sum of weight x stat); the scale puts it on the same range as the average of a player's best stats.\n" +
    "export const RATING_WEIGHTS = " + JSON.stringify(weights, null, 2) + ";\n" +
    "export const RATING_SCALE = { offset: " + offset.toFixed(3) + ", factor: " + factor.toFixed(4) + " };\n";
  writeFileSync(new URL("../data/player/ratingWeights.js", import.meta.url), text);
  console.log("written");
}
