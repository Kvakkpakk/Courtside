// The slot sweep. Run it from the project folder with: node tools/slotSweep.js
// Options: --samples 4000 --possessions 150 --seed 1 --set horns
// For each set it plays random players in the slots against an average opponent and fits, for every slot, how much each stat
// and each card is worth in points per 100 possessions. Nothing about positions or zones is put in beforehand: the engine's
// rules decide what works. The results are printed and saved to tools/slotSweepResults.json.
import { writeFileSync } from "node:fs";
import { sets, setIds } from "../data/match/sets.js";
import { basketballAttributeNames, MIN_RATING, MAX_RATING, positions } from "../data/player/playerConfig.js";
import { playtypeIds } from "../data/player/playtypes.js";
import { HEIGHT_RATING_LOW_CM, HEIGHT_RATING_HIGH_CM } from "../data/player/sizeConfig.js";
import { createLoadout } from "../js/generation/loadoutGenerator.js";
import { simulatePossession } from "../js/match/possession.js";
import { getSeededRandom } from "../js/match/seededRandom.js";
import { randomNormal, clamp } from "../js/shared/utils.js";

function getOption(name, fallback) {
  const index = process.argv.indexOf("--" + name);
  return index === -1 ? fallback : process.argv[index + 1];
}
const SAMPLES = Number(getOption("samples", 4000));
const POSSESSIONS = Number(getOption("possessions", 150));
const SEED = getOption("seed", "1");
const ONLY_SET = getOption("set", null);

// Stats of the synthetic players: each one drawn on its own from the same bell curve, so no stat comes with another.
const STAT_AVERAGE = 60;
const STAT_SPREAD = 13;
const FEATURE_STATS = [...basketballAttributeNames, "height"];
const FEATURES = [...FEATURE_STATS, ...playtypeIds];
const RIDGE = 1;

let nextId = 1;
function heightFromRating(rating) {
  const share = (rating - MIN_RATING) / (MAX_RATING - MIN_RATING);
  return HEIGHT_RATING_LOW_CM + share * (HEIGHT_RATING_HIGH_CM - HEIGHT_RATING_LOW_CM);
}

function createSyntheticPlayer(rng, average, spread, withLoadout) {
  const player = { id: nextId++, positions: [positions[Math.floor(rng() * positions.length)]] };
  const ratings = {};
  for (const statName of FEATURE_STATS) {
    ratings[statName] = spread === 0 ? average : clamp(Math.round(average + (rng() + rng() + rng() - 1.5) * 2 * spread), MIN_RATING, MAX_RATING);
  }
  for (const statName of basketballAttributeNames) {
    player[statName] = ratings[statName];
  }
  player.height = heightFromRating(ratings.height);
  player.heightRating = ratings.height;
  player.loadout = withLoadout ? createLoadout(player) : [];
  return player;
}

// A team in a set with the players in the slots in the order given (nobody is placed by position).
function buildTeam(players, setId) {
  const playersById = {};
  for (const player of players) {
    playersById[player.id] = player;
  }
  const zoneOf = {};
  players.forEach(function (player, index) {
    zoneOf[player.id] = sets[setId].slots[index].zone;
  });
  return { players, playersById, setId, fit: 0, assignment: players.map(function (p) { return p.id; }), zoneOf };
}

function getFeatureRow(players) {
  const row = [1];
  for (const player of players) {
    for (const statName of FEATURE_STATS) {
      const rating = statName === "height" ? player.heightRating : player[statName];
      row.push((rating - STAT_AVERAGE) / STAT_SPREAD);
    }
    for (const cardId of playtypeIds) {
      row.push(player.loadout.includes(cardId) ? 1 : 0);
    }
  }
  return row;
}

// Ridge regression: returns { weights, errors, r2 }. The first column is the intercept (not penalised).
function fit(rows, targets) {
  const n = rows[0].length;
  const matrix = Array.from({ length: n }, function () { return new Float64Array(n); });
  const xty = new Float64Array(n);
  for (let r = 0; r < rows.length; r++) {
    const x = rows[r];
    for (let i = 0; i < n; i++) {
      xty[i] += x[i] * targets[r];
      for (let j = i; j < n; j++) {
        matrix[i][j] += x[i] * x[j];
      }
    }
  }
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < i; j++) {
      matrix[i][j] = matrix[j][i];
    }
    if (i > 0) {
      matrix[i][i] += RIDGE;
    }
  }
  // Invert by Gauss-Jordan.
  const inverse = Array.from({ length: n }, function (_, i) {
    const row = new Float64Array(n);
    row[i] = 1;
    return row;
  });
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(matrix[r][col]) > Math.abs(matrix[pivot][col])) {
        pivot = r;
      }
    }
    [matrix[col], matrix[pivot]] = [matrix[pivot], matrix[col]];
    [inverse[col], inverse[pivot]] = [inverse[pivot], inverse[col]];
    const divisor = matrix[col][col];
    for (let j = 0; j < n; j++) {
      matrix[col][j] /= divisor;
      inverse[col][j] /= divisor;
    }
    for (let r = 0; r < n; r++) {
      if (r !== col) {
        const factor = matrix[r][col];
        if (factor !== 0) {
          for (let j = 0; j < n; j++) {
            matrix[r][j] -= factor * matrix[col][j];
            inverse[r][j] -= factor * inverse[col][j];
          }
        }
      }
    }
  }
  const weights = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      weights[i] += inverse[i][j] * xty[j];
    }
  }
  const mean = targets.reduce(function (a, b) { return a + b; }, 0) / targets.length;
  let residual = 0;
  let total = 0;
  for (let r = 0; r < rows.length; r++) {
    let predicted = 0;
    for (let i = 0; i < n; i++) {
      predicted += weights[i] * rows[r][i];
    }
    residual += (targets[r] - predicted) ** 2;
    total += (targets[r] - mean) ** 2;
  }
  const sigma2 = residual / (rows.length - n);
  const errors = Array.from(weights, function (_, i) { return Math.sqrt(sigma2 * inverse[i][i]); });
  return { weights, errors, r2: 1 - residual / total, noise: Math.sqrt(sigma2) };
}

function sweepSet(setId) {
  const rng = getSeededRandom.bind(null, SEED, setId);
  let counter = 0;
  const draw = function () { return getSeededRandom(SEED, setId, "draw", counter++); };

  // The opponent: five average players, the same in every game.
  const opponentPlayers = Array.from({ length: 5 }, function () { return createSyntheticPlayer(draw, STAT_AVERAGE, 0, false); });
  const opponent = buildTeam(opponentPlayers, "fiveOut");

  const rows = [];
  const targets = [];
  for (let sample = 0; sample < SAMPLES; sample++) {
    const players = Array.from({ length: 5 }, function () { return createSyntheticPlayer(draw, STAT_AVERAGE, STAT_SPREAD, true); });
    const offense = buildTeam(players, setId);
    let possessionCounter = 0;
    const gameRng = function () { return getSeededRandom(SEED, setId, sample, possessionCounter++); };
    let points = 0;
    for (let i = 0; i < POSSESSIONS; i++) {
      points += simulatePossession(offense, opponent, gameRng).points;
    }
    rows.push(getFeatureRow(players));
    targets.push((points / POSSESSIONS) * 100);
  }
  return { ...fit(rows, targets), mean: targets.reduce(function (a, b) { return a + b; }, 0) / targets.length };
}

const results = {};
const perSlot = FEATURES.length;
for (const setId of ONLY_SET === null ? setIds : [ONLY_SET]) {
  const started = Date.now();
  const result = sweepSet(setId);
  const slots = sets[setId].slots.map(function (slot, index) {
    const entries = FEATURES.map(function (name, featureIndex) {
      const column = 1 + index * perSlot + featureIndex;
      return { name, weight: +result.weights[column].toFixed(2), error: +result.errors[column].toFixed(2) };
    });
    return { zone: slot.zone, features: entries };
  });
  results[setId] = { meanPoints: +result.mean.toFixed(1), r2: +result.r2.toFixed(3), noise: +result.noise.toFixed(1), slots };

  console.log("\n" + sets[setId].label + ": average " + result.mean.toFixed(1) + " points per 100, R2 " + result.r2.toFixed(3) +
    ", noise per game " + result.noise.toFixed(1) + " (" + ((Date.now() - started) / 1000).toFixed(0) + " s)");
  console.log("Weights are points per 100 possessions for +1 standard deviation of a stat (13 rating points), or for having a card. Shown: more than 2 standard errors from 0.");
  for (const slot of slots) {
    const shown = slot.features
      .filter(function (entry) { return Math.abs(entry.weight) > 2 * entry.error; })
      .sort(function (a, b) { return Math.abs(b.weight) - Math.abs(a.weight); })
      .slice(0, 8)
      .map(function (entry) { return entry.name + " " + (entry.weight > 0 ? "+" : "") + entry.weight; });
    console.log("  " + slot.zone.padEnd(11) + shown.join(", "));
  }
}
writeFileSync(new URL("./slotSweepResults.json", import.meta.url), JSON.stringify(results, null, 1));
