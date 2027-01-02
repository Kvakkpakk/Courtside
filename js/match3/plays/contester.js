import { getContestFeet } from "../movers/contestFeet.js";
import { getShotOdds } from "./shotOdds.js";
import { getDefendersNow } from "../movers/defendersNow.js";
import { HELP_CONTEST_FEET } from "../../../data/match3/driveAndKickConfig.js";

// Rules (rule-inventory): OUT-06.
// Who contests a shot most: the man who alone leaves the shooter the lowest make chance. His own man always counts; any other defender counts when he is within
// HELP_CONTEST_FEET of the shooter by the contest distance (the side counted: a man behind him is farther than one in front). The chance is the shot's own odds against that
// man (his rating, his size, his distance). Returns the defender's player and the open feet against him. The block and the foul are his; the make chance adds the others (shotOdds.js).
export function getContester(context, shooter, kind, caught, move) {
  const shooterMover = context.floor.byId[shooter.id];
  const defenders = getDefendersNow(context);
  const ownId = context.matchup[shooter.id];
  let best = null;
  for (const mover of defenders) {
    const feet = getContestFeet(mover, shooterMover);
    if (mover.id !== ownId && feet > HELP_CONTEST_FEET) {
      continue;
    }
    const open = feet;
    const chance = getShotOdds(shooter, kind, { defenderDistance: open, defender: mover.player, defenders, caught, move }, context.ratingContext);
    if (best === null || chance < best.chance || (chance === best.chance && mover.id === ownId)) {
      best = { defender: mover.player, open, chance };
    }
  }
  return { defender: best.defender, open: best.open };
}
