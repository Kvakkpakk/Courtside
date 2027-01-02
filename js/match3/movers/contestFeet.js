import { getOpenFeet } from "../hex/hexGrid.js";
import { getRim } from "./geometry.js";
import { CONTEST_BEHIND_FEET } from "../../../data/match3/contestConfig.js";

// Rules (rule-inventory): OUT-06.
// The gap a shot or a catch is contested over: the feet between the two men (hexes between them, hexGrid getOpenFeet) plus what the defender loses by not standing between
// the shooter and the rim. In front of him (on the line to the rim) nothing is added, beside him half of CONTEST_BEHIND_FEET, behind him all of it: a defender trailing
// a man round a screen does not contest like one who is set. Both arguments are anything with x and y; the defender first.
export function getContestFeet(defender, shooter) {
  return getOpenFeet(defender, shooter) + getSideFeet(defender, shooter);
}

// The feet alone that the defender's side adds (0 in front of the shooter, half of CONTEST_BEHIND_FEET beside, all of it behind): for a distance measured another way (the drive's finish).
export function getSideFeet(defender, shooter) {
  const rim = getRim();
  const toRim = { x: rim.x - shooter.x, y: rim.y - shooter.y };
  const toDefender = { x: defender.x - shooter.x, y: defender.y - shooter.y };
  const rimLength = Math.hypot(toRim.x, toRim.y);
  const defenderLength = Math.hypot(toDefender.x, toDefender.y);
  if (rimLength < 1e-6 || defenderLength < 1e-6) {
    return 0;
  }
  const cosine = (toRim.x * toDefender.x + toRim.y * toDefender.y) / (rimLength * defenderLength);
  return CONTEST_BEHIND_FEET * (1 - cosine) / 2;
}
