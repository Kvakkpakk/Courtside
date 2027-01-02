import { getSchemeRow } from "../core/schemeRow.js";
import { getDefenseEffect } from "../core/defenseCards.js";
import { rollChance } from "../core/rolls.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { getRating } from "../core/ratings.js";
import { MIN_RATING, MAX_RATING } from "../../../data/player/playerConfig.js";
import { TURNOVER_STEAL_SHARE } from "../../../data/match/outcomeConfig.js";
import { RATING_REFERENCE } from "../../../data/match3/defensePressureConfig.js";
import * as config from "../../../data/match3/dribbleActionConfig.js";
import { snapshotFloor } from "../movers/moverModel.js";
import { addFrame, pushEvent } from "../events/eventWriter.js";
import { planChoreography, applyChoreography, writeChoreography } from "../movers/choreography.js";
import * as timeConfig from "../../../data/match3/timeConfig.js";
import { toSeconds } from "../core/clock.js";

// Rules (rule-inventory): POS-17.
// The ball lost on a dribble (here, not in plays/dribbleAction.js, so the drive can use it too: plays/ imports drive/, not the other way round).
// The chance that the dribbling action loses the ball: the play's base, higher for a loose handle and for a defender with quick hands.
export function getBallLossChance(handler, defender, base, rc) {
  const handling = Math.min(1, Math.max(0, (getRating(handler, "ballHandling", rc) - MIN_RATING) / (MAX_RATING - MIN_RATING)));
  const hands = getRating(defender, "hands", rc) / RATING_REFERENCE * (1 + getDefenseEffect(defender, "ballHawk", "stealMultiplier"));
  return Math.min(config.LOSS_CAP, base * (config.BALL_HANDLING_BASE - handling) * hands);
}

// The steal on the ball: the ball is in the defender's hands at `stop`, the turnover names him.
function writeSteal(context, helpers, defender, loserId, stop) {
  const floor = context.floor;
  const lost = pushEvent(helpers.log, "turnover", loserId, { cause: "stolen", stealerId: defender.id });
  const run = planChoreography(context, [{ id: defender.id, kind: "steal", to: stop, minSeconds: toSeconds(timeConfig.MIN_ACTION_UNITS) }]);
  lost.moves = writeChoreography(helpers.log, run);
  applyChoreography(floor, run);
  floor.ball.holder = defender.id;
  lost.frameId = addFrame(helpers.log, snapshotFloor(floor, helpers.log.attackDir));
}

// Rolls the loss. Lost: a steal by his defender (TURNOVER_STEAL_SHARE, POS-36) or a dribble lost, written as a turnover; returns the end of the possession. Kept: returns null.
export function loseBall(context, helpers, handler, defender, chance) {
  context.step += 1;
  if (!rollChance(context.seed, context.possession, ROLL_NAMES.DRIBBLE_TURNOVER, handler.id, chance * getSchemeRow(context).turnoverScale, context.step)) {
    return null;
  }
  const at = { x: context.floor.byId[handler.id].x, y: context.floor.byId[handler.id].y };
  context.step += 1;
  if (rollChance(context.seed, context.possession, ROLL_NAMES.DRIBBLE_STEAL, defender.id, TURNOVER_STEAL_SHARE, context.step)) {
    writeSteal(context, helpers, defender, handler.id, at);
  } else {
    const lost = pushEvent(helpers.log, "turnover", handler.id, { cause: "dribbleLost", stealerId: null });
    context.floor.ball.holder = null;
    context.floor.ball.point = at;
    lost.frameId = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
  }
  return { end: "turnover", points: 0 };
}
