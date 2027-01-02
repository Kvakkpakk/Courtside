import { roll } from "../core/rolls.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { getRating } from "../core/ratings.js";
import { getDefenseEffect } from "../core/defenseCards.js";
import { distanceBetween } from "../movers/geometry.js";
import { hasStat } from "../core/statRegistry.js";
import { getStatValue } from "../../generation/size.js";
import * as config from "../../../data/match3/blockConfig.js";

// Rules (rule-inventory): OUT-18, POS-29.
// The block (data/match3/blockConfig.js): every defender within reach of the shooter has a chance, the chances are combined into the chance the shot is blocked, and the blocker is picked by his
// own chance. The shooter's own defender is as far off as the shot's `open` says (his separation counts), the others as far as they stand.

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

// A defender's block rating: the block stat and vertical through the rating accessor, height and wingspan as the size ratings; a part he has no value for leaves the others to count.
export function getBlockRating(player, ratingContext) {
  let total = 0;
  let weights = 0;
  for (const [name, weight] of Object.entries(config.BLOCK_STAT_WEIGHTS)) {
    const value = hasStat(name) ? getRating(player, name, ratingContext) : getStatValue(player, name);
    if (value !== undefined) {
      total += value * weight;
      weights += weight;
    }
  }
  return weights === 0 ? config.BLOCK_REFERENCE_RATING : total / weights;
}

// { chance, blockers: [{ id, chance }] } for a shot of `kind` by `shooterId` against `defenderPlayer` at `open` feet; `defenders` are [{ id, x, y, player }] as they stand.
// `at` (optional) is where he shoots from when that is not where he stands (a value for a shot he has not taken yet).
export function getBlockers(context, shooterId, kind, open, defenderPlayer, defenders, at = context.floor.byId[shooterId]) {
  const shooterPoint = at;
  let none = 1;
  const blockers = [];
  for (const entry of defenders) {
    const distance = entry.player.id === defenderPlayer.id ? open : distanceBetween(entry, shooterPoint);
    const closeness = 1 - distance / config.BLOCK_REACH_FEET[kind];
    if (closeness <= 0) {
      continue;
    }
    const factor = clamp(getBlockRating(entry.player, context.ratingContext) / config.BLOCK_REFERENCE_RATING, config.BLOCK_MIN_FACTOR, config.BLOCK_MAX_FACTOR);
    const own = config.BLOCK_CHANCE[kind] * closeness * factor * (1 + getDefenseEffect(entry.player, "rimAnchor", "blockMultiplier"));
    none *= 1 - own;
    blockers.push({ id: entry.player.id, chance: own });
  }
  return { chance: 1 - none, blockers };
}

// Who got the block, picked by each defender's own chance (a named roll, so it does not disturb any other).
export function pickBlocker(context, shooterId, blockers) {
  const total = blockers.reduce(function (sum, entry) { return sum + entry.chance; }, 0);
  let draw = roll(context.seed, context.possession, ROLL_NAMES.SHOT_BLOCKER, shooterId, context.step) * total;
  for (const entry of blockers) {
    draw -= entry.chance;
    if (draw <= 0) {
      return entry.id;
    }
  }
  return blockers[blockers.length - 1].id;
}
