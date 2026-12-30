import {
  MATCHUP_SWITCH_THRESHOLD,
  MATCHUP_NOISE_BASE,
  MATCHUP_NOISE_PER_IQ,
  MATCHUP_NOISE_MIN,
  MATCHUP_IQ_REFERENCE_RATING,
  SWITCHING_LEVELS,
  DEFAULT_SWITCHING,
} from "../../../data/match/matchupConfig.js";

// The defense's choice of who guards whom. The value of a matchup is the points the offensive player's best shot is worth against that
// defender (lower is better for the defense).

// How far off a defender's idea of a matchup's value is, as a standard deviation in points. Shrinks with defensiveIQ.
export function getMatchupNoise(defensiveIQ) {
  return Math.max(MATCHUP_NOISE_MIN, MATCHUP_NOISE_BASE - (defensiveIQ - MATCHUP_IQ_REFERENCE_RATING) * MATCHUP_NOISE_PER_IQ);
}

// Roughly normal noise with the given standard deviation (the sum of three random numbers).
export function sampleNoise(rng, sd) {
  return (rng() + rng() + rng() - 1.5) * 2 * sd;
}

function getNormalCdf(z) {
  // Abramowitz and Stegun 7.1.26 for the error function.
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const erf = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return z >= 0 ? 0.5 * (1 + erf) : 0.5 * (1 - erf);
}

// The threshold (points) a switch has to beat for a defense: the base threshold scaled by the coach's switching setting.
export function getSwitchThreshold(defense) {
  const level = defense.switching === undefined ? DEFAULT_SWITCHING : defense.switching;
  return MATCHUP_SWITCH_THRESHOLD * SWITCHING_LEVELS[level];
}

// The chance the defense switches when switching is worth `gain` points to it (negative if it costs points), as the defenders see it
// with noise of standard deviation sd on the gain: they switch when the gain they see is above the threshold.
export function getSwitchChance(gain, sd, threshold = MATCHUP_SWITCH_THRESHOLD) {
  return 1 - getNormalCdf((threshold - gain) / sd);
}

// The best assignment of defenders to runners. table[i][j] is what runner i's best shot is worth against defender j (what the defenders
// see, so noise may be in it). The usual matchup is the identity (runner i against defender i) and only changes when another
// assignment looks better by more than the threshold. fixed is a list of [runner index, defender index] pairs the coach has set: they
// stay, and the usual matchup is the identity for the rest (in the same order). Returns the defender index for each runner.
export function chooseAssignment(table, fixed = [], threshold = MATCHUP_SWITCH_THRESHOLD) {
  const size = table.length;
  const forced = {};
  for (const [i, j] of fixed) {
    forced[i] = j;
  }
  const taken = new Set(Object.values(forced));
  const free = table.map(function (row, j) { return j; }).filter(function (j) { return !taken.has(j); });
  let chosen = table.map(function (row, i) { return forced[i] !== undefined ? forced[i] : free.shift(); });
  const usual = chosen.reduce(function (sum, j, i) { return sum + table[i][j]; }, 0);
  let best = usual;
  function search(assigned, used) {
    const i = assigned.length;
    if (i === size) {
      const total = assigned.reduce(function (sum, j, k) { return sum + table[k][j]; }, 0);
      if (total < best && total < usual - threshold) {
        best = total;
        chosen = assigned.slice();
      }
      return;
    }
    for (let j = 0; j < size; j++) {
      if (used[j] || (forced[i] !== undefined && forced[i] !== j) || (forced[i] === undefined && taken.has(j))) {
        continue;
      }
      used[j] = true;
      assigned.push(j);
      search(assigned, used);
      assigned.pop();
      used[j] = false;
    }
  }
  search([], []);
  return chosen;
}
