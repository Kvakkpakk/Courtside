import { getPassChances, canLob } from "../drive/passing.js";
import { getShotKindAt } from "./shotOdds.js";
import { getShotValue } from "./shotWorth.js";
import { zoneOf } from "../movers/geometry.js";
import { getZoneCardValue } from "./zoneValue.js";

// What a catch at `place` is worth when his defender stands `separation` feet from him (the pass from the handler completed, then his shot).
export function getCatchValue(context, moverId, place, separation, defendersNow) {
  const mover = context.offense.byId[moverId];
  const defender = context.defense.byId[context.matchup[moverId]];
  const kind = getShotKindAt(place);
  const handler = context.offense.byId[context.handlerId];
  // What his card opens from where he stands (the zone table, plays/zoneValue.js) counts as a catch too: the pass is thrown to the man, and he plays from there.
  const card = getZoneCardValue(context, moverId, place);
  let best = 0;
  // The better of the regular pass and, to a man at the rim with the lob finisher card, a lob (the handler has the option).
  for (const asLob of canLob(context, moverId, place) ? [false, true] : [false]) {
    const { complete, lob } = getPassChances(context, handler, context.floor.byId[context.handlerId], place, defendersNow, moverId, asLob);
    best = Math.max(best, complete * getShotValue(mover, kind, { defenderDistance: Math.max(0, separation), defender, defenders: defendersNow, caught: true, place, zone: zoneOf(place), lob }, context));
    if (!asLob && card !== null) {
      best = Math.max(best, complete * card.value);
    }
  }
  return best;
}
