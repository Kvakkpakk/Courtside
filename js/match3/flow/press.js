import { roll, rollChance } from "../core/rolls.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { distanceBetween, stepToward } from "../movers/geometry.js";
import { getDenySpot } from "../movers/denySpot.js";
import { snapshotFloor } from "../movers/moverModel.js";
import { addFrame, pushEvent } from "../events/eventWriter.js";
import { schemes } from "../../../data/match/schemes.js";
import { rollSpotFoul, settleDefensiveFoul } from "../fouls/playFouls.js";
import * as config from "../../../data/match3/pressConfig.js";

// The press on the inbound (data/match3/pressConfig.js; rule-inventory INB-03, POS-40). The coach's level: the retreat, or the level his scheme plays when its value against the retreat
// (the possessions it wins, less the energy and the fouls it costs, plus the scheme's bonus, plus the noise of his read) is above 0. The level is a stance: where each defender stands
// (getPressStance); what it does to the pass comes from those places (drive/passing.js), not from a number.

function getValue(name) {
  const level = config.PRESS_LEVELS[name];
  return (level.turnover - config.PRESS_LEVELS.retreat.turnover) * config.PRESS_TURNOVER_POINTS - level.drain * level.pressers * config.PRESS_POINTS_PER_DRAIN - level.foul * config.PRESS_POINTS_PER_FOUL;
}

// The level this defence presses at. `scheme` is the id of the scheme in force.
export function choosePress(context, scheme) {
  const own = scheme !== undefined && schemes[scheme] !== undefined ? schemes[scheme].press : undefined;
  if (own === undefined || own === config.DEFAULT_PRESS) {
    return config.DEFAULT_PRESS;
  }
  const noise = (roll(context.seed, context.possession, ROLL_NAMES.PRESS_READ, 0, 0) - 0.5) * 2 * config.PRESS_NOISE_SD;
  return getValue(own) + config.PRESS_SCHEME_BONUS + noise > 0 ? own : config.DEFAULT_PRESS;
}

function toward(from, to, feet) {
  const length = distanceBetween(from, to);
  return length <= feet ? { x: to.x, y: to.y } : stepToward(from, to, feet);
}

// Where the defender of man `manId` stands at this level, or null (the usual stance). `places`: the spots of the offence's ten (flow/inboundRoles.js).
export function getPressStance(level, roles, places, manId) {
  const inbounder = places[roles.inbounderId];
  const receiver = manId === roles.handlerId || manId === roles.secondId;
  if (level === "ball" && manId === roles.handlerId) {
    return toward(places[manId], inbounder, config.PRESS_BALL_FEET);
  }
  if ((level === "deny" || level === "full") && receiver) {
    return getDenySpot(places[manId], inbounder);
  }
  if (level === "full" && manId === roles.inbounderId) {
    return toward(inbounder, places[roles.handlerId], config.PRESS_INBOUNDER_FEET);
  }
  if (level === "full") {
    return getDenySpot(places[manId], inbounder);
  }
  return null;
}

// A press foul on the first receiver (a reach or a hold while he gets open): the level's spot chance times the fouler's contact scale. Returns the end of the possession (the throws, or
// the same team keeps the ball) or null.
export function runPressFoul(context, helpers, level, roles) {
  const spot = config.PRESS_LEVELS[level].foulSpot;
  if (spot === null) {
    return null;
  }
  const fouler = context.defense.byId[context.matchup[roles.handlerId]];
  const foul = rollSpotFoul(context, fouler, spot, "reach", false);
  return foul === null ? null : settleDefensiveFoul(context, helpers, { fouler: fouler.id, victim: roles.handlerId, cause: "press" }, foul);
}

// The five seconds: the inbounder with no pass that completes often enough may run out of time. Returns { end: "turnover", points: 0 } (written as a turnover with no thief: a dead ball) or null.
export function runFiveSeconds(context, helpers, inbounderId, bestComplete) {
  if (bestComplete >= config.FIVE_SECOND_BELOW) {
    return null;
  }
  const chance = Math.min(1, (config.FIVE_SECOND_BELOW - bestComplete) / config.FIVE_SECOND_BELOW * config.FIVE_SECOND_SCALE);
  context.step += 1;
  if (!rollChance(context.seed, context.possession, ROLL_NAMES.FIVE_SECOND, inbounderId, chance, context.step)) {
    return null;
  }
  const lost = pushEvent(helpers.log, "turnover", inbounderId, { cause: "fiveSecond", stealerId: null });
  lost.frameId = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
  return { end: "turnover", points: 0 };
}
