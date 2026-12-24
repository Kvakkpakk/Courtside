import * as config from "../../data/league/seasonConfig.js";

// The Cup winners in a row, newest first: { teamId, count }. The history has one entry per finished season (cupWinner, ranking).
export function getReign(save) {
  const history = save.history || [];
  if (history.length === 0 || history[history.length - 1].cupWinner === null || history[history.length - 1].cupWinner === undefined) {
    return { teamId: null, count: 0, rank: null };
  }
  const teamId = history[history.length - 1].cupWinner;
  let count = 0;
  for (let i = history.length - 1; i >= 0 && history[i].cupWinner === teamId; i--) {
    count++;
  }
  const points = history[history.length - 1].points || {};
  const rank = Object.keys(points).filter(function (id) { return points[id] > points[teamId]; }).length + 1;
  return { teamId: teamId, count: count, rank: rank };
}

// The slogan of a step in this save: tournament 1 by the reign, the rest as in the config.
export function getStepSlogan(save, step) {
  if (step.id !== "tournament1") {
    return step.slogan;
  }
  const reign = getReign(save);
  if (reign.count === 1 && reign.rank > config.PRETENDER_RANK) {
    return config.PRETENDER_NAME;
  }
  const team = save.teams.find(function (entry) { return entry.id === reign.teamId; });
  const nickname = team === undefined ? "" : team.nickname;
  const text = reign.count > config.REIGN_LAST_NAMED ? config.REIGN_BEYOND : config.REIGN_NAMES[reign.count];
  return text.replace("{team}", nickname);
}
