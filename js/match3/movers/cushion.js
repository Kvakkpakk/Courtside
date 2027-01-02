import { getProfile } from "../core/playerProfile.js";
import { needsTurn } from "./moverModel.js";
import * as config from "../../../data/match3/moverConfig.js";

// Rules (rule-inventory): DEF-02.
// The extra feet a defender stands in front of his man because the man is running (`shell.cushionFeet` of getStanceShell, added in getDefenderStance). Three things set it:
//   the man's speed now (`speedShare`, 0 standing to 1 at full speed): the cushion is proportional to it;
//   the two men's quickness: the defender's acceleration time over the man's, so a quick defender needs less and a slow one more (between CUSHION_QUICK_MIN and CUSHION_QUICK_MAX);
//   the turn: where the man will be after the defender's reaction (his place plus his run for CUSHION_REACTION_SECONDS) is behind or beside the defender's facing (needsTurn), the cushion is CUSHION_TURN_FACTOR times bigger.
// A man aiming straight at the defender and sliding round a tile beside him ends up beside or behind him, so it is no cheaper for him than any other way past.
export function getCushionFeet(context, manId) {
  const man = context.floor.byId[manId];
  return man === undefined ? 0 : getCushionOf(context, manId, man.speedShare || 0, man.heading);
}

// The same for a man who runs at `speedShare` toward `heading` (degrees), as the break's runners do from the start.
export function getCushionOf(context, manId, speedShare, heading) {
  const man = context.floor.byId[manId];
  const defender = context.floor.byId[context.matchup[manId]];
  if (man === undefined || defender === undefined || !(speedShare > 0)) {
    return 0;
  }
  const manSpeed = getProfile(context.offense.byId[manId], context.ratingContext).speed;
  const defenderSpeed = getProfile(context.defense.byId[context.matchup[manId]], context.ratingContext).speed;
  const quick = Math.min(config.CUSHION_QUICK_MAX, Math.max(config.CUSHION_QUICK_MIN, defenderSpeed.accel / manSpeed.accel));
  const run = speedShare * manSpeed.top * config.CUSHION_REACTION_SECONDS;
  const radians = (heading * Math.PI) / 180;
  const later = { x: man.x + Math.cos(radians) * run, y: man.y + Math.sin(radians) * run };
  const turn = needsTurn(defender, later) ? config.CUSHION_TURN_FACTOR : 1;
  return config.CUSHION_FEET_AT_FULL_SPEED * speedShare * quick * turn;
}
