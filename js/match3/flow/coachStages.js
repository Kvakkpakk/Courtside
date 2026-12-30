import { roll } from "../core/rolls.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { createUtility } from "../rules/winChance.js";
import { getStrengthAtEnergy } from "./coachSubs.js";
import * as config from "../../../data/match3/coachStageConfig.js";
import * as energyConfig from "../../../data/match3/energyConfig.js";

// The coach's other changes at a stop (docs/planned/flow-plan.md "Coach stages"; FOUL-02, CCH-05, FOUL-01, GAME-23): the men who have used their minutes, the men in foul trouble and the late lineup,
// each a pure choice that returns [{ outId, inId }] and writes nothing (flow/lineups.js applies them in order, each stage seeing the lineup the stage before left). The energy changes are coachSubs.js.
// A side's view: { seed, possession, lineup, bench, energy, seen, played (units), fouls (personal), tactics, unitsLeft, margin, capped (Set) }.

// The scale of how far off a coach's read of the other team is: shrinks with his Tactics.
export function getTacticsNoise(tactics) {
  return Math.max(config.COACH_TACTICS_NOISE_MIN, config.COACH_TACTICS_NOISE_BASE - (tactics - config.COACH_TACTICS_NOISE_REFERENCE) * config.COACH_TACTICS_NOISE_PER_RATING);
}

// A roughly normal noise with standard deviation `sd`: the sum of three named rolls, the same for the same stop.
function getNoise(view, rollName, id, sd) {
  let sum = 0;
  for (let step = 0; step < 3; step++) {
    sum += roll(view.seed, view.possession, rollName, id, step);
  }
  return (sum - 1.5) * 2 * sd;
}

function poissonAtLeast(mean, k) {
  let term = Math.exp(-mean);
  let below = 0;
  for (let i = 0; i < k; i++) {
    below += term;
    term *= mean / (i + 1);
  }
  return Math.max(0, 1 - below);
}

// What keeping the man on the floor risks, in possessions: the chance he fouls out before the end times the possessions he would then miss (half of those he would play). Infinity at the limit.
export function getFoulRisk(view, id, limit) {
  const fouls = view.fouls[id] || 0;
  const need = limit - fouls;
  if (need <= 0) {
    return Infinity;
  }
  const playedPossessions = (view.played[id] || 0) / energyConfig.UNITS_PER_POSSESSION;
  const trueRate = (fouls + config.COACH_FOUL_RATE_PRIOR * config.COACH_FOUL_PRIOR_POSSESSIONS) / (playedPossessions + config.COACH_FOUL_PRIOR_POSSESSIONS);
  const seen = trueRate * Math.max(0.2, 1 + getNoise(view, ROLL_NAMES.FOUL_RATE_READ, id, config.COACH_FOUL_RATE_NOISE * getTacticsNoise(view.tactics)));
  const ahead = view.unitsLeft / energyConfig.UNITS_PER_POSSESSION * config.COACH_FOUL_PLAY_SHARE;
  return poissonAtLeast(seen * ahead, need) * 0.5 * ahead;
}

export function isInFoulTrouble(view, id, limit) {
  return getFoulRisk(view, id, limit) > config.COACH_FOUL_SIT_COST;
}

// The men on the floor whose risk is above the cost of sitting are replaced by the strongest bench man who is not in trouble himself and has the energy, the same position first.
export function chooseFoulTroubleChanges(view, limit) {
  const changes = [];
  const used = new Set();
  const trouble = new Set(view.lineup.concat(view.bench).filter(function (player) { return isInFoulTrouble(view, player.id, limit); }).map(function (player) { return player.id; }));
  for (const out of view.lineup.filter(function (player) { return trouble.has(player.id); })) {
    const candidates = view.bench.filter(function (player) { return !trouble.has(player.id) && !used.has(player.id) && view.seen[player.id] >= config.COACH_FOUL_SUB_MIN_ENERGY; })
      .sort(function (a, b) {
        const same = Number(b.positions[0] === out.positions[0]) - Number(a.positions[0] === out.positions[0]);
        return same || getStrengthAtEnergy(b, 100) - getStrengthAtEnergy(a, 100) || a.id - b.id;
      });
    if (candidates.length > 0) {
      used.add(candidates[0].id);
      changes.push({ outId: out.id, inId: candidates[0].id });
    }
  }
  return changes;
}

// The men whose units are used up (rules.playerUnitsCap) leave for the bench man who has not used his, the same position first, then the strongest; a man nobody can replace stays.
export function chooseCapChanges(view) {
  const changes = [];
  const used = new Set();
  for (const out of view.lineup.filter(function (player) { return view.capped.has(player.id); })) {
    const candidates = view.bench.filter(function (player) { return !view.capped.has(player.id) && !used.has(player.id); })
      .sort(function (a, b) {
        const same = Number(b.positions[0] === out.positions[0]) - Number(a.positions[0] === out.positions[0]);
        return same || getStrengthAtEnergy(b, 100) - getStrengthAtEnergy(a, 100) || a.id - b.id;
      });
    if (candidates.length > 0) {
      used.add(candidates[0].id);
      changes.push({ outId: out.id, inId: candidates[0].id });
    }
  }
  return changes;
}

// The late lineup (CCH-05): in a game that can still go either way, with few possessions left, the fit of a man is his strength plus what the situation asks for.
export function chooseLateChanges(view) {
  const possessionsAfter = view.unitsLeft / energyConfig.UNITS_PER_POSSESSION;
  if (possessionsAfter > config.COACH_LATE_POSSESSIONS_AFTER) {
    return [];
  }
  const utility = createUtility({ difference: view.margin, possessionsAfter });
  if (utility === null) {
    return [];
  }
  const threeWorth = utility(3) / 3 / (utility(2) / 2) - 1;
  const sd = config.COACH_LATE_NOISE * getTacticsNoise(view.tactics);
  const fit = function (player) {
    let value = config.COACH_LATE_STRENGTH_WEIGHT * getStrengthAtEnergy(player, 100);
    if (threeWorth > 0) {
      value += config.COACH_LATE_THREE_WEIGHT * threeWorth * player.threePoint;
    } else if (view.margin > 0) {
      value += config.COACH_LATE_SAFE_WEIGHT * -threeWorth * (player.ballHandling + player.passing + player.perimeterDefense) / 3;
    }
    return value + getNoise(view, ROLL_NAMES.LATE_FIT_READ, player.id, sd);
  };
  const floor = view.lineup.map(function (player) { return { id: player.id, fit: fit(player) }; }).sort(function (a, b) { return a.fit - b.fit || a.id - b.id; });
  const bench = view.bench.filter(function (player) { return view.seen[player.id] >= energyConfig.SUB_IN_MIN_ENERGY && !view.capped.has(player.id); })
    .map(function (player) { return { id: player.id, fit: fit(player) }; }).sort(function (a, b) { return b.fit - a.fit || a.id - b.id; });
  const changes = [];
  const used = new Set();
  for (const out of floor) {
    const candidate = bench.find(function (entry) { return !used.has(entry.id); });
    if (candidate !== undefined && candidate.fit >= out.fit + config.COACH_LATE_MARGIN) {
      used.add(candidate.id);
      changes.push({ outId: out.id, inId: candidate.id, threeWorth });
    }
  }
  return changes;
}
