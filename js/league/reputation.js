import * as config from "../../data/league/reputationConfig.js";
import { SEASON_STEPS } from "../../data/league/seasonConfig.js";

// The reputation labels of a team, from the season history (and the tournaments finished in the season in play). getReputation returns [{ id, label, criteria, weight, fanGrowth }]:
// criteria is the sentence of what was met, for the hover.

function getSeasons(save) {
  const seasons = (save.history || []).map(function (entry) {
    return { year: entry.year, ranking: entry.ranking, cupWinner: entry.cupWinner, placements: entry.placements };
  });
  return seasons;
}

function tournamentName(number) {
  const step = SEASON_STEPS.find(function (entry) { return entry.kind === "tournament" && entry.number === number; });
  return step && step.name ? step.name : "tournament " + number;
}

function getStats(save, teamId) {
  const seasons = getSeasons(save);
  const placeOf = function (season, number) { return season.placements[number - 1] ? season.placements[number - 1][teamId] : undefined; };
  const stats = { seasons: seasons, count: seasons.length, rank: [], cups: 0, tournament: {} };
  for (const number of [1, 2, 3, 4]) {
    const places = seasons.map(function (season) { return placeOf(season, number); }).filter(function (place) { return place !== undefined; });
    stats.tournament[number] = { places: places, wins: places.filter(function (place) { return place === 1; }).length, strong: places.filter(function (place) { return place <= config.STRONG_PLACE; }).length, average: places.length === 0 ? 8.5 : places.reduce(function (a, b) { return a + b; }, 0) / places.length };
  }
  for (const season of seasons) {
    stats.rank.push(season.ranking.indexOf(teamId) + 1);
    stats.cups += season.cupWinner === teamId ? 1 : 0;
  }
  return stats;
}

export function getReputation(save, teamId) {
  const stats = getStats(save, teamId);
  const labels = [];
  if (stats.count < config.MIN_SEASONS) {
    return labels;
  }
  const add = function (id, label, criteria) {
    labels.push({ id: id, label: label, criteria: criteria, weight: config.WEIGHTS[id], fanGrowth: config.FAN_GROWTH[id] });
  };
  const recent = stats.seasons.slice(-config.DYNASTY_WINDOW);
  const recentCups = recent.filter(function (season) { return season.cupWinner === teamId; }).length;
  if (recentCups >= config.DYNASTY_CUPS) {
    add("dynasty", "A dynasty", "Won the Cup " + recentCups + " times in the last " + recent.length + " seasons (needs " + config.DYNASTY_CUPS + " in " + config.DYNASTY_WINDOW + ").");
  }
  // The specialist: a tournament won often enough, and the best of the team's tournaments.
  let bestNumber = null;
  for (const number of [1, 2, 3, 4]) {
    const entry = stats.tournament[number];
    if (entry.wins >= config.SPECIALIST_WINS && entry.wins / stats.count >= config.SPECIALIST_SHARE && (bestNumber === null || entry.wins > stats.tournament[bestNumber].wins)) {
      bestNumber = number;
    }
  }
  if (bestNumber !== null) {
    const entry = stats.tournament[bestNumber];
    add("specialist", "A " + config.TOURNAMENT_MARKS[bestNumber] + " team", "Won " + tournamentName(bestNumber) + " " + entry.wins + " times in " + stats.count + " seasons (" + Math.round(100 * entry.wins / stats.count) + "%; needs " + config.SPECIALIST_WINS + " wins and " + Math.round(100 * config.SPECIALIST_SHARE) + "%).");
  }
  // Strong in one tournament, poor in another.
  let strong = null;
  let weak = null;
  for (const number of [1, 2, 3, 4]) {
    const entry = stats.tournament[number];
    if (entry.places.length >= config.MIN_SEASONS) {
      if (strong === null || entry.average < stats.tournament[strong].average) {
        strong = number;
      }
      if (weak === null || entry.average > stats.tournament[weak].average) {
        weak = number;
      }
    }
  }
  if (strong !== null && weak !== null && strong !== weak && stats.tournament[strong].average <= config.STRONG_PLACE + 1 && stats.tournament[weak].average >= config.WEAK_PLACE) {
    add("strongWeak", config.TOURNAMENT_MARKS[strong] + " specialist, " + config.TOURNAMENT_MARKS[weak] + " flop", "Averages place " + stats.tournament[strong].average.toFixed(1) + " in " + tournamentName(strong) + " but place " + stats.tournament[weak].average.toFixed(1) + " in " + tournamentName(weak) + " (needs a strong average of " + (config.STRONG_PLACE + 1) + " or better and a weak one of " + config.WEAK_PLACE + " or worse).");
  }
  const tops = stats.rank.filter(function (rank) { return rank <= config.CLOSE_RANK; }).length;
  if (tops >= config.CLOSE_SEASONS && stats.cups === 0) {
    add("closeNoWins", "Many top fours, no Cup", "Finished in the top " + config.CLOSE_RANK + " in " + tops + " of " + stats.count + " seasons and never won the Cup (needs " + config.CLOSE_SEASONS + ").");
  }
  const seconds = stats.rank.filter(function (rank) { return rank === 2; }).length;
  if (seconds >= config.NEAR_MISS_SEASONS) {
    add("nearMiss", "Always the runner-up", "Finished second " + seconds + " times in " + stats.count + " seasons (needs " + config.NEAR_MISS_SEASONS + ").");
  }
  const cellar = stats.rank.filter(function (rank) { return rank >= config.CELLAR_RANK; }).length;
  if (stats.count >= config.CLOSE_SEASONS && cellar / stats.count >= config.CELLAR_SHARE) {
    add("cellar", "The cellar dwellers", "Finished " + config.CELLAR_RANK + "th or worse in " + cellar + " of " + stats.count + " seasons (needs " + Math.round(100 * config.CELLAR_SHARE) + "%).");
  }
  if (stats.count >= config.TREND_SEASONS) {
    const half = Math.floor(stats.count / 2);
    const mean = function (list) { return list.reduce(function (a, b) { return a + b; }, 0) / list.length; };
    const early = mean(stats.rank.slice(0, half));
    const late = mean(stats.rank.slice(-half));
    if (early - late >= config.TREND_PLACES) {
      add("risers", "On the rise", "The average finish went from " + early.toFixed(1) + " to " + late.toFixed(1) + " between the first and the last " + half + " seasons (needs " + config.TREND_PLACES + " places).");
    } else if (late - early >= config.TREND_PLACES) {
      add("fallers", "On the slide", "The average finish went from " + early.toFixed(1) + " to " + late.toFixed(1) + " between the first and the last " + half + " seasons (needs " + config.TREND_PLACES + " places).");
    }
  }
  const first = stats.tournament[1];
  const last = stats.tournament[4];
  if (first.places.length >= config.MIN_SEASONS && last.places.length >= config.MIN_SEASONS) {
    if (last.average - first.average >= config.FADE_GAP) {
      add("fastStart", "Fast starters, they fade", "Averages place " + first.average.toFixed(1) + " in " + tournamentName(1) + " and place " + last.average.toFixed(1) + " in " + tournamentName(4) + " (needs a gap of " + config.FADE_GAP + ").");
    } else if (first.average - last.average >= config.FADE_GAP) {
      add("slowStart", "Slow starters, strong finishers", "Averages place " + first.average.toFixed(1) + " in " + tournamentName(1) + " and place " + last.average.toFixed(1) + " in " + tournamentName(4) + " (needs a gap of " + config.FADE_GAP + ").");
    }
  }
  return labels.sort(function (a, b) { return b.weight - a.weight; }).slice(0, config.MAX_LABELS);
}
