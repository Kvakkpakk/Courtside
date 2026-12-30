import { rollChance } from "../core/rolls.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { pushEvent, addFrame } from "../events/eventWriter.js";
import { snapshotFloor } from "../movers/moverModel.js";
import { FOUL_LEVELS } from "../../../data/match/foulHardnessConfig.js";
import { SPOT_FOUL_CHANCE } from "../../../data/match3/playFoulConfig.js";
import { getContactScale } from "./contact.js";
import { rollMissed, getCalledFoul } from "./refereeCalls.js";
import { addFoul } from "./foulState.js";
import { setBoardFoul } from "../rebound/boardFoulHook.js";
import { writeDefensiveFoul, endAfterThrows, sendOffIfOut, getTechnicalThrows } from "./shootingFoul.js";
import { runFreeThrows } from "./freeThrows.js";

// The fouls that are not shooting fouls (docs/planned/flow-plan.md "Gambles and the fouls they cause"; POS-33, POS-38, built/match.md 203): a reach-in or a hold after a missed gamble,
// a foul on the boards by either side, a charge on a stopped drive. The chance is the spot's times the fouler's contact scale for the cause; the crew may miss it.

// Rolls the foul at a spot ("reach", "lane", "charge", "boardsDefense", "boardsOffense") by `fouler` (a player). `cause` is the name the contact scale and the crew read ("reach", "lane",
// "charge", "boards"). Returns null (no foul), { missed: true } or { level, trueLevel } (an offensive foul is always level 0).
export function rollSpotFoul(context, fouler, spot, cause, offensive) {
  context.step += 1;
  const chance = Math.min(0.95, SPOT_FOUL_CHANCE[spot] * getContactScale(fouler, cause, context.ratingContext));
  if (!rollChance(context.seed, context.possession, ROLL_NAMES.SPOT_FOUL, fouler.id, chance, context.step)) {
    return null;
  }
  if (rollMissed(context, fouler, cause, context.crew)) {
    return { missed: true };
  }
  if (offensive) {
    return { level: 0, trueLevel: 0 };
  }
  return getCalledFoul(context, fouler, cause);
}

// A called defensive foul that is not a shooting foul does (built/match.md 198): in the bonus (the team's fifth foul of the period and after) or when it is flagrant the fouled man
// shoots free throws (two, plus a flagrant's extra) and the possession ends as free throws end it; otherwise `keepBall`: the same team keeps the ball with a dead-ball inbound
// and the shot clock it had (flow/runGame.js). Returns the end of the possession, or null when the crew did not call it (`missedFoul` is written and the play goes on).
export function settleDefensiveFoul(context, helpers, what, foul) {
  const event = writeDefensiveFoul(context, helpers, what, foul);
  if (event === null) {
    return null;
  }
  const technical = getTechnicalThrows(context, helpers, what.fouler);
  if (!event.bonus && !FOUL_LEVELS[foul.level].keepsBall) {
    // The technical's one throw is taken and the team keeps the ball.
    return { end: "keepBall", points: technical > 0 ? runFreeThrows(context, helpers, what.victim, technical, event.id).made : 0 };
  }
  const throws = runFreeThrows(context, helpers, what.victim, 2 + FOUL_LEVELS[foul.level].extraFreeThrows + technical, event.id);
  return endAfterThrows(context, helpers, foul.level, throws, 0);
}

// An offensive foul (a charge, a foul on the boards): it counts for the fouler as a personal foul and not as a team foul, and is a dead-ball turnover for his team (the other team
// inbounds from the sideline). Writes `missedFoul` and returns null when the crew did not call it. what: { fouler, victim, cause }; `fouler` is an offensive man's id.
export function settleOffensiveFoul(context, helpers, what, foul) {
  const { log } = helpers;
  if (foul.missed) {
    pushEvent(log, "missedFoul", what.fouler, { victimId: what.victim, cause: what.cause, belowFloor: foul.belowFloor === true });
    return null;
  }
  const counts = addFoul(context.fouls, what.fouler, log.team, true);
  pushEvent(log, "foul", what.fouler, { victimId: what.victim, cause: what.cause, level: 0, trueLevel: 0, offensive: true, personal: counts.personal, teamFouls: counts.team, bonus: false });
  const floor = context.floor;
  const lost = pushEvent(log, "turnover", what.fouler, { cause: "offensiveFoul", stealerId: null });
  floor.ball.holder = null;
  floor.ball.point = { x: floor.byId[what.fouler].x, y: floor.byId[what.fouler].y };
  lost.frameId = addFrame(log, snapshotFloor(floor, log.attackDir));
  sendOffIfOut(context, helpers, what.fouler, counts.personal, 0);
  return { end: "turnover", points: 0 };
}

// A stopped drive: the handler may run the defender over. Returns the end of the possession (an offensive foul is a dead-ball turnover) or null.
export function runChargeFoul(context, helpers, handler, defender) {
  const foul = rollSpotFoul(context, handler, "charge", "charge", true);
  return foul === null ? null : settleOffensiveFoul(context, helpers, { fouler: handler.id, victim: defender.id, cause: "charge" }, foul);
}

// A dribbling action: the defender on the ball may hand-check or reach in (30 Dec, Ola: B). It is the "reach" cause (his contact scale, the crew, the log line). Returns the end of the possession
// (a foul stop or throws) or null (no foul, or the crew did not call it).
export function runHandCheckFoul(context, helpers, defender, victimId) {
  const foul = rollSpotFoul(context, defender, "handCheck", "reach", false);
  return foul === null ? null : settleDefensiveFoul(context, helpers, { fouler: defender.id, victim: victimId, cause: "reach" }, foul);
}

// A man cuts or comes off a screen: the defender chasing him may hold or bump him (30 Dec, Ola: B). The "hold" cause (his contact scale, the crew, the log line). Returns the end of the
// possession (a foul stop or throws) or null.
export function runOffBallHoldFoul(context, helpers, defender, victimId) {
  const foul = rollSpotFoul(context, defender, "offBallHold", "hold", false);
  return foul === null ? null : settleDefensiveFoul(context, helpers, { fouler: defender.id, victim: victimId, cause: "hold" }, foul);
}

// An off-ball screen: the screener may move into the man he screens (an illegal screen, 27 Dec; the old foul spot `screen`). Returns the end of the possession (an offensive foul is a
// dead-ball turnover) or null.
export function runScreenFoul(context, helpers, screener, defender) {
  const foul = rollSpotFoul(context, screener, "screen", "screen", true);
  return foul === null ? null : settleOffensiveFoul(context, helpers, { fouler: screener.id, victim: defender.id, cause: "screen" }, foul);
}

// A foul on the boards before the ball is taken: a defender first, then an offensive man (`fouler` and `victim` are picked from the board weights by the caller). `pick(side)` returns
// the id of a man of that side on the board. Returns the end of the possession or null.
export function runBoardFoul(context, helpers, pick) {
  context.step += 1;
  const defender = context.defense.byId[pick("defense")];
  const offender = context.offense.byId[pick("offense")];
  const byDefense = rollSpotFoul(context, defender, "boardsDefense", "boards", false);
  if (byDefense !== null) {
    const ended = settleDefensiveFoul(context, helpers, { fouler: defender.id, victim: offender.id, cause: "boards" }, byDefense);
    if (ended !== null) {
      return ended;
    }
  }
  const byOffense = rollSpotFoul(context, offender, "boardsOffense", "boards", true);
  return byOffense === null ? null : settleOffensiveFoul(context, helpers, { fouler: offender.id, victim: defender.id, cause: "boards" }, byOffense);
}

setBoardFoul(runBoardFoul);
