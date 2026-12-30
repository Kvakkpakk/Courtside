import { rollChance } from "../core/rolls.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { pushEvent } from "../events/eventWriter.js";
import { runRebound } from "../rebound/runRebound.js";
import { FOUL_LEVELS } from "../../../data/match/foulHardnessConfig.js";
import { SHOT_POINTS } from "../plays/shotOdds.js";
import { getShootingFoulChance } from "./contact.js";
import { rollMissed, getCalledFoul, rollFlop } from "./refereeCalls.js";
import { addFoul, markOut, staysOn } from "./foulState.js";
import { makeForcedChange } from "../flow/substitutions.js";
import { runFreeThrows } from "./freeThrows.js";
import { maybeInjure } from "./injuries.js";
import { TEAM_FOUL_BONUS } from "../../../data/match/gameConfig.js";

// Rules (rule-inventory): OUT-14, POS-30.
// The shooting foul from contact (docs/planned/flow-plan.md "Fouls, step A"): contact is rolled from the real feet between the shooter and the man who contests him; the crew sees it
// or not; the level is rolled and judged; the throws follow.

// Rolls contact on a shot. Returns null (no contact), { missed: true } (contact, no call, the play goes on) or { level, trueLevel } (the foul is called).
export function rollShootingFoul(context, shooter, kind, feet, defender) {
  context.step += 1;
  const chance = getShootingFoulChance(kind, feet, shooter, defender, context.ratingContext);
  if (!rollChance(context.seed, context.possession, ROLL_NAMES.SHOT_CONTACT, shooter.id, chance, context.step)) {
    // No contact: he may sell it (a flop), and a crew that falls for it calls an ordinary foul on the defender.
    return rollFlop(context, shooter, kind, context.crew) ? { level: 0, trueLevel: 0, flopped: true } : null;
  }
  if (rollMissed(context, defender, kind, context.crew)) {
    return { missed: true };
  }
  return getCalledFoul(context, defender, kind);
}

// The events of contact: `missedFoul`, or `foul` with both counts. Returns the foul event id (or null).
export function writeFoul(context, helpers, shot, foul) {
  const event = writeDefensiveFoul(context, helpers, { fouler: shot.defenderId, victim: shot.shooterId, cause: shot.kind }, foul);
  return event === null ? null : event.id;
}

// A foul by a defender on an offensive man, for any cause (fouls/playFouls.js uses it too): `missedFoul` when the crew did not call it, else `foul` with both counts; a man out of
// fouls or ejected is replaced at once. Returns the foul event (or null).
export function writeDefensiveFoul(context, helpers, what, foul) {
  const { log } = helpers;
  if (foul.missed) {
    pushEvent(log, "missedFoul", what.fouler, { victimId: what.victim, cause: what.cause, belowFloor: foul.belowFloor === true });
    return null;
  }
  const side = log.team === "home" ? "away" : "home";
  const counts = addFoul(context.fouls, what.fouler, side, false);
  const event = pushEvent(log, "foul", what.fouler, { victimId: what.victim, cause: what.cause, level: foul.level, trueLevel: foul.trueLevel, offensive: false, flopped: foul.flopped === true, personal: counts.personal, teamFouls: counts.team, bonus: counts.team >= TEAM_FOUL_BONUS });
  sendOffIfOut(context, helpers, what.fouler, counts.personal, foul.level);
  maybeInjure(context, helpers, what.victim, foul.level);
  return event;
}

// A man with the limit of fouls, or one whose foul the crew called flagrant and ejecting, is out and replaced at once (before the throws).
export function sendOffIfOut(context, helpers, id, personal, level) {
  const ejected = FOUL_LEVELS[level].ejects;
  if (!ejected && (personal < context.fouls.limit || staysOn(context.fouls, id))) {
    return;
  }
  const reason = ejected ? "ejected" : "foulOut";
  markOut(context.fouls, id, reason);
  makeForcedChange(context, helpers, id, reason);
}

// How many throws a called shooting foul gives: 2, 3 on a three, 1 after a made shot, plus the level's extra.
// The technical a man who stayed on after fouling out draws with each further foul: one free throw for the other team (written as a `technical` event). Returns the throws to add (0 or 1).
export function getTechnicalThrows(context, helpers, foulerId) {
  if (!staysOn(context.fouls, foulerId)) {
    return 0;
  }
  pushEvent(helpers.log, "technical", foulerId, { cause: "noPlayers" });
  return 1;
}

export function getThrowCount(shot, level) {
  return (shot.made ? 1 : shot.kind === "three" ? 3 : 2) + FOUL_LEVELS[level].extraFreeThrows;
}

// After a called shooting foul: the throws and what they end in. A flagrant foul keeps the ball with the offence; the last throw made is a made basket; the last missed is a rebound.
export function settleShootingFoul(context, helpers, shot) {
  const throws = runFreeThrows(context, helpers, shot.shooterId, getThrowCount(shot, shot.foul.level) + getTechnicalThrows(context, helpers, shot.defenderId), shot.foulId);
  return endAfterThrows(context, helpers, shot.foul.level, throws, shot.made ? SHOT_POINTS[shot.kind] : 0);
}

// What the possession ends in after free throws: a flagrant foul keeps the ball with the offence; the last throw made is a made basket; the last missed is a live rebound.
export function endAfterThrows(context, helpers, level, throws, shotPoints) {
  const points = shotPoints + throws.made;
  if (FOUL_LEVELS[level].keepsBall) {
    return { end: "keepBall", points };
  }
  if (throws.lastMade) {
    return { end: "made", points };
  }
  const rebound = runRebound(context, helpers, "freeThrow");
  if (rebound.ended !== undefined) {
    return { ...rebound.ended, points: rebound.ended.points + points };
  }
  return { end: rebound.offensive ? "offensiveRebound" : "defensiveRebound", points };
}
