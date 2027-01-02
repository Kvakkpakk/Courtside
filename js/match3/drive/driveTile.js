import { DRIVE_TARGETS } from "../../../data/match/driveConfig.js";
import * as config from "../../../data/match3/driveAndKickConfig.js";
import { zoneOf } from "../movers/geometry.js";
import { getGeometry, composeNone } from "./drivePlan.js";
import { getDriveTargetChoices } from "./driveTarget.js";

// Rules (rule-inventory): DRV-01.
// The tile a drive is played to. The drive is valued at the zone's nearest free tile (one tile a zone is scored at); when it is played, the handler takes the tile of the zone, within
// DRIVE_TILE_CHOICE_HEXES of that one, where his defender ends farthest from him (by where the defender ends, by his speed), the shorter drive on a tie. A drive that is cut off at the nearest tile stays cut off there (no room to compare); a tile where it would be cut off is not taken.
export function chooseDriveTile(context, side, screen) {
  const zoneId = DRIVE_TARGETS[zoneOf(context.floor.byId[context.handlerId])][side];
  let best = null;
  for (const tile of getDriveTargetChoices(context, zoneId, config.DRIVE_TILE_CHOICE_HEXES)) {
    const geometry = getGeometry(context, side, screen, false, tile);
    if (geometry.stopped) {
      if (best === null) {
        return tile;
      }
      continue;
    }
    const plan = composeNone(context, geometry);
    if (best === null || plan.separation > best.room + 1e-9 || (Math.abs(plan.separation - best.room) <= 1e-9 && plan.seconds < best.seconds)) {
      best = { tile, room: plan.separation, seconds: plan.seconds };
    }
  }
  return best.tile;
}
