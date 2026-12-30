import { getPassChances, canLob } from "../drive/passing.js";
import { getShotOdds, getShotKindAt, SHOT_POINTS } from "./shotOdds.js";
import { zoneOf } from "../movers/geometry.js";

// What a catch at `place` is worth when his defender stands `separation` feet from him (the pass from the handler completed, then his shot).
export function getCatchValue(context, moverId, place, separation, defendersNow) {
  const rc = context.ratingContext;
  const mover = context.offense.byId[moverId];
  const defender = context.defense.byId[context.matchup[moverId]];
  const kind = getShotKindAt(place);
  const handler = context.offense.byId[context.handlerId];
  // The better of the regular pass and, to a man at the rim with the lob finisher card, a lob (the handler has the option, 27 Dec).
  let best = 0;
  for (const asLob of canLob(context, moverId, place) ? [false, true] : [false]) {
    const { complete, lob } = getPassChances(context, handler, context.floor.byId[context.handlerId], place, defendersNow, moverId, asLob);
    best = Math.max(best, complete * getShotOdds(mover, kind, { defenderDistance: Math.max(0, separation), defender, defenders: defendersNow, caught: true, zone: zoneOf(place), lob }, rc) * SHOT_POINTS[kind]);
  }
  return best;
}
