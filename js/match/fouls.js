import * as config from "../../data/match/foulConfig.js";
import { PERSONAL_FOUL_LIMIT } from "../../data/match/gameConfig.js";
import { getPlayerStrength } from "../generation/teamProfile.js";
import { getSeededNoise, getTacticsNoiseScale } from "./coach.js";

// Fouls and the coach: who is out, who is in foul trouble, and who replaces them. side has fouls and played (counts by player id).

export function isFouledOut(side, id) {
  return (side.fouls[id] || 0) >= PERSONAL_FOUL_LIMIT || (side.out !== undefined && side.out[id] !== undefined) || isCapped(side, id);
}

// A player who has used up his minutes in a game with a cap (side.capPossessions).
export function isCapped(side, id) {
  return side.capPossessions !== undefined && (side.played[id] || 0) >= side.capPossessions;
}

// P(a Poisson variable with this mean is at least k).
function poissonAtLeast(mean, k) {
  let term = Math.exp(-mean);
  let below = 0;
  for (let i = 0; i < k; i++) {
    below += term;
    term *= mean / (i + 1);
  }
  return Math.max(0, 1 - below);
}

// What keeping the player on the court risks, in possessions (see foulConfig.js): the chance he fouls out before the end times the possessions he
// would miss (half of those he would play). possessionsLeft: both teams' together.
export function getFoulRisk(side, id, possessionsLeft, seed, label, key) {
  const fouls = side.fouls[id] || 0;
  const played = side.played[id] || 0;
  const need = PERSONAL_FOUL_LIMIT - fouls;
  if (need <= 0) {
    return Infinity;
  }
  const trueRate = (fouls + config.FOUL_RATE_PRIOR * config.FOUL_PRIOR_POSSESSIONS) / (played + config.FOUL_PRIOR_POSSESSIONS);
  const seen = trueRate * Math.max(0.2, 1 + getSeededNoise(config.FOUL_RATE_NOISE_SD * getTacticsNoiseScale(side.coach.tactics), seed, "foulRate", label, key, id, fouls));
  const ahead = possessionsLeft * config.FOUL_PLAY_SHARE;
  return poissonAtLeast(seen * ahead, need) * 0.5 * ahead;
}

export function isInFoulTrouble(side, id, possessionsLeft, seed, label, key) {
  return getFoulRisk(side, id, possessionsLeft, seed, label, key) > config.FOUL_SIT_COST_POSSESSIONS;
}

// The changes foul trouble forces: a man who has fouled out, or the coach sits a man whose risk is above the cost of sitting him. The replacement is the
// bench player who is not out and not in trouble himself, from the same position first, then the strongest.
// Returns { changes: [{ outId, inId, foulOut | foulTrouble }], blocked: Set of ids that must stay out of the other substitution rules }.
export function chooseFoulChanges(side, possessionsLeft, seed, label, key, perceiveEnergy) {
  const blocked = new Set();
  for (const player of side.roster) {
    if (isFouledOut(side, player.id) || isInFoulTrouble(side, player.id, possessionsLeft, seed, label, key)) {
      blocked.add(player.id);
    }
  }
  const changes = [];
  const used = new Set();
  const order = [...side.lineup].filter((id) => blocked.has(id)).sort((a, b) => Number(isFouledOut(side, b)) - Number(isFouledOut(side, a)));
  for (const outId of order) {
    const out = side.playersById[outId];
    const forced = isFouledOut(side, outId);
    const candidates = side.roster.filter(function (player) {
      return !side.lineup.includes(player.id) && !blocked.has(player.id) && !used.has(player.id) && (forced || side.energy[player.id] + perceiveEnergy(player.id) >= config.FOUL_SUB_MIN_ENERGY);
    }).sort(function (a, b) {
      const aSame = a.positions[0] === out.positions[0] ? 1 : 0;
      const bSame = b.positions[0] === out.positions[0] ? 1 : 0;
      return bSame - aSame || getPlayerStrength(b) - getPlayerStrength(a);
    });
    if (candidates.length === 0) {
      continue;
    }
    used.add(candidates[0].id);
    const why = side.out === undefined ? undefined : side.out[outId];
    let change = { outId, inId: candidates[0].id, foulTrouble: true };
    if (forced) {
      if (why === "injury") {
        change = { outId, inId: candidates[0].id, injured: true };
      } else if (why === "ejected") {
        change = { outId, inId: candidates[0].id, ejected: true };
      } else if (isCapped(side, outId) && (side.fouls[outId] || 0) < PERSONAL_FOUL_LIMIT) {
        change = { outId, inId: candidates[0].id, capped: true };
      } else {
        change = { outId, inId: candidates[0].id, foulOut: true };
      }
    }
    changes.push(change);
  }
  return { changes, blocked };
}
