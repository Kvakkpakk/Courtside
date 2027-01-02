import { rollChance } from "../core/rolls.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { getRating } from "../core/ratings.js";
import { RATING_MIN, RATING_MAX } from "../core/statRegistry.js";
import { planChoreography, applyChoreography, writeChoreography } from "../movers/choreography.js";
import { snapshotFloor } from "../movers/moverModel.js";
import { getBoardProfile } from "../rebound/boardRating.js";
import { addFrame, pushEvent } from "../events/eventWriter.js";
import { FREE_THROW_CHANCE } from "../../../data/match/outcomeConfig.js";
import * as config from "../../../data/match3/shootingFoulConfig.js";

// Rules (rule-inventory): OUT-15.
// The free throws (POS-32; docs/planned/flow-plan.md "Fouls, step A"). Dead time: no units. The ten take the lane places first, so a miss on the last throw is a real rebound.

// The chance a free throw goes in, from his own free throw stat (the stat moves with fatigue like any skill).
export function getFreeThrowChance(player, ratingContext) {
  const touch = (getRating(player, "freeThrow", ratingContext) - RATING_MIN) / (RATING_MAX - RATING_MIN);
  return FREE_THROW_CHANCE.atMinRating + (FREE_THROW_CHANCE.atMaxRating - FREE_THROW_CHANCE.atMinRating) * touch;
}

function byBoards(players, offensive, ratingContext) {
  return players.slice().sort(function (a, b) { return getBoardProfile(b, offensive, ratingContext).power - getBoardProfile(a, offensive, ratingContext).power || a.id - b.id; });
}

// Where each of the ten stands: { id: point }.
export function getFreeThrowPlaces(context, shooterId) {
  const rc = context.ratingContext;
  const places = {};
  places[shooterId] = { ...config.FREE_THROW_SHOOTER_SPOT };
  const defenders = byBoards(context.defense.players, false, rc);
  const mates = byBoards(context.offense.players.filter(function (player) { return player.id !== shooterId; }), true, rc);
  const put = function (list, spots) { spots.forEach(function (spot, index) { places[list[index].id] = { ...spot }; }); };
  put(defenders, config.FREE_THROW_LOW_DEFENCE);
  put(mates, config.FREE_THROW_LANE_OFFENCE);
  put(defenders.slice(2), config.FREE_THROW_THIRD_SPACE_DEFENCE);
  put(defenders.slice(3), config.FREE_THROW_ARC_DEFENCE);
  put(mates.slice(2), config.FREE_THROW_BEHIND_OFFENCE);
  return places;
}

// Everyone walks to his place (an honest plan from where he stands), the ball goes to the shooter.
function lineUp(context, helpers, shooterId) {
  const places = getFreeThrowPlaces(context, shooterId);
  const intentions = Object.keys(places).map(Number).map(function (id) { return { id, kind: "relocate", to: places[id] }; });
  const plan = planChoreography(context, intentions);
  const event = pushEvent(helpers.log, "freeThrowSetup", shooterId, {});
  event.moves = writeChoreography(helpers.log, plan);
  applyChoreography(context.floor, plan);
  context.floor.ball.holder = shooterId;
  delete context.floor.ball.point;
  event.frameId = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
}

// The man who gets the ball back after a throw that is not the last: the first of his mates on the lane places, the one with the best hands on the boards.
export function getFreeThrowRetriever(context, shooterId) {
  return byBoards(context.offense.players.filter(function (player) { return player.id !== shooterId; }), true, context.ratingContext)[0].id;
}

// Shoots `attempts` throws. Returns { made, lastMade, results }.
export function runFreeThrows(context, helpers, shooterId, attempts, foulId) {
  lineUp(context, helpers, shooterId);
  const chance = getFreeThrowChance(context.offense.byId[shooterId], context.ratingContext);
  const results = [];
  for (let i = 0; i < attempts; i++) {
    context.step += 1;
    results.push(rollChance(context.seed, context.possession, ROLL_NAMES.FREE_THROW, shooterId, chance, context.step));
  }
  const made = results.filter(Boolean).length;
  const event = pushEvent(helpers.log, "freeThrows", shooterId, { attempts, made, results, chance: Math.round(chance * 1000) / 1000, foulId, retrieverId: getFreeThrowRetriever(context, shooterId) });
  event.frameId = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
  return { made, lastMade: results[results.length - 1], results };
}
