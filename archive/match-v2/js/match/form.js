import * as config from "../../data/match/formConfig.js";
import * as coachLook from "../../data/player/coachLookConfig.js";
import { getResilienceFactor } from "../../data/match/foulHardnessConfig.js";

// Mental resilience (Ola): a bad play (being dunked on, a miss, a turnover) weighs less on a mentally resilient player and more on a fragile one. The game page gives the
// lookup of the players in the game (id -> mental resilience).
let resilienceOf = function () { return 50; };
export function setFormResilience(lookup) {
  resilienceOf = lookup;
}

// Form and expressions in a game (see data/match/formConfig.js). Everything is worked out from the list of events up to a point, so a replay or an
// undo gives the same faces, and the engine does not know about it: form does not touch the shot odds.

// The plays in one event: [{ playerId, kind, good }] with the kinds of FORM_GOOD / FORM_BAD / EXPRESSION_BY_EVENT.
function getPlays(event) {
  const plays = [];
  if (event.type === "shot") {
    const three = event.kind === "three";
    if (event.fouled === true && !event.blocked) {
      plays.push({ playerId: event.playerId, kind: "drawnFoul", good: true });
    }
    if (event.blocked) {
      plays.push({ playerId: event.playerId, kind: "blockedShot", good: false });
      if (event.blockerId !== null && event.blockerId !== undefined) {
        plays.push({ playerId: event.blockerId, kind: "block", good: true });
      }
    } else if (event.made) {
      plays.push({ playerId: event.playerId, kind: three ? "madeThree" : "madeShot", good: true });
      if (event.assistId !== null && event.assistId !== undefined) {
        plays.push({ playerId: event.assistId, kind: "assist", good: true });
      }
      if (event.posterized === true) {
        plays.push({ playerId: event.playerId, kind: "posterizer", good: true });
        plays.push({ playerId: event.defenderId, kind: "posterized", good: false });
      }
    } else {
      const fouled = event.fouled === true;
      const kind = three ? "missedThree" : "missedShot";
      plays.push({ playerId: event.playerId, kind, good: false, fouledMiss: fouled, goodLook: event.chance >= config.GOOD_LOOK_CHANCE });
    }
  } else if (event.type === "freeThrows") {
    plays.push({ playerId: event.playerId, kind: event.made === event.attempts ? "madeFreeThrows" : "missedFreeThrows", good: event.made === event.attempts });
  } else if (event.type === "turnover") {
    plays.push({ playerId: event.playerId, kind: "turnover", good: false });
    if (event.stealerId !== null && event.stealerId !== undefined) {
      plays.push({ playerId: event.stealerId, kind: "steal", good: true });
    }
  } else if (event.type === "rebound") {
    plays.push({ playerId: event.playerId, kind: event.offensive ? "offensiveRebound" : "defensiveRebound", good: true });
  } else if (event.type === "drive" && event.defenderId !== undefined) {
    // A drive that gets past the man is good for the handler and bad for his defender; one that is stopped is the other way round.
    if (event.stopped === true) {
      plays.push({ playerId: event.playerId, kind: "stoppedOnDrive", good: false });
      plays.push({ playerId: event.defenderId, kind: "stoppedDrive", good: true });
    } else if (event.beaten === true) {
      plays.push({ playerId: event.playerId, kind: "beatDefender", good: true });
      plays.push({ playerId: event.defenderId, kind: "beaten", good: false });
    }
  } else if (event.gain !== undefined && event.gain >= config.SEPARATION_MIN_FEET && event.defenderId !== undefined) {
    const value = Math.min(config.SEPARATION_FORM_MAX, event.gain * config.SEPARATION_FORM_PER_FOOT);
    plays.push({ playerId: event.playerId, kind: "createdSeparation", good: true, value });
    plays.push({ playerId: event.defenderId, kind: "gaveSeparation", good: false, value });
    if (event.type === "pickAndRoll" && event.screenerId !== undefined && event.screenerId !== null) {
      plays.push({ playerId: event.screenerId, kind: "setScreen", good: true, value: value * config.SCREENER_FORM_SHARE });
    }
  } else if (event.type === "gamble") {
    // A gamble that is not a steal is its own event: the defender who left his man and missed.
    plays.push({ playerId: event.defenderId, kind: "failedGamble", good: false });
  }
  return plays;
}

// The form of every player who has played, after the first eventCount events and at the given possession:
// { [playerId]: { form, streak, last: { kind, possession, fouledMiss, goodLook } | null } }.
export function getFormAt(events, eventCount, possession) {
  const players = {};
  for (let index = 0; index < eventCount && index < events.length; index++) {
    const event = events[index];
    for (const play of getPlays(event)) {
      const entry = players[play.playerId] || (players[play.playerId] = { form: 0, streak: 0, lastPossession: event.possession, last: null });
      entry.form *= Math.pow(config.FORM_DECAY_PER_POSSESSION, Math.max(0, event.possession - entry.lastPossession));
      entry.lastPossession = event.possession;
      const value = play.value !== undefined ? play.value : (play.good ? config.FORM_GOOD : config.FORM_BAD)[play.kind];
      const direction = play.good ? 1 : -1;
      if (value !== undefined) {
        if (Math.sign(entry.streak) === direction) {
          entry.streak += direction;
        } else {
          entry.streak = direction;
          if (Math.sign(entry.form) === -direction) {
            entry.form *= config.OPPOSITE_KEEP;
          }
        }
        const multiplier = Math.min(config.STREAK_MAX_MULTIPLIER, 1 + (Math.abs(entry.streak) - 1) * config.STREAK_BONUS);
        entry.form += direction * value * multiplier * (direction < 0 ? getResilienceFactor(resilienceOf(play.playerId)) : 1);
      }
      entry.last = { kind: play.kind, possession: event.possession, fouledMiss: play.fouledMiss === true, goodLook: play.goodLook === true };
    }
  }
  // A player who fouled out stays frustrated for the rest of the game; one who is made to do what he does not want shows it for a while (see annoyed events).
  for (let index = 0; index < eventCount && index < events.length; index++) {
    const event = events[index];
    if (event.type === "foulOut" || event.type === "annoyed") {
      const entry = players[event.playerId] || (players[event.playerId] = { form: 0, streak: 0, lastPossession: event.possession, last: null });
      if (event.type === "foulOut") {
        entry.fouledOut = true;
      } else {
        entry.annoyedAt = event.possession;
      }
    }
  }
  for (const entry of Object.values(players)) {
    entry.form *= Math.pow(config.FORM_DECAY_PER_POSSESSION, Math.max(0, possession - entry.lastPossession));
  }
  return players;
}

// The heat level (-2 to 2) of a form value.
export function getHeatLevel(form) {
  for (const rule of config.HEAT_LEVELS) {
    if (rule.atLeast !== undefined && form >= rule.atLeast) {
      return rule.level;
    }
    if (rule.atMost !== undefined && form <= rule.atMost) {
      return rule.level;
    }
  }
  return 0;
}

// The expression for a player now, or undefined to leave it to his own default: the play he just made or suffered, then gassed, then hot or cold.
export function getExpression(entry, energy, possession) {
  if (entry !== undefined && (entry.fouledOut === true || (entry.annoyedAt !== undefined && possession - entry.annoyedAt <= config.ANNOYED_POSSESSIONS))) {
    return "frustrated";
  }
  if (entry !== undefined && entry.last !== null && possession - entry.last.possession <= config.EXPRESSION_POSSESSIONS) {
    const last = entry.last;
    let kind = last.kind;
    if (kind === "missedThree" || kind === "missedShot") {
      kind = last.fouledMiss ? "fouledMiss" : last.goodLook ? "missedGoodLook" : "missedShot";
    }
    const expression = config.EXPRESSION_BY_EVENT[kind];
    if (expression !== undefined && expression !== "neutral") {
      return expression;
    }
  }
  if (energy !== undefined && energy < config.GASSED_ENERGY) {
    return "gassed";
  }
  const heat = entry === undefined ? 0 : getHeatLevel(entry.form);
  if (heat > 0) {
    return "hot";
  }
  if (heat < 0) {
    return "cold";
  }
  return undefined;
}

// The coach's expression (see coachLookConfig.js): frustrated for a few possessions after one of his players fouls out, intense just after his own timeout,
// otherwise undefined (his own default). Worked out from the events up to eventCount, like the players'.
export function getCoachExpression(events, eventCount, possession, teamKey) {
  let frustratedAt = -Infinity;
  let timeoutAt = -Infinity;
  for (let index = 0; index < eventCount && index < events.length; index++) {
    const event = events[index];
    if (event.type === "foulOut" && event.team === teamKey) {
      frustratedAt = event.possession;
    } else if (event.type === "timeout" && event.team === teamKey) {
      timeoutAt = event.possession;
    }
  }
  if (possession - frustratedAt <= coachLook.COACH_FRUSTRATED_POSSESSIONS) {
    return "frustrated";
  }
  if (possession - timeoutAt <= coachLook.COACH_TIMEOUT_POSSESSIONS) {
    return "intense";
  }
  return undefined;
}
