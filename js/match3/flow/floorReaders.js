import { getDefendersNow } from "../movers/defendersNow.js";
import { getCushionFeet } from "../movers/cushion.js";
export { getDefendersNow };
import { getRating } from "../core/ratings.js";
import { schemes, defaultSchemeId } from "../../../data/match/schemes.js";
import { askOrDefault } from "../core/decideDoor.js";
import { ROLL_NAMES } from "../core/rollNames.js";
// What the flow reads off the floor, shared by the files of flow/.

// What the stance of the defender of `manId` reads (movers/moverModel.js getDefenderStance): the man's three-point rating and the team's scheme.
// A locked defender chooses his off-ball stance once a half-court possession (POS-45): the stance his scheme and his man give him (the default), staying home on his man, or sagging off him.
const STANCE_OPTIONS = ["stance:default", "stance:home", "stance:sag"];
function getStanceChoice(context, manId) {
  const defenderId = context.matchup === undefined ? undefined : context.matchup[manId];
  if (defenderId === undefined || context.door === undefined) {
    return "stance:default";
  }
  context.stances = context.stances === undefined ? {} : context.stances;
  if (context.stances[defenderId] === undefined) {
    context.stances[defenderId] = askOrDefault(context.door, STANCE_OPTIONS.map(function (id) { return { id, detail: { manId } }; }),
      { rollName: ROLL_NAMES.STANCE_PICK, actorId: defenderId, possession: context.possession, step: 0 }, "stance:default");
  }
  return context.stances[defenderId];
}

export function getStanceShell(context, manId) {
  const shell = { threePoint: getRating(context.offense.byId[manId], "threePoint", context.ratingContext), scheme: schemes[context.defense.scheme === undefined ? defaultSchemeId : context.defense.scheme] };
  shell.cushionFeet = getCushionFeet(context, manId);
  const choice = getStanceChoice(context, manId);
  if (choice !== "stance:default") {
    shell.stance = choice === "stance:home" ? "home" : "sag";
  }
  return shell;
}
