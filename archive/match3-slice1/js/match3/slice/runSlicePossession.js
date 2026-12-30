import { readRules } from "../core/rulesRecord.js";
import { createClock, canStart, resetShotClock, getSecond } from "../core/clock.js";
import { getRating } from "../core/ratings.js";
import { createFloor, addAttacker, addDefender, snapshotFloor, separate } from "../movers/moverModel.js";
import { createEventLog, setPossession, addFrame, pushEvent } from "../events/eventWriter.js";
import { getAvailablePlays, getPlay } from "../plays/playRegistry.js";
import { registerAllPlays } from "../plays/allPlays.js";
import { pickOption } from "../plays/driveAndKick.js";
import { roll } from "../core/rolls.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { SLICE_HANDLER_ZONES } from "../../../data/match3/driveAndKickConfig.js";
import { ATTACK_DIRECTION } from "../../../data/match3/courtGeometryConfig.js";

// The vertical slice (25 Dec): one half-court possession from the set to the end, through the clock, the movers, the plays registry and the event writer.
// It takes plain data, so Node and the browser run it the same way, and it imports nothing from js/match/.
//
// setup: { seed, possession, team: "home" | "away", rules?, clock?, ratingContext?,
//          offense: { players, assignment (ids in slot order), zoneOf { id: zoneId }, setId },
//          defense: { players },
//          matchup { offenseId: defenderId }, handlerId? }
// Returns { log: { events, frames }, end, points, units, clock }.
export function runSlicePossession(setup) {
  registerAllPlays();
  const clock = setup.clock || createClock(readRules(setup.rules));
  const log = createEventLog(clock);
  setPossession(log, setup.possession, setup.team, ATTACK_DIRECTION[setup.team]);
  const rc = setup.ratingContext || {};

  const offenseById = {};
  for (const player of setup.offense.players) {
    offenseById[player.id] = player;
  }
  const defenseById = {};
  for (const player of setup.defense.players) {
    defenseById[player.id] = player;
  }

  const handlerId = setup.handlerId !== undefined ? setup.handlerId : setup.offense.players.reduce(function (best, player) {
    return getRating(player, "ballHandling", rc) > getRating(best, "ballHandling", rc) ? player : best;
  }).id;

  // The slice has one decision per possession, so where the handler stands decides what he can reach. The set puts the best handler at the top every time, which would
  // never show a drive to the rim; so the handler stands in a rolled zone from SLICE_HANDLER_ZONES and the man who held that zone takes the handler's place.
  const zoneOf = Object.assign({}, setup.offense.zoneOf);
  const pick = Math.min(SLICE_HANDLER_ZONES.length - 1, Math.floor(roll(setup.seed, setup.possession, ROLL_NAMES.START_ZONE, handlerId, 0) * SLICE_HANDLER_ZONES.length));
  const wanted = SLICE_HANDLER_ZONES[pick];
  const holder = Object.keys(zoneOf).find(function (id) { return zoneOf[id] === wanted; });
  if (holder !== undefined && Number(holder) !== handlerId) {
    zoneOf[holder] = zoneOf[handlerId];
  }
  zoneOf[handlerId] = wanted;

  const floor = createFloor();
  for (const id of setup.offense.assignment) {
    addAttacker(floor, id, zoneOf[id]);
  }
  for (const id of setup.offense.assignment) {
    addDefender(floor, setup.matchup[id], id, id === handlerId);
  }
  separate(floor);
  floor.ball.holder = handlerId;

  resetShotClock(clock, false);
  const startSecond = getSecond(clock);
  const start = pushEvent(log, "possessionStart", handlerId, { how: "setPlay", setId: setup.offense.setId, matchup: setup.matchup, shotClock: clock.shotClock });
  start.frameId = addFrame(log, snapshotFloor(floor, log.attackDir));

  const context = {
    seed: setup.seed, possession: setup.possession, step: 0, clock, log, floor, ratingContext: rc,
    offense: { players: setup.offense.players, byId: offenseById, zoneOf, assignment: setup.offense.assignment },
    defense: { players: setup.defense.players, byId: defenseById },
    matchup: setup.matchup, handlerId, caught: false,
  };

  let result = { end: "periodEnd", points: 0 };
  if (canStart(clock)) {
    // Every available play offers its options; the handler picks among all of them and the play that offered the pick resolves it.
    const list = [];
    for (const play of getAvailablePlays(context)) {
      for (const option of play.options(context)) {
        list.push({ ...option, playId: play.id });
      }
    }
    // With less shot clock than the action needs, the handler shoots (the forced shot).
    const allowed = list.filter(function (option) {
      return option.cost <= clock.shotClock;
    });
    const choice = pickOption(context, allowed.length > 0 ? allowed : list.filter(function (option) {
      return option.id === "shoot";
    }));
    result = getPlay(choice.playId).resolve(context, choice.id, { log, clock });
    result.choice = choice.id;
    result.seen = list.map(function (option) { return { id: option.id, value: option.value, stopped: option.detail === undefined ? undefined : option.detail.stopped }; });
  }
  pushEvent(log, "possessionEnd", handlerId, { how: result.end, points: result.points, units: getSecond(clock) - startSecond });
  return { log, end: result.end, points: result.points, units: getSecond(clock) - startSecond, choice: result.choice, seen: result.seen, clock };
}
