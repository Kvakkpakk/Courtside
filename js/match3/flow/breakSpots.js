import { getContestFeet } from "../movers/contestFeet.js";
import { toSeconds } from "../core/clock.js";
import { distanceBetween, stepToward, zoneOf } from "../movers/geometry.js";
import { getReachInSeconds, getSecondsToRun } from "../movers/moverSpeed.js";
import { getDefenderStance, getRunStart, needsTurn } from "../movers/moverModel.js";
import { getCushionOf } from "../movers/cushion.js";
import { HEX_WIDTH_FEET } from "../../../data/match3/hexConfig.js";
import { getStanceShell } from "./floorReaders.js";
import { getShotKindAt } from "../plays/shotOdds.js";
import { getShotValue } from "../plays/shotWorth.js";
import { getFreePlacesByKind } from "../plays/placesIn.js";
import { getPassUnits } from "../drive/passing.js";
import { pointToHex } from "../hex/hexGrid.js";
import { zones } from "../../../data/match/zones.js";
import { SHOOT_OWN_OPEN_FEET } from "../../../data/match3/driveAndKickConfig.js";
import * as config from "../../../data/match3/breakConfig.js";

// Rules (rule-inventory): GAME-09.
// The places of the fast break (flow/transition.js) and what a catch at each is worth. A runner may take any place on the floor (each zone has a place for each kind of shot it holds, the
// way the off-ball beat picks its places), priced with the shot worth the half court uses (block and foul in it), with every defender placed where he has got to by the time the ball
// arrives: the man's own defender goal-side of the place, each other defender goal-side of the place his own man is heading for (a man not yet placed heads for the rim).
// The hand-out is by arrival: of the runners still to place, the one who gets to his best place first keeps it, and the zone is taken (one man to a zone, as in the beat).

export function getSpotPoint(zoneId) {
  return { x: zones[zoneId].x, y: zones[zoneId].y };
}

export function getOffense(context) {
  return context.floor.movers.filter(function (mover) { return mover.side === "offense"; });
}

// The seconds before he starts: the two who lost the ball after a steal (nextStart.js) were watching it.
export function getReaction(context, defenderId) {
  return context.surprised.includes(defenderId) ? config.STEAL_REACTION_SECONDS : 0;
}

// Where a defender aims against a man at `point` (a function of the man's place, read again every second: the follow). While the man is still behind the half-court line the defender
// aims at a point inside the half on the line from the man to the basket (the first priority is to get into the defended half); once the man is in the half he aims at his stance against
// him, a cushion further off because the man is running (movers/cushion.js).
function makeBreakAim(shell, place, onBall) {
  const rim = zones.rim;
  const still = { ...shell, cushionFeet: 0 };
  return function (point) {
    if (point.y > config.BREAK_HALF_LINE_FEET) {
      const share = (point.y - config.BREAK_ENTRY_FEET) / (point.y - rim.y);
      return { x: point.x + (rim.x - point.x) * share, y: config.BREAK_ENTRY_FEET };
    }
    // The man who has got to his place stands there: the cushion goes when he stops.
    return getDefenderStance(point, onBall, distanceBetween(point, place) < HEX_WIDTH_FEET ? still : shell);
  };
}

// The stance shell of a man while he runs the break: his own, with the cushion of a man running at full speed toward `place`.
function getRunShell(context, manId, place) {
  const man = context.floor.byId[manId];
  const heading = (Math.atan2(place.y - man.y, place.x - man.x) * 180) / Math.PI;
  return { ...getStanceShell(context, manId), cushionFeet: getCushionOf(context, manId, 1, heading) };
}

// The break's follow of one defender: he runs toward the aim against his man, read again every second, after `delay` seconds and for at least `seconds`.
export function getBreakFollow(context, defenderId, manId, place, seconds, onBall) {
  const aim = makeBreakAim(getRunShell(context, manId, place), place, onBall);
  return { id: defenderId, kind: "run", to: aim(place), delay: getReaction(context, defenderId), minSeconds: Math.max(0.05, seconds - getReaction(context, defenderId)), follow: { manId, manTo: place, aim } };
}

// Where a defender is when the ball reaches a man at `place` (`manArrives` seconds after the break starts) and the shot is taken (`shotAt`): he has followed the man, aiming at where the man was
// BREAK_FOLLOW_LAG_SECONDS earlier, and then closes out to his stance against the man standing at `place`.
function getDefenderAt(context, defenderId, manId, place, manArrives, shotAt, onBall) {
  const rc = context.ratingContext;
  const mover = context.floor.byId[defenderId];
  const man = context.floor.byId[manId];
  const player = context.defense.byId[defenderId];
  const lag = Math.max(0, manArrives - config.BREAK_FOLLOW_LAG_SECONDS);
  const lagPoint = stepToward(man, place, getReachInSeconds(context.offense.byId[manId], lag, false, rc, getRunStart(man, place), false));
  const aimAt = makeBreakAim(getRunShell(context, manId, place), place, onBall)(lagPoint);
  const reaction = getReaction(context, defenderId);
  const first = stepToward(mover, aimAt, getReachInSeconds(player, Math.max(0, manArrives - reaction), needsTurn(mover, aimAt), rc, getRunStart(mover, aimAt)));
  return stepToward(first, getDefenderStance(place, onBall), getReachInSeconds(player, Math.max(0, shotAt - Math.max(manArrives, reaction)), false, rc));
}

// Every place a runner can take: the free tile nearest the centre of each zone for each kind of shot it holds. Nobody's tile is taken, the men all leave where they stand.
let placesCache = null;
function getBreakPlaces() {
  if (placesCache === null) {
    const home = pointToHex(getSpotPoint("top"));
    placesCache = [];
    for (const zone of Object.keys(zones)) {
      placesCache.push(...getFreePlacesByKind(zone, new Set(), home, Infinity));
    }
  }
  return placesCache;
}

// One runner at one place: his seconds, the seconds his defender needs, and what the shot is worth when he gets there. `passFrom` is where the pass goes from (null: he runs with the ball
// himself); `heading`: { manId: place } for the men already placed (or provisionally placed), which the other defenders run to stand goal-side of.
function getSpotValue(context, runnerId, place, passFrom, heading) {
  const rc = context.ratingContext;
  const runner = context.offense.byId[runnerId];
  const defenderId = context.matchup[runnerId];
  const seconds = getSecondsToRun(runner, distanceBetween(context.floor.byId[runnerId], place), false, rc, getRunStart(context.floor.byId[runnerId], place), passFrom === null);
  const arrives = Math.max(seconds, passFrom === null ? 0 : toSeconds(getPassUnits(passFrom, place)));
  const stance = getDefenderStance(place, true);
  const defenderSeconds = getReaction(context, defenderId) + getSecondsToRun(context.defense.byId[defenderId], distanceBetween(context.floor.byId[defenderId], stance), needsTurn(context.floor.byId[defenderId], stance), rc, getRunStart(context.floor.byId[defenderId], stance));
  // He catches and shoots: the defence keeps running for the gather and the release (config.SHOT_PREP_SECONDS), a closeout, not a race to be goal-side of a corner.
  const shotAt = arrives + config.SHOT_PREP_SECONDS;
  const manOf = {};
  for (const manId of Object.keys(context.matchup).map(Number)) {
    manOf[context.matchup[manId]] = manId;
  }
  // The man's own defender closes out on him; every other defender follows his own man to the place that man is heading for (a man not yet placed heads for the rim).
  const places = context.defense.players.map(function (player) {
    const mine = player.id === defenderId;
    const manId = manOf[player.id];
    const manPlace = mine ? place : heading[manId] || getSpotPoint("rim");
    const manArrives = mine ? arrives : getSecondsToRun(context.offense.byId[manId], distanceBetween(context.floor.byId[manId], manPlace), false, rc, getRunStart(context.floor.byId[manId], manPlace), false);
    const at = getDefenderAt(context, player.id, manId, manPlace, Math.min(manArrives, shotAt), shotAt, mine);
    return { x: at.x, y: at.y, player, id: player.id };
  });
  const near = places.find(function (entry) { return entry.id === defenderId; });
  const kind = getShotKindAt(place);
  const open = getContestFeet(near, place);
  const defender = context.defense.byId[defenderId];
  const value = getShotValue(runner, kind, { defenderDistance: open, defender, defenders: places, caught: passFrom !== null, place, zone: zoneOf(place) }, context);
  const alone = getShotValue(runner, kind, { defenderDistance: SHOOT_OWN_OPEN_FEET, defender, defenders: [], caught: passFrom !== null }, context);
  return { runnerId, spotId: zoneOf(place), spot: place, kind, seconds, arrives, lead: defenderSeconds - seconds, open, value, own: Math.max(value, alone), places };
}

// What the carrier himself is worth running to the rim with the ball.
export function getOwnRun(context, carrierId) {
  const rim = getBreakPlaces().find(function (place) { return zoneOf(place) === "rim"; });
  return getSpotValue(context, carrierId, rim, null, {});
}

// The runner's best place by value among the zones not taken, with the others heading where `heading` says.
function getBestPlace(context, runnerId, passFrom, heading, taken) {
  let best = null;
  for (const place of getBreakPlaces()) {
    if (!taken.has(zoneOf(place))) {
      const option = getSpotValue(context, runnerId, place, passFrom, heading);
      if (best === null || option.value > best.value) {
        best = option;
      }
    }
  }
  return best;
}

// The hand-out: a first pass puts every runner at the best place for himself (the others heading for the rim), so the defenders' runs are known; then the runner who gets to his best place first keeps
// it, the zone is taken, and the rest choose again with his place known. { runnerId: pick }.
export function handOutSpots(context, carrierId) {
  const from = { x: context.floor.byId[carrierId].x, y: context.floor.byId[carrierId].y };
  const left = getOffense(context).map(function (mover) { return mover.id; }).filter(function (id) { return id !== carrierId; });
  const heading = {};
  for (const id of left) {
    heading[id] = getBestPlace(context, id, from, {}, new Set()).spot;
  }
  const taken = new Set();
  const picks = {};
  while (left.length > 0) {
    let first = null;
    for (const id of left) {
      const best = getBestPlace(context, id, from, heading, taken);
      if (best !== null && (first === null || best.arrives < first.arrives)) {
        first = best;
      }
    }
    if (first === null) {
      break;
    }
    picks[first.runnerId] = first;
    heading[first.runnerId] = first.spot;
    taken.add(first.spotId);
    left.splice(left.indexOf(first.runnerId), 1);
  }
  return picks;
}
