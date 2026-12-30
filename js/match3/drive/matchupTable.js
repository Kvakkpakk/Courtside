import { getShotOdds, getShotKindAt, SHOT_POINTS } from "../plays/shotOdds.js";
import { SHOOT_OWN_OPEN_FEET } from "../../../data/match3/driveAndKickConfig.js";

// The matchup table (Ola, 26 Dec; docs/planned/basketball-logic.md section 9): what an offensive player's shot of a kind is worth against a defender, for any pair of the two
// squads, not only the pair on the floor now (a switch, a rotation or a cross-match asks about the others). It holds the rating part only: the shot with nobody near him, at
// SHOOT_OWN_OPEN_FEET, and no help behind the defender, so distance and help come from the situation. A pair is worked out the first time it is asked and kept for as long
// as the rating context object lives (a new object whenever morale, cold, fatigue or an injury moves a rating, as for the player profile), so a change in one player's
// context rebuilds only the pairs asked after it. The first reader is the help chain (drive/helpChain.js): a defender weighing which man is the bigger threat looks it up.
const held = new WeakMap();

function getPairs(ratingContext) {
  let pairs = held.get(ratingContext);
  if (pairs === undefined) {
    pairs = new Map();
    held.set(ratingContext, pairs);
  }
  return pairs;
}

// Expected points of the open shot of `kind` that offensive player `shooter` gets against defender `defender`.
export function getThreatOfKind(shooter, defender, kind, ratingContext) {
  const pairs = getPairs(ratingContext);
  const key = shooter.id + "|" + defender.id + "|" + kind;
  let value = pairs.get(key);
  if (value === undefined) {
    value = getShotOdds(shooter, kind, { defenderDistance: SHOOT_OWN_OPEN_FEET, defender, defenders: [], caught: true }, ratingContext) * SHOT_POINTS[kind];
    pairs.set(key, value);
  }
  return value;
}

// The most that shot can be worth against that defender at any distance: nobody within reach of it, so the openness is full whatever the defender's reach and the cards bring him
// nearer (SHOOT_OWN_OPEN_FEET is the rating part of the table, and a man left alone further off than that plus his reach can get more, 28 Dec). The ceiling of a kick-out.
const FULLY_OPEN_FEET = 99;
export function getFullyOpenThreatOfKind(shooter, defender, kind, ratingContext) {
  const pairs = getPairs(ratingContext);
  const key = shooter.id + "|" + defender.id + "|" + kind + "|open";
  let value = pairs.get(key);
  if (value === undefined) {
    value = getShotOdds(shooter, kind, { defenderDistance: FULLY_OPEN_FEET, defender, defenders: [], caught: true }, ratingContext) * SHOT_POINTS[kind];
    pairs.set(key, value);
  }
  return value;
}

// The same for the shot a man takes from where he stands now.
export function getThreat(context, shooterId, defenderId) {
  const kind = getShotKindAt(context.floor.byId[shooterId]);
  return getThreatOfKind(context.offense.byId[shooterId], context.defense.byId[defenderId], kind, context.ratingContext);
}
