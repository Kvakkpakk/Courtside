import { createSettling } from "../flow/settling.js";
import { readRules } from "../core/rulesRecord.js";
import { createClock, canStart, resetShotClock, keepShotClock, getSecond } from "../core/clock.js";
import { snapshotFloor } from "../movers/moverModel.js";
import { getHandlerId, makeSetFloor } from "./startFloor.js";
import { createEventLog, setPossession, addFrame, pushEvent } from "../events/eventWriter.js";
import { pickAndResolve } from "../plays/pickPlay.js";
import { registerAllPlays } from "../plays/allPlays.js";
import { getPlay } from "../plays/playRegistry.js";
import { USUAL_CREW } from "../fouls/refereeCalls.js";
import { createFoulState } from "../fouls/foulState.js";
import { ATTACK_DIRECTION } from "../../../data/match3/courtGeometryConfig.js";

// The vertical slice: one half-court possession from the set to the end, through the clock, the movers, the plays registry and the event writer.
// It takes plain data, so Node and the browser run it the same way, and it imports nothing from js/match/.
//
// setup: { seed, possession, team: "home" | "away", rules?, clock?, ratingContext?,
//          offense: { players, assignment (ids in slot order), zoneOf { id: zoneId }, setId, crashing? (the coach's level, outcomeConfig CRASHING_LEVELS) },
//          defense: { players, pushing? (the coach's level, outcomeConfig PUSHING_LEVELS) },
//          matchup { offenseId: defenderId }, handlerId?,
//          floor? (the floor of the possession before: an offensive rebound continues from where everyone stands, with handlerId the rebounder, the shot clock at
//                  shotClockAfterOffensiveRebound and no set; docs/planned/flow-plan.md),
//          how? (the start event's `how`), advance? (a function (context, setup) run after the start and before the first action: the way up the court, flow/advance.js) }
// Returns { log: { events, frames }, end, points, units, clock, floor (where everyone stands at the end, in this possession's frame) }.
// The possession as it stands at its start: the clock, the log with its start event and first frame, the floor, and the context
// the plays read. runSlicePossession goes on from here; a check can put the figures where a scenario needs them and call a play's own function on the context.
export function createPossessionContext(setup) {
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

  const continued = setup.floor !== undefined;
  const handlerId = getHandlerId(setup, rc);
  const floor = continued ? setup.floor : makeSetFloor(setup, handlerId);
  // A jump ball starts with the ball in the air at a point (setup.ballPoint), nobody holds it.
  if (setup.ballPoint === undefined) {
    floor.ball.holder = handlerId;
    delete floor.ball.point;
  } else {
    floor.ball.holder = null;
    floor.ball.point = { x: setup.ballPoint.x, y: setup.ballPoint.y };
  }

  const how = setup.how !== undefined ? setup.how : continued ? "offensiveRebound" : "setPlay";
  resetShotClock(clock, how === "offensiveRebound");
  if (setup.shotClock !== undefined) {
    keepShotClock(clock, setup.shotClock);
  }
  const startSecond = getSecond(clock);
  const start = pushEvent(log, "possessionStart", handlerId, { how, setId: continued ? undefined : setup.offense.setId, matchup: { ...setup.matchup }, shotClock: clock.shotClock });
  start.frameId = addFrame(log, snapshotFloor(floor, log.attackDir));

  const context = {
    seed: setup.seed, door: setup.door, possession: setup.possession, step: 0, clock, log, floor, ratingContext: rc,
    offense: { players: setup.offense.players, bench: setup.offense.bench, settings: setup.offense.settings, byId: offenseById, assignment: setup.offense.assignment, crashing: setup.offense.crashing },
    defense: { players: setup.defense.players, bench: setup.defense.bench, byId: defenseById, pushing: setup.defense.pushing, scheme: setup.defense.scheme },
    matchup: setup.matchup, handlerId, caught: false, crew: setup.crew || USUAL_CREW, foulFloor: readRules(setup.rules).foulFloor, fouls: setup.fouls || createFoulState(readRules(setup.rules).personalFoulLimit), changes: [], injuries: [], surprised: setup.surprised || [],
  };

  context.settle = createSettling(context);
  return { context, log, clock, floor, startSecond };
}

export function runSlicePossession(setup) {
  const { context, log, clock, floor, startSecond } = createPossessionContext(setup);

  // A prompt thrown from inside the possession carries the possession's log so far (flow/humanGame.js shows what has been played up to the prompt).
  let result;
  try {
    // The way into the set may end the possession (the ball is lost on the way) or change who has the ball (the starter).
    const lostOnTheWay = setup.advance !== undefined && canStart(clock) ? setup.advance(context, setup) : undefined;

    result = lostOnTheWay === undefined ? { end: "periodEnd", points: 0 } : lostOnTheWay;
    if (lostOnTheWay === undefined && canStart(clock)) {
      // `setup.firstPlay` ({ playId, optionId }): that play's own resolve is the first action when the play is allowed on this floor, so a rare play
      // is run on nearly every possession instead of waiting for the pick to choose it; the rest of the possession is the usual one.
      const forced = setup.firstPlay === undefined ? null : getPlay(setup.firstPlay.playId);
      result = forced !== null && forced.requires(context) ? forced.resolve(context, setup.firstPlay.optionId, { log, clock }) : pickAndResolve(context, { log, clock });
    }
  } catch (error) {
    if (error !== null && typeof error === "object" && error.prompt !== undefined) {
      error.possessionLog = log;
    }
    throw error;
  }
  pushEvent(log, "possessionEnd", context.handlerId, { how: result.end, points: result.points, units: getSecond(clock) - startSecond, onFloor: floor.movers.map(function (mover) { return mover.id; }) });
  return { log, changes: context.changes, injuries: context.injuries, end: result.end, points: result.points, units: getSecond(clock) - startSecond, choice: result.choice, seen: result.seen, clock, floor };
}
