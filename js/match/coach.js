import * as config from "../../data/match/staminaConfig.js";
import * as coach from "../../data/match/coachConfig.js";
import { defaultSchemeId } from "../../data/match/schemes.js";
import { getPlayerStrength } from "../generation/teamProfile.js";

// The coach's substitutions. A simple rule for now (see SUB_* in staminaConfig.js); coach cards can replace it later.
// side has lineup (ids on the court), roster, playersById, energy and stints (possessions since each player came in).
// Returns [{ outId, inId }], at most one change per tired player.
export function chooseSubstitutions(side) {
  const changes = [];
  const used = new Set();
  const tired = side.lineup.filter(function (id) {
    return side.energy[id] < config.SUB_OUT_ENERGY && side.stints[id] >= config.MIN_STINT_POSSESSIONS;
  }).sort(function (a, b) {
    return side.energy[a] - side.energy[b];
  });

  for (const outId of tired) {
    const out = side.playersById[outId];
    const candidates = side.roster.filter(function (player) {
      return !side.lineup.includes(player.id) && !used.has(player.id) && side.energy[player.id] >= config.SUB_IN_MIN_ENERGY && side.energy[player.id] >= side.energy[outId] + config.SUB_MARGIN;
    });
    if (candidates.length === 0) {
      continue;
    }
    // The same position first, then the strongest.
    candidates.sort(function (a, b) {
      const aSame = a.positions[0] === out.positions[0] ? 1 : 0;
      const bSame = b.positions[0] === out.positions[0] ? 1 : 0;
      return bSame - aSame || getPlayerStrength(b) - getPlayerStrength(a);
    });
    used.add(candidates[0].id);
    changes.push({ outId, inId: candidates[0].id });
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
export function chooseScheme(opponentEvents, players, current) {
  const shots = opponentEvents.filter(function (event) {
    return event.type === "shot";
  });
  if (shots.length < coach.MIN_SHOTS) {
    return current === undefined ? defaultSchemeId : current;
  }
  const share = function (kind) {
    return shots.filter(function (event) {
      return event.kind === kind;
    }).length / shots.length;
  };
  const count = function (type) {
    return opponentEvents.filter(function (event) {
      return event.type === type;
    }).length;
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
