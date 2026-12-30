import { createUtility } from "../match3/rules/winChance.js";
import { getPlayerStrength } from "../generation/teamProfile.js";
import { getSeededNoise, getTacticsNoiseScale } from "./coach.js";
import * as winConfig from "../../data/match/winChanceConfig.js";
import * as stamina from "../../data/match/staminaConfig.js";

// The coach's lineup late in a close game. situation: { difference (this team's lead), possessionsAfter }. Returns [{ outId, inId }] or [].
// The fit of a player is his strength plus what the situation asks for: a team that needs threes (a three is worth more per point than a two) values the
// three-point shot, a team that leads values the safe hands (handling, passing, perimeter defense). The coach sees every fit with the noise of his Tactics.
export function chooseLateLineup(side, situation, seed, label, key, possessionNumber, perceiveEnergy) {
  if (situation.possessionsAfter > winConfig.LATE_LINEUP_POSSESSIONS_AFTER) {
    return [];
  }
  const utility = createUtility(situation);
  if (utility === null) {
    return [];
  }
  const threeWorth = utility(3) / 3 / (utility(2) / 2) - 1;
  const noise = winConfig.LATE_LINEUP_NOISE_SD * getTacticsNoiseScale(side.coach.tactics);
  const fit = function (player) {
    let value = winConfig.LATE_LINEUP_STRENGTH_WEIGHT * getPlayerStrength(player);
    if (threeWorth > 0) {
      value += winConfig.LATE_LINEUP_THREE_WEIGHT * threeWorth * player.threePoint;
    } else if (situation.difference > 0) {
      value += winConfig.LATE_LINEUP_SAFE_WEIGHT * -threeWorth * (player.ballHandling + player.passing + player.perimeterDefense) / 3;
    }
    return value + getSeededNoise(noise, seed, "lineupFit", label, key, player.id);
  };
  const changes = [];
  const used = new Set();
  const floor = side.lineup.map(function (id) {
    return { id, fit: fit(side.playersById[id]) };
  }).sort(function (a, b) {
    return a.fit - b.fit;
  });
  const bench = side.roster.filter(function (player) {
    return !side.lineup.includes(player.id) && side.energy[player.id] + perceiveEnergy(player.id) >= stamina.SUB_IN_MIN_ENERGY;
  }).map(function (player) {
    return { id: player.id, fit: fit(player) };
  }).sort(function (a, b) {
    return b.fit - a.fit;
  });
  for (const out of floor) {
    const candidate = bench.find(function (entry) {
      return !used.has(entry.id);
    });
    if (candidate !== undefined && candidate.fit >= out.fit + winConfig.LATE_LINEUP_MARGIN) {
      used.add(candidate.id);
      changes.push({ outId: out.id, inId: candidate.id, late: true, threeWorth });
    }
  }
  return changes;
}
