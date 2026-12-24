import * as config from "../../data/match/staminaConfig.js";
import * as coach from "../../data/match/coachConfig.js";
import { defaultSchemeId } from "../../data/match/schemes.js";
import { getPlayerStrength } from "../generation/teamProfile.js";
import { getTiredPlayer } from "./stamina.js";
import { getSeededRandom } from "./seededRandom.js";

// Roughly normal noise with the given standard deviation (the sum of three seeded numbers), the same for the same parts.
export function getSeededNoise(sd, ...parts) {
  return (getSeededRandom(...parts, 0) + getSeededRandom(...parts, 1) + getSeededRandom(...parts, 2) - 1.5) * 2 * sd;
}

// How far off a coach's idea of a player's energy is (standard deviation in energy points): shrinks with his Fatigue management.
export function getFatigueNoise(rating) {
  return Math.max(coach.FATIGUE_NOISE_MIN, coach.FATIGUE_NOISE_BASE - (rating - coach.COACH_NOISE_RATING_REFERENCE) * coach.FATIGUE_NOISE_PER_RATING);
}

// The scale of how far off a coach's read of the opponent is: shrinks with his Tactics.
export function getTacticsNoiseScale(rating) {
  return Math.max(coach.TACTICS_NOISE_MIN, coach.TACTICS_NOISE_BASE - (rating - coach.COACH_NOISE_RATING_REFERENCE) * coach.TACTICS_NOISE_PER_RATING);
}

// The coach's substitutions, by points per possession (Ola): a tired player comes off when a bench player would be worth more over the next SUB_HORIZON
// possessions than he is, by more than the cost of a change. Both are valued at the energy they are expected to have by then, so a better player stays on
// longer while he is tired, and a worse one comes off early. A bench player of another position is worth a little less.
// side has lineup (ids on the court), roster, playersById, energy and stints (possessions since each player came in).
// perceive(id) is how far off the coach's idea of that player's energy is (his Fatigue management, see getFatigueNoise).
// Returns [{ outId, inId }], at most one change per player on the court.
export function chooseSubstitutions(side, perceive) {
  const changes = [];
  const used = new Set();
  const seen = function (id) {
    return side.energy[id] + perceive(id);
  };
  // What the player is worth per possession over the horizon: his strength at the energy he will have halfway through it (a player who stays on keeps draining).
  const worth = function (player, onCourt) {
    const energy = Math.max(0, Math.min(100, seen(player.id) - (onCourt ? config.DRAIN_PER_POSSESSION * config.SUB_HORIZON * 0.5 : 0)));
    return getPlayerStrength(getTiredPlayer(player, energy)) * config.SUB_POINTS_PER_STRENGTH * strengthScale + (side.minuteBoost === undefined ? 0 : side.minuteBoost[player.id] || 0) - (stars.has(player.id) ? restPoints : 0);
  };
  // The coach's win estimate (Ola, 24 Dec): how likely his team is to win now. A close game is worth every point, so strength counts for more and the stars stay on; a decided game
  // (a leader or a trailer far from level) is not worth the energy, so strength counts for less and the stars rest, more so for a coach with good Fatigue management.
  const win = side.winChance === undefined ? 0.5 : side.winChance;
  const leverage = 4 * win * (1 - win);
  const strengthScale = config.LEVERAGE_FLOOR + (1 - config.LEVERAGE_FLOOR) * leverage;
  const restPoints = config.REST_POINTS * (1 - leverage) * (0.6 + (side.coach === undefined || side.coach.fatigueManagement === undefined ? 55 : side.coach.fatigueManagement) / 100 * 0.8);
  const stars = new Set(side.roster.slice().sort(function (a, b) { return getPlayerStrength(b) - getPlayerStrength(a); }).slice(0, config.STARS_RESTED).map(function (player) { return player.id; }));
  const candidates = side.lineup.filter(function (id) {
    return side.stints[id] >= config.MIN_STINT_POSSESSIONS;
  }).map(function (id) {
    return { id, worth: worth(side.playersById[id], true) };
  }).sort(function (a, b) {
    return a.worth - b.worth;
  });

  for (const entry of candidates) {
    const out = side.playersById[entry.id];
    let best = null;
    for (const player of side.roster) {
      if (side.lineup.includes(player.id) || used.has(player.id) || seen(player.id) < config.SUB_IN_MIN_ENERGY) {
        continue;
      }
      const gain = worth(player, false) - entry.worth - (player.positions[0] === out.positions[0] ? 0 : config.SUB_POSITION_POINTS) - config.SUB_COST_POINTS;
      if (best === null || gain > best.gain) {
        best = { id: player.id, gain };
      }
    }
    if (best !== null && best.gain > 0) {
      used.add(best.id);
      changes.push({ outId: entry.id, inId: best.id });
    }
  }
  return changes;
}

function average(numbers) {
  return numbers.reduce(function (sum, number) {
    return sum + number;
  }, 0) / numbers.length;
}

// The defensive scheme for the next period. opponentEvents: what the other team did in the last period (the events of that team's
// offense). players: the five on the court now. current: the scheme the team has now (kept if there is too little to go on).
// read is how far off the coach's read of the opponent is (his Tactics): { share(kind), count(type) } give the amount added to a share of shots
// of a kind and to a count of plays.
export function chooseScheme(opponentEvents, players, current, read) {
  const shots = opponentEvents.filter(function (event) {
    return event.type === "shot";
  });
  if (shots.length < coach.MIN_SHOTS) {
    return current === undefined ? defaultSchemeId : current;
  }
  const share = function (kind) {
    return shots.filter(function (event) {
      return event.kind === kind;
    }).length / shots.length + read.share(kind);
  };
  const count = function (type) {
    return opponentEvents.filter(function (event) {
      return event.type === type;
    }).length + read.count(type);
  };

  if (share("three") >= coach.THREE_SHARE_FOR_TIGHT) {
    return "tight";
  }
  if (share("rim") >= coach.RIM_SHARE_FOR_PACKED || count("drive") >= coach.DRIVES_FOR_PACKED) {
    return "packed";
  }
  if (share("post") >= coach.POST_SHARE_FOR_TRAP || count("lowPost") >= coach.POST_UPS_FOR_TRAP) {
    return "trap";
  }
  if (count("pickAndRoll") >= coach.PICK_AND_ROLLS_FOR_COVERAGE) {
    const bigs = players.filter(function (player) {
      return player.positions[0] === "pf" || player.positions[0] === "c";
    });
    if (bigs.length > 0 && average(bigs.map(function (player) { return player.rimProtection; })) >= coach.DROP_RIM_PROTECTION) {
      return "drop";
    }
    if (average(players.map(function (player) { return player.lateralQuickness; })) >= coach.SWITCH_LATERAL_QUICKNESS) {
      return "switch";
    }
    return "hedge";
  }
  return defaultSchemeId;
}
