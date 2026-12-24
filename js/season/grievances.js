import { IMPORTANCE } from "../../data/match/moraleConfig.js";

// The grievances of a season (Ola, 24 Dec): season.grievances["victimId>sourceId"] = weight, summed from the games with the importance of the match on them.
// runSeasonRelations (js/league/command.js) turns them into grudge.
export function getImportance(key, round) {
  const r = Math.max(0, (round || 1) - 1);
  return key === "cup" ? IMPORTANCE.cup + IMPORTANCE.cupPerRound * r : IMPORTANCE.tournament + IMPORTANCE.perRound * r;
}

export function addGrievances(season, game, importance) {
  if (game.grievances === undefined) {
    return;
  }
  if (season.grievances === undefined) {
    season.grievances = {};
  }
  for (const [pair, weight] of Object.entries(game.grievances)) {
    season.grievances[pair] = (season.grievances[pair] || 0) + weight * importance;
  }
}
