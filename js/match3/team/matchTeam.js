// Rules (rule-inventory): POS-08, GAME-04 (the half-court matchup: the coach's assignment by position on position, held until someone subs; `matchDefenders`), MAT-04.
import { setIds } from "../../../data/match/sets.js";
import { rankSetsByFit, getPlayerZones } from "./setAssignment.js";

// A team on the court: five players in a set. The set is the one that fits them best unless one is given.
// Returns { players, playersById, setId, fit, assignment, zoneOf } where assignment is one player id per slot
// and zoneOf gives the zone of every player id.
export function createMatchTeam(players, wantedSetId) {
  const ranking = rankSetsByFit(setIds, players);
  const chosen = wantedSetId === undefined ? ranking[0] : ranking.find(function (entry) {
    return entry.setId === wantedSetId;
  });

  const playersById = {};
  for (const player of players) {
    playersById[player.id] = player;
  }
  const zoneOf = {};
  for (const entry of getPlayerZones(chosen.setId, chosen.assignment)) {
    zoneOf[entry.id] = entry.zone;
  }
  return { players, playersById, setId: chosen.setId, fit: chosen.fit, assignment: chosen.assignment, zoneOf };
}

const POSITION_ORDER = ["pg", "sg", "sf", "pf", "c"];

function getPermutations(items) {
  if (items.length <= 1) {
    return [items];
  }
  const permutations = [];
  items.forEach(function (item, index) {
    const rest = items.filter(function (_, otherIndex) {
      return otherIndex !== index;
    });
    for (const permutation of getPermutations(rest)) {
      permutations.push([item, ...permutation]);
    }
  });
  return permutations;
}

const ALL_PERMUTATIONS = getPermutations([0, 1, 2, 3, 4]);

// Who guards whom: the defenders are matched to the attackers by position, so a guard guards a guard
// and a center guards a center, as far as the positions allow. Returns { attackerId: defenderPlayer }.
export function matchDefenders(offense, defense) {
  const attackers = offense.assignment.map(function (id) {
    return offense.playersById[id];
  });

  function positionIndex(player) {
    return POSITION_ORDER.indexOf(player.positions[0]);
  }

  let best = null;
  let bestCost = Infinity;
  for (const permutation of ALL_PERMUTATIONS) {
    let cost = 0;
    for (let i = 0; i < attackers.length; i++) {
      cost += Math.abs(positionIndex(attackers[i]) - positionIndex(defense.players[permutation[i]]));
    }
    if (cost < bestCost) {
      bestCost = cost;
      best = permutation;
    }
  }

  const matchup = {};
  attackers.forEach(function (attacker, index) {
    matchup[attacker.id] = defense.players[best[index]];
  });
  return matchup;
}
