import { getHexKey, pointToHex } from "../hex/hexGrid.js";
import { getZonesInReach } from "../hex/zoneTiles.js";
import { getFreePlacesByKind } from "./placesIn.js";
import { HELP_REACTION_SECONDS } from "../../../data/match3/driveAndKickConfig.js";
import * as config from "../../../data/match3/offBeatConfig.js";
import * as denyConfig from "../../../data/match3/denyConfig.js";
import { distanceBetween, distanceToRim, stepToward, zoneOf } from "../movers/geometry.js";
import { getReachInSeconds, getSecondsToRun, getTopSpeedOf } from "../movers/moverSpeed.js";
import { getDefenderStance, getRunStart } from "../movers/moverModel.js";
import { getStanceShell } from "../flow/floorReaders.js";

// The pieces of a man's move off the ball that the off-ball beat (plays/offBeat.js) and the handoff (plays/handoff.js) share: the places he could step to, his defender following him, and how the step goes.

// The places a man could step to: each zone within OFF_BEAT_REACH_HEXES hexes of him, except his own, the one he came from and those a teammate stands in, with the free tile of the zone nearest
// its centre. One place a zone: a zone's value is the zone's; his defender's following shows what the exact tile gives.
export function getCandidatePlaces(context, moverId) {
  const floor = context.floor;
  const home = pointToHex(floor.byId[moverId]);
  const fromZone = zoneOf(floor.byId[moverId]);
  const occupied = new Set(floor.movers.map(function (m) { return getHexKey(pointToHex(m)); }));
  const teammateZones = floor.movers.filter(function (m) { return m.side === "offense" && m.id !== moverId; }).map(function (m) { return zoneOf(m); });
  const places = [];
  for (const zone of getZonesInReach(fromZone, config.OFF_BEAT_REACH_HEXES)) {
    if (zone === fromZone || zone === context.cameFrom[moverId] || teammateZones.includes(zone)) {
      continue;
    }
    // One place for each kind of shot the zone holds (a corner's cell holds a three and a two), the free tile of that kind nearest the centre.
    for (const place of getFreePlacesByKind(zone, occupied, home, config.OFF_BEAT_REACH_HEXES)) {
      places.push(place);
    }
  }
  return places;
}

// The defender of man `manId` as he follows him to `place`: he aims again every second at his stance against the man (the carry's rule), after `delay` seconds; with a `first` stop he runs to that
// tile first (round a screener, over or under).
export function makeFollow(context, manId, place, delay, seconds, shell = getStanceShell(context, manId), first = null, defenderId = context.matchup[manId]) {
  const aim = function (point) { return getDefenderStance(point, false, shell); };
  return { id: defenderId, kind: "rotate", to: aim(place), delay, minSeconds: seconds, follow: { manId, manTo: place, aim }, ...(first === null ? {} : { first }) };
}

// How a step to `place` goes: the seconds the man needs, his defender's following (the carry's rule: he aims again at the stance against the man, every second), the seconds his defender is
// held back (the wait for a screen to be set; his reaction; the back door behind a denier; the cutter card's and the screen's feet at his own speed), and where he ends by his speed for the value (his stance against the place, as far as he gets).
export function getStepPlan(context, moverId, place, heldFeet, startDelay, shell = getStanceShell(context, moverId), first = null) {
  const floor = context.floor;
  const defenderId = context.matchup[moverId];
  const defender = context.defense.byId[defenderId];
  const seconds = getSecondsToRun(context.offense.byId[moverId], distanceBetween(floor.byId[moverId], place), true, context.ratingContext, getRunStart(floor.byId[moverId], place));
  const backdoor = context.denying !== undefined && context.denying[defenderId] === true && distanceToRim(place) < distanceToRim(floor.byId[moverId]);
  const held = heldFeet / getTopSpeedOf(defender, context.ratingContext);
  const delay = startDelay + HELP_REACTION_SECONDS + (backdoor ? denyConfig.DENY_BACKDOOR_DELAY_SECONDS : 0) + held;
  const follow = makeFollow(context, moverId, place, delay, seconds, shell, first);
  const reach = getReachInSeconds(defender, Math.max(0, seconds - delay), false, context.ratingContext);
  const toFirst = first === null ? 0 : distanceBetween(floor.byId[defenderId], first);
  const end = first === null || reach > toFirst ? stepToward(first === null ? floor.byId[defenderId] : first, follow.to, reach - toFirst) : stepToward(floor.byId[defenderId], first, reach);
  return { seconds, follow, end };
}
