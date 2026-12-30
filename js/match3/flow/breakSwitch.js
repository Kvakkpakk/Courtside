import { roll } from "../core/rolls.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { getRating } from "../core/ratings.js";
import { getThreatOfKind } from "../drive/matchupTable.js";
import { distanceBetween } from "../movers/geometry.js";
import { chooseAssignment } from "../rules/matchupChoice.js";
import * as config from "../../../data/match3/breakConfig.js";

// Rules (rule-inventory): POS-06.
// The defence switches men on a fast break where that lowers the offence's best shots (docs/planned/rule-gaps.md). The table is what each man's shot at the rim is worth
// against each defender, plus a cost for the feet between them as they stand (a defender cannot take a man far from him); the defence sees it with noise that shrinks with its defensiveIQ (the average of the five), a fixed draw for each cell (named roll, so the same
// game gives the same switch). It switches only when the whole assignment looks better by more than the threshold.

function getNoiseSd(context, defenderIds) {
  const total = defenderIds.reduce(function (sum, id) { return sum + getRating(context.defense.byId[id], "defensiveIQ", context.ratingContext); }, 0);
  const iq = total / defenderIds.length;
  return Math.max(config.BREAK_NOISE_MIN, config.BREAK_NOISE_BASE - (iq - config.BREAK_IQ_REFERENCE_RATING) * config.BREAK_NOISE_PER_IQ);
}

// A number from -sd to sd that is roughly normal: three draws, as the old engine did.
function getNoise(context, manId, defenderId, sd) {
  let sum = 0;
  for (let k = 0; k < 3; k++) {
    sum += roll(context.seed, context.possession, ROLL_NAMES.BREAK_SWITCH, manId * 100 + defenderId, k);
  }
  return (sum - 1.5) * 2 * sd;
}

// Changes context.matchup for this possession. Returns the list of men whose defender changed (empty when nothing switched).
export function switchForBreak(context) {
  const manIds = Object.keys(context.matchup).map(Number);
  const defenderIds = manIds.map(function (id) { return context.matchup[id]; });
  const sd = getNoiseSd(context, defenderIds);
  const table = manIds.map(function (manId) {
    return defenderIds.map(function (defenderId) {
      const value = getThreatOfKind(context.offense.byId[manId], context.defense.byId[defenderId], "rim", context.ratingContext);
      const apart = distanceBetween(context.floor.byId[manId], context.floor.byId[defenderId]);
      return value + getNoise(context, manId, defenderId, sd) + apart * config.BREAK_SWITCH_FEET_COST;
    });
  });
  const chosen = chooseAssignment(table, [], config.BREAK_SWITCH_THRESHOLD);
  const matchup = {};
  const changed = [];
  manIds.forEach(function (manId, i) {
    matchup[manId] = defenderIds[chosen[i]];
    if (chosen[i] !== i) {
      changed.push(manId);
    }
  });
  if (changed.length > 0) {
    context.matchup = matchup;
    // The log's record of who guards whom is the one the possession was played with.
    for (let i = context.log.events.length - 1; i >= 0; i--) {
      if (context.log.events[i].type === "possessionStart") {
        context.log.events[i].matchup = { ...matchup };
        break;
      }
    }
  }
  return changed;
}
