import { getBlockers } from "./block.js";
import { getShotOdds, SHOT_POINTS } from "./shotOdds.js";
import { getShootingFoulChance } from "../fouls/contact.js";
import { getMissChance } from "../fouls/refereeCalls.js";
import { getFreeThrowChance } from "../fouls/freeThrows.js";
import { FOULED_SHOT_MAKE_FACTOR } from "../../../data/match3/shootingFoulConfig.js";

// Rules (rule-inventory): POS-29, OUT-18.
// What a shot is worth in points, as the shooter reads it: the make chance times the points, less the chance it is blocked (plays/block.js) and plus the free throws of a called shooting
// foul (fouls/shootingFoul.js: contact, less the crew's miss; a flop is left out). A fouled shot goes in FOULED_SHOT_MAKE_FACTOR as often, and a made one is worth its points and one throw,
// a missed one the throws of its kind (two, three for a three). The rebound after a last missed throw is left out, as the value of a missed shot leaves its rebound out.
//   getShotWorth(chance, shooter, kind, situation, context) -> expected points
// situation: { defenderDistance, defender (player), defenders [{id, x, y, player}], place { x, y } }, as for getShotOdds; a situation without `place` or without defenders has no block.

export function getShotWorth(chance, shooter, kind, situation, context) {
  const points = SHOT_POINTS[kind];
  const rc = context.ratingContext;
  const blocked = situation.place === undefined ? 0 : getBlockers(context, shooter.id, kind, situation.defenderDistance, situation.defender, situation.defenders, situation.place).chance;
  const contact = getShootingFoulChance(kind, situation.defenderDistance, shooter, situation.defender, rc);
  const called = contact * (1 - getMissChance(situation.defender, kind, context.crew, rc));
  const made = chance * FOULED_SHOT_MAKE_FACTOR;
  const throwChance = getFreeThrowChance(shooter, rc);
  const fouled = made * (points + throwChance) + (1 - made) * (kind === "three" ? 3 : 2) * throwChance;
  return (1 - blocked) * ((1 - called) * chance * points + called * fouled);
}

// The same from the situation: the make chance is worked out (getShotOdds) and then valued.
export function getShotValue(shooter, kind, situation, context) {
  return getShotWorth(getShotOdds(shooter, kind, situation, context.ratingContext), shooter, kind, situation, context);
}
