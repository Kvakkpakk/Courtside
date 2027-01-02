// Rules (rule-inventory): MAT-01, MAT-02, MAT-03.
import { MATCHUP_SWITCH_THRESHOLD } from "../../../data/match/matchupConfig.js";

// The defense's choice of who guards whom. The value of a matchup is the points the offensive player's best shot is worth against that
// defender (lower is better for the defense).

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
