import * as config from "../../data/match/inboundConfig.js";
import { normalizeRating, getStealFactor } from "./outcomes.js";
import { getTopSpeed } from "./race.js";

// The inbound: who throws it in, who the options are, what each is worth and what happens. The engine calls it at the start of a possession that begins
// with a dead ball (after a made basket; quarters 2 to 4). It only decides and values; possession.js applies it.

function scale(rating, amount) {
  return 1 + amount - normalizeRating(rating) * 2 * amount;
}

// The inbounder (the player with the best passing less part of his ball handling, who is not the best ball handler), the two receivers (the best ball
// handlers of the others) and the runner for a long pass (the fastest of the rest).
export function getInboundPlan(offense, afterTimeout = false) {
  const players = offense.players;
  const handling = function (player) {
    return player.ballHandling;
  };
  const bestHandler = players.reduce((best, player) => (handling(player) > handling(best) ? player : best));
  const others = players.filter((player) => player.id !== bestHandler.id);
  const inbounder = others.reduce(function (best, player) {
    const score = player.passing - config.INBOUND_HANDLING_SHARE * player.ballHandling;
    const bestScore = best.passing - config.INBOUND_HANDLING_SHARE * best.ballHandling;
    return score > bestScore ? player : best;
  });
  const rest = players.filter((player) => player.id !== inbounder.id).sort((a, b) => handling(b) - handling(a));
  const receivers = rest.slice(0, 2);
  const runners = rest.slice(2).sort((a, b) => getTopSpeed(b) - getTopSpeed(a));
  return { inbounderId: inbounder.id, receiverIds: receivers.map((player) => player.id), runnerId: runners.length > 0 ? runners[0].id : receivers[0].id, screenerId: receivers[1].id, afterTimeout };
}

// The chance of losing the ball on one option of the inbound, with this press.
export function getInboundTurnover(offense, defense, plan, optionId, receiverId, matchup, pressId) {
  const press = config.INBOUND_PRESS[pressId];
  const passer = offense.playersById[plan.inbounderId];
  const receiver = offense.playersById[receiverId];
  const lane = getStealFactor(matchup[receiverId], "passingLanes");
  const chance = press.turnover * config.INBOUND_OPTIONS[optionId].turnoverScale * scale(passer.passing, config.INBOUND_PASSER_SCALE) * scale(receiver.offBallIQ, config.INBOUND_RECEIVER_SCALE) * lane;
  return Math.min(0.6, chance);
}

// The three options with what each is worth: { id, receiverId, turnover, gain, carrySaved, value }.
export function getInboundOptions(offense, defense, plan, matchup, pressId) {
  const press = config.INBOUND_PRESS[pressId];
  const handlerId = plan.receiverIds[0];
  const targets = { safe: handlerId, quick: handlerId, long: plan.runnerId, screen: handlerId };
  // The screen for the handler (a set play, only after a timeout, when the team has drawn it up): the second receiver screens the first one's defender.
  return Object.keys(config.INBOUND_OPTIONS).filter((id) => config.INBOUND_OPTIONS[id].setPlay !== true || plan.afterTimeout).map(function (id) {
    const option = config.INBOUND_OPTIONS[id];
    const receiverId = targets[id];
    const turnover = getInboundTurnover(offense, defense, plan, id, receiverId, matchup, pressId);
    const gain = option.gainFeet * (config.INBOUND_OPEN_BASE + press.stretch);
    const value = (1 - turnover) * (gain * config.INBOUND_POINTS_PER_FOOT + option.carrySaved * config.INBOUND_POINTS_PER_CARRY) - turnover * config.INBOUND_TURNOVER_POINTS;
    return { id, receiverId, turnover, gain, carrySaved: option.carrySaved, value: value * config.INBOUND_VALUE_SCALE };
  });
}

// The coach's press level for this inbound (see inboundConfig.js): the level with the best value for the defense = minus the offense's best option with it,
// less the energy and the fouls it costs, plus a small bonus for the level his scheme plays, plus the noise of his read (noise: a number, drawn by the caller).
export function choosePress(offense, defense, plan, matchup, schemePress, noiseFor) {
  let best = null;
  for (const pressId of Object.keys(config.INBOUND_PRESS)) {
    const press = config.INBOUND_PRESS[pressId];
    const offenseValue = Math.max(...getInboundOptions(offense, defense, plan, matchup, pressId).map((option) => option.value)) / config.INBOUND_VALUE_SCALE;
    const cost = press.drain * config.PRESSERS[pressId] * config.PRESS_POINTS_PER_DRAIN + press.foul * config.PRESS_POINTS_PER_FOUL;
    const value = -offenseValue - cost + (pressId === schemePress ? config.SCHEME_PRESS_BONUS : 0) + noiseFor(pressId);
    if (best === null || value > best.value) {
      best = { pressId, value };
    }
  }
  return best.pressId;
}
