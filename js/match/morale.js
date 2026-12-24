import * as config from "../../data/match/moraleConfig.js";
import { getResilienceFactor } from "../../data/match/foulHardnessConfig.js";
import { basketballAttributes, MIN_RATING } from "../../data/player/playerConfig.js";
import { clamp } from "../shared/utils.js";

// The two layers of morale in a game (data/match/moraleConfig.js): the player's general morale from his saved person, and the game morale, which moves with what
// happens in the game and is gone after it.

// The player as he plays at this morale: every rating but stamina moves by up to GENERAL_MAX_EFFECT and GAME_MAX_EFFECT. A bad game morale is softened by mental resilience.
export function getMoralePlayer(player, gameMorale) {
  const general = player.morale === undefined ? 0 : (player.morale - 50) / 50;
  let game = (gameMorale === undefined ? 0 : gameMorale) / config.GAME_MORALE_LIMIT;
  if (game < 0) {
    game *= getResilienceFactor(player.resilienceMental);
  }
  const factor = 1 + general * config.GENERAL_MAX_EFFECT + game * config.GAME_MAX_EFFECT;
  if (Math.abs(factor - 1) < 0.0005) {
    return player;
  }
  const copy = { ...player };
  for (const attribute of basketballAttributes) {
    if (attribute.name !== "stamina" && copy[attribute.name] !== undefined) {
      copy[attribute.name] = Math.max(MIN_RATING, copy[attribute.name] * factor);
    }
  }
  return copy;
}

export function moveGameMorale(side, id, amount) {
  // A bad moment (a dunk on him, a turnover) is felt less by a player with high mental resilience and more by one with low (the same factor as in the form view).
  if (amount < 0 && side.playersById !== undefined && side.playersById[id] !== undefined && side.playersById[id].resilienceMental !== undefined) {
    amount *= getResilienceFactor(side.playersById[id].resilienceMental);
  }
  side.gameMorale[id] = clamp((side.gameMorale[id] || 0) + amount, -config.GAME_MORALE_LIMIT, config.GAME_MORALE_LIMIT);
}

// An event of the game moves the morale of the people in it: a move for the player himself and a share for his teammates on the court.
export function applyEventMorale(side, id, key) {
  const entry = config.GAME_MORALE_EVENTS[key];
  moveGameMorale(side, id, entry.self);
  if (entry.team !== 0) {
    for (const other of side.lineup) {
      if (other !== id) {
        moveGameMorale(side, other, entry.team);
      }
    }
  }
}

export function settleGameMorale(side) {
  for (const id of Object.keys(side.gameMorale)) {
    side.gameMorale[id] *= config.GAME_MORALE_KEEP;
  }
}

export function calmTeam(side, coachSkill) {
  const share = clamp(config.TIMEOUT_CALM * (0.6 + coachSkill / 100 * 0.8), 0, 0.9);
  for (const id of Object.keys(side.gameMorale)) {
    side.gameMorale[id] *= 1 - share;
  }
}
