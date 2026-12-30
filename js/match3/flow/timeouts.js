import { roll } from "../core/rolls.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { getPeriodUnits } from "../core/rulesRecord.js";
import { recoverMen } from "./energy.js";
import { getStrengthAtEnergy, getSeenEnergy } from "./coachSubs.js";
import { getEnergyChanges, runCoachChanges } from "./lineups.js";
import { pushGameEvent } from "./gameLog.js";
import { isCoachAsked, askCoach } from "./coachDoor.js";
import { runHumanSettings } from "./settingsStep.js";
import { calmTeam } from "./morale.js";
import { runSchemePicks } from "./schemePicks.js";
import * as config from "../../../data/match3/timeoutConfig.js";
import * as energyConfig from "../../../data/match3/energyConfig.js";

// The coach's timeouts (27 Dec; docs/planned/rule-inventory.md GAME-11, flow-plan.md): before each possession the team with the ball may call one, then the other, when it is worth more than
// the timeout he gives up (data/match3/timeoutConfig.js). A timeout is a stop: both fives recover, the coaches may change men, and a live start (a rebound, a steal) becomes an inbound.

const OTHER = { home: "away", away: "home" };

// The timeouts each side has in this period (they do not carry over; the last quarter has more, an overtime its own).
export function getTimeoutsOfPeriod(rules, periodIndex) {
  const count = periodIndex < rules.quarters - 1 ? rules.timeoutsPerQuarter : periodIndex === rules.quarters - 1 ? rules.timeoutsLastQuarter : rules.timeoutsPerOvertime;
  return { home: count, away: count };
}

function getFatigueManagement(game, side) {
  const coach = (game.coaches || {})[side];
  return coach === undefined || coach.fatigueManagement === undefined ? energyConfig.DEFAULT_FATIGUE_MANAGEMENT : coach.fatigueManagement;
}

// What each of a side's five gets back in strength from the rest (the energies as this coach sees them), on average.
function getRegained(game, state, viewer, side) {
  const lineup = state.teams[side].players;
  let total = 0;
  for (const player of lineup) {
    const energy = Math.min(100, Math.max(0, getSeenEnergy(game, state.possession, player.id, state.energy[player.id], getFatigueManagement(game, viewer))));
    total += getStrengthAtEnergy(player, Math.min(100, energy + config.TIMEOUT_ENERGY_RECOVERY)) - getStrengthAtEnergy(player, energy);
  }
  return total / lineup.length;
}

// The coach's noise in his read of the gain: roughly normal, the same for the same stop.
function getReadNoise(game, state, side) {
  let sum = 0;
  for (let step = 0; step < 3; step++) {
    sum += roll(game.seed, state.possession, ROLL_NAMES.TIMEOUT_NOISE, side === "home" ? 1 : 2, step);
  }
  return (sum - 1.5) * 2 * config.TIMEOUT_READ_NOISE_POINTS;
}

// Whether `side` calls a timeout before this possession, and the reason (the larger part of the gain): "rest" or "changes". `live`: the start is a live ball, so a timeout opens a window for changes.
export function getTimeoutCall(game, state, log, side, live) {
  if (state.timeouts[side] <= 0) {
    return null;
  }
  const periodUnits = getPeriodUnits(game.rules, state.clock.periodIndex);
  const share = Math.min(1, Math.max(0, state.clock.unitsLeft / periodUnits));
  const rest = (getRegained(game, state, side, side) - getRegained(game, state, side, OTHER[side])) * config.TIMEOUT_REST_POINTS_PER_STRENGTH * config.TIMEOUT_LOOKAHEAD_POSSESSIONS;
  const changes = live ? getEnergyChanges(game, state, log, side).reduce(function (sum, change) { return sum + change.gain; }, 0) * config.TIMEOUT_LOOKAHEAD_POSSESSIONS : 0;
  const keep = config.TIMEOUT_KEEP_POINTS * share / state.timeouts[side];
  return rest + changes + getReadNoise(game, state, side) > keep ? (changes > rest ? "changes" : "rest") : null;
}

// Before the possession `next` ({ team, start, floor }): each side that wants one calls it. Returns the next start (an inbound when a live ball was stopped).
export function runTimeouts(game, state, log, next) {
  let current = next;
  for (const side of [next.team, OTHER[next.team]]) {
    const live = ["defensiveRebound", "steal", "offensiveRebound"].includes(current.start.how);
    let reason = getTimeoutCall(game, state, log, side, live);
    // A human coach is asked at every stop with a timeout left, and at a live start only where the engine would call one (so the prompts stay few); the engine's own call is the default.
    if (isCoachAsked(game, side) && state.timeouts[side] > 0 && (!live || reason !== null)) {
      const list = [{ id: "timeout:skip", detail: { timeoutsLeft: state.timeouts[side] } }, { id: "timeout:take", detail: { timeoutsLeft: state.timeouts[side], engineReason: reason } }];
      const answer = askCoach(game, state, side, ROLL_NAMES.COACH_TIMEOUT, list, reason === null ? "timeout:skip" : "timeout:take");
      reason = answer === "timeout:skip" ? null : reason === null ? "asked" : reason;
    }
    if (reason === null) {
      continue;
    }
    state.timeouts[side] -= 1;
    pushGameEvent(log, "timeout", next.team, { side, reason, timeoutsLeft: state.timeouts[side] });
    for (const team of ["home", "away"]) {
      recoverMen(state.energy, state.playersById, state.teams[team].players.map(function (p) { return p.id; }), config.TIMEOUT_ENERGY_RECOVERY);
    }
    for (const team of ["home", "away"]) {
      const coach = (game.coaches || {})[team];
      calmTeam(state, team, coach === undefined || coach.tactics === undefined ? 50 : coach.tactics);
    }
    runCoachChanges(game, state, log, current.floor, next.team);
    runSchemePicks(game, state, log, "timeout");
    runHumanSettings(game, state, log, next.team);
    // The next dead-ball start has the timeout's set play (the inbound's screen); a live start becomes an inbound with it.
    current = { team: current.team, start: live ? { how: "deadBall", afterTimeout: true } : { ...current.start, afterTimeout: true }, floor: current.floor };
  }
  return current;
}
