import * as config from "../../data/player/progressionConfig.js";
import { PROGRESSION_UNITS_PER_POSSESSION, STEAL_LANE_CAUSES } from "../../data/match3/readersConfig.js";
import { addUse, applyGameUse } from "./progression.js";

// Progression units from a match3 result (layer 5): the same uses as addGameUnits, read from the new events (actor and the named ids) and the floor units in the box.
export function addResultUnits(result, playersById) {
  const gained = {};
  const units = function (id) {
    if (gained[id] === undefined) {
      gained[id] = {};
    }
    return gained[id];
  };
  const has = function (id) { return id !== null && id !== undefined; };
  for (const id of Object.keys(result.box.players)) {
    const floor = result.box.players[id].units;
    if (floor > 0) {
      addUse(units(id), config.POSSESSION_USE, floor / PROGRESSION_UNITS_PER_POSSESSION);
    }
  }
  for (const event of result.log.events) {
    switch (event.type) {
      case "shot":
        addUse(units(event.actor), config.SHOT_USE[event.kind] || {}, 1);
        if (has(event.defenderId)) { addUse(units(event.defenderId), config.CONTEST_USE[event.kind] || {}, 1); }
        if (has(event.assistId)) { addUse(units(event.assistId), config.ASSIST_USE, 1); }
        if (event.blocked && has(event.blockerId)) { addUse(units(event.blockerId), config.BLOCK_USE, 1); }
        break;
      case "freeThrows":
        addUse(units(event.actor), config.FREE_THROW_USE, event.attempts);
        break;
      case "pass":
        addUse(units(event.actor), config.PASS_USE, 1);
        break;
      case "isolation":
        addUse(units(event.actor), config.ISOLATION_USE, 1);
        break;
      case "screen":
        addUse(units(event.handlerId), config.PICK_AND_ROLL_USE, 1);
        break;
      case "drive":
        addUse(units(event.actor), config.DRIVE_USE, 1);
        if (has(event.defenderId)) { addUse(units(event.defenderId), config.DRIVE_DEFENDER_USE, 1); }
        break;
      case "offBall":
        addUse(units(event.actor), config.OFF_BALL_USE, 1);
        if (has(event.defenderId)) { addUse(units(event.defenderId), config.OFF_BALL_DEFENDER_USE, 1); }
        break;
      case "rebound":
        addUse(units(event.actor), event.offensive ? config.OFFENSIVE_REBOUND_USE : config.DEFENSIVE_REBOUND_USE, 1);
        break;
      case "turnover":
        if (has(event.stealerId)) {
          addUse(units(event.stealerId), STEAL_LANE_CAUSES.includes(event.cause) ? config.STEAL_LANE_USE : config.STEAL_ON_BALL_USE, 1);
        }
        break;
      default:
        break;
    }
  }
  applyGameUse(gained, playersById);
  return gained;
}
