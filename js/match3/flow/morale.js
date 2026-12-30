import { clamp } from "../../shared/utils.js";
import { getCoachability } from "../rules/coachSettings.js";
import { MORALE_EVENTS, MORALE_KEEP_PER_POSSESSION, MORALE_TIMEOUT_CALM, ANNOYED_COACHABILITY } from "../../../data/match3/gameMoraleConfig.js";
import { GAME_MORALE_LIMIT, RESILIENCE_AT_ZERO, RESILIENCE_USUAL } from "../../../data/match3/ratingModifierConfig.js";
import { UNITS_PER_POSSESSION } from "../../../data/match3/energyConfig.js";
import { SHAKEN_POSSESSIONS } from "../../../data/match3/posterizerConfig.js";
import { pushGameEvent } from "./gameLog.js";

// Game morale in the game loop (docs/planned/flow-plan.md "Game morale"): after each possession the events move the morale of the men in them by the one table (data/match3/gameMoraleConfig.js),
// it settles toward 0 by the units played, a timeout calms a team, and the rating stack reads it from the rating context (energy.js). Pure bookkeeping on `state.gameMorale`.

function getMentalFactor(player) {
  return RESILIENCE_AT_ZERO - (player.resilienceMental === undefined ? RESILIENCE_USUAL : player.resilienceMental) / 100;
}

function move(state, id, amount) {
  const player = state.playersById[id];
  const scaled = amount < 0 && player !== undefined ? amount * getMentalFactor(player) : amount;
  state.gameMorale[id] = clamp((state.gameMorale[id] || 0) + scaled, -GAME_MORALE_LIMIT, GAME_MORALE_LIMIT);
}

function apply(state, floorIds, id, key) {
  const entry = MORALE_EVENTS[key];
  move(state, id, entry.self);
  if (entry.team !== 0) {
    for (const other of floorIds) {
      if (other !== id) {
        move(state, other, entry.team);
      }
    }
  }
}

function onFloorWith(state, id) {
  return ["home", "away"].map(function (side) { return state.teams[side].players.map(function (p) { return p.id; }); }).find(function (ids) { return ids.includes(id); }) || [];
}

// The key and the man of each event that is a play in the table. A turnover by a steal is the thief's steal too; a foul is the victim's `fouled` and the fouler's `foulCommitted`.
export function getMoraleMoves(event) {
  const moves = [];
  if (event.type === "shot") {
    if (event.made) {
      moves.push([event.actor, event.kind === "three" ? "madeThree" : "made"]);
      if (event.assistId !== null && event.assistId !== undefined) {
        moves.push([event.assistId, "assist"]);
      }
    }
    if (event.blockerId !== null && event.blockerId !== undefined) {
      moves.push([event.blockerId, "blockMade"], [event.actor, "blocked"]);
    }
    if (event.posterizerId !== null && event.posterizerId !== undefined) {
      moves.push([event.posterizerId, "posterizing"], [event.defenderId, "posterized"]);
    }
  } else if (event.type === "turnover") {
    moves.push([event.actor, "turnover"]);
    if (event.stealerId !== null && event.stealerId !== undefined) {
      moves.push([event.stealerId, "steal"]);
    }
  } else if (event.type === "foul" && event.victimId !== null && event.victimId !== undefined) {
    moves.push([event.victimId, "fouled"], [event.actor, "foulCommitted"]);
  }
  return moves;
}

// After a possession: its events move the morale (the floor each man stood with at the end of it), then it settles by the units played.
export function settleMorale(state, run) {
  for (const event of run.log.events) {
    for (const [id, key] of getMoraleMoves(event)) {
      apply(state, onFloorWith(state, id), id, key);
    }
  }
  // The shaken defenders (GAME-03, GAME-20): the units played run down every count, then a dunk over a man starts his again (it does not stack).
  for (const id of Object.keys(state.shaken)) {
    state.shaken[id] -= run.units;
    if (state.shaken[id] <= 0) {
      delete state.shaken[id];
    }
  }
  for (const event of run.log.events) {
    if (event.type === "shot" && event.posterizerId !== null && event.posterizerId !== undefined) {
      state.shaken[event.defenderId] = SHAKEN_POSSESSIONS * UNITS_PER_POSSESSION;
    }
  }
  const keep = Math.pow(MORALE_KEEP_PER_POSSESSION, run.units / UNITS_PER_POSSESSION);
  for (const id of Object.keys(state.gameMorale)) {
    state.gameMorale[id] *= keep;
  }
}

// A timeout calms the team (both sides, each by its own coach's Tactics).
export function calmTeam(state, side, tactics) {
  const share = clamp(MORALE_TIMEOUT_CALM * (0.6 + tactics / 100 * 0.8), 0, 0.9);
  for (const player of state.teams[side].players) {
    state.gameMorale[player.id] = (state.gameMorale[player.id] || 0) * (1 - share);
  }
}

// A starter who is stubborn or immovable and was sat for foul trouble is annoyed: an event for the season layer to read (GAME-22).
export function noteAnnoyed(log, team, side, player) {
  if (ANNOYED_COACHABILITY.includes(getCoachability(player).id)) {
    pushGameEvent(log, "annoyed", team, { actor: player.id, side, reason: "foulTrouble" });
  }
}
