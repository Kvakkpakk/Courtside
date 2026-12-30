import * as config from "../../data/league/refereeConfig.js";
import { createReferee } from "../generation/refereeGenerator.js";
import { nextId } from "./ids.js";

// The referee pool (Ola, 24 Dec). 24 referees work the league, three to a match, and they are rated on the calls they make. The best get the big matches, the worst of the
// year are replaced by free agents, and the best of the year is the Referee of the Year. Numbers: data/league/refereeConfig.js.
// Kept on the save: save.referees (everyone, with .status "active", "freeAgent" or "retired"), save.refereeAwards [{ year, refereeId, rating }],
// and on the season: season.refStats[id] = { games, calls, missed, shaved, fooled }, season.crews["t1:5"] = [three ids].

export function getActiveReferees(save) {
  return (save.referees || []).filter(function (referee) { return referee.status === undefined || referee.status === "active"; });
}

export function getFreeAgentReferees(save) {
  return (save.referees || []).filter(function (referee) { return referee.status === "freeAgent"; });
}

// What a game says about its referees: calls that stood (a foul called at the level it was), and mistakes (contact the referee missed, a foul called lighter than it was, a flop that fooled him).
export function getGameCalls(game) {
  let calls = 0;
  let missed = 0;
  let shaved = 0;
  let fooled = 0;
  for (const event of game.events) {
    if (event.type === "shot" && event.fouled) {
      if (event.flopped) {
        fooled++;
      } else {
        calls++;
        if (event.trueLevel !== undefined && event.foulLevel < event.trueLevel) {
          shaved++;
        }
      }
    } else if (event.type === "foul") {
      calls++;
      if (event.trueLevel !== undefined && event.level < event.trueLevel) {
        shaved++;
      }
    } else if (event.type === "missedFoul") {
      missed++;
    }
  }
  return { calls: calls + fooled + missed, missed: missed, shaved: shaved, fooled: fooled };
}

// Files a game's calls on each of the three referees who worked it.
export function addRefereeStats(season, game, crewIds) {
  if (crewIds === undefined) {
    return;
  }
  if (season.refStats === undefined) {
    season.refStats = {};
  }
  addRefereeCalls(season, getGameCalls(game), crewIds);
}

// Files a game's calls (getGameCalls, or getResultCalls of a match3 result) on each referee of the crew.
export function addRefereeCalls(season, result, crewIds) {
  if (season.refStats === undefined) {
    season.refStats = {};
  }
  for (const id of crewIds) {
    if (season.refStats[id] === undefined) {
      season.refStats[id] = { games: 0, calls: 0, missed: 0, shaved: 0, fooled: 0 };
    }
    const entry = season.refStats[id];
    entry.games++;
    entry.calls += result.calls;
    entry.missed += result.missed;
    entry.shaved += result.shaved;
    entry.fooled += result.fooled;
  }
}

function getAccuracy(entry) {
  return entry === undefined || entry.calls === 0 ? null : 1 - (entry.missed + entry.shaved + entry.fooled) / entry.calls;
}

// The standing of every working referee now: id -> { rating, games, accuracy, performance }. performance is this year's accuracy scored against the pool (null until enough calls).
export function getRefereeRatings(save) {
  const stats = (save.season && save.season.refStats) || {};
  const active = getActiveReferees(save);
  const counted = active.filter(function (referee) { return stats[referee.id] !== undefined && stats[referee.id].calls >= config.RATING_MIN_CALLS; });
  const accuracies = counted.map(function (referee) { return getAccuracy(stats[referee.id]); });
  const mean = accuracies.reduce(function (sum, value) { return sum + value; }, 0) / Math.max(1, accuracies.length);
  const spread = Math.sqrt(accuracies.reduce(function (sum, value) { return sum + (value - mean) * (value - mean); }, 0) / Math.max(1, accuracies.length));
  const table = new Map();
  for (const referee of active) {
    const entry = stats[referee.id];
    const games = entry === undefined ? 0 : entry.games;
    const accuracy = getAccuracy(entry);
    let performance = null;
    if (accuracy !== null && counted.includes(referee)) {
      performance = Math.max(1, Math.min(99, 50 + config.RATING_SPREAD * (accuracy - mean) / Math.max(spread, 0.005)));
    }
    const prior = referee.rating === undefined ? Math.round((referee.ruleIQ + referee.positionIQ) / 2) : referee.rating;
    const share = performance === null ? 0 : Math.min(1, games / config.RATING_BLEND_GAMES);
    table.set(referee.id, { rating: prior * (1 - share) + (performance === null ? 0 : performance) * share, games: games, accuracy: accuracy, performance: performance });
  }
  return table;
}

export function getCrewKey(key, match) {
  return key === "cup" ? "cup:" + Math.floor(match.id / 10) : key + ":" + match.id;
}

// The crews of a set of matches played together (a round; the series of a Cup round): the matches are ranked by the points of the two teams (the biggest first), the referees by rating
// (the best first), and the best three work the biggest match, the next three the next, and so on. A match that has a crew keeps it. With fewer referees than seats the list starts over.
// crewKeyOf(match) is the key the crew is filed under in season.crews.
export function assignCrews(save, matches, crewKeyOf) {
  const season = save.season;
  if (season.crews === undefined) {
    season.crews = {};
  }
  const open = matches.filter(function (match) { return season.crews[crewKeyOf(match)] === undefined; });
  const ratings = getRefereeRatings(save);
  const referees = getActiveReferees(save).sort(function (a, b) { return ratings.get(b.id).rating - ratings.get(a.id).rating || a.id - b.id; });
  if (referees.length === 0) {
    return;
  }
  const size = function (match) { return (season.points[match.home] || 0) + (season.points[match.away] || 0); };
  open.sort(function (a, b) { return (b.round || 0) - (a.round || 0) || size(b) - size(a) || a.id - b.id; });
  let next = 0;
  for (const match of open) {
    const crew = [];
    for (let seat = 0; seat < 3; seat++) {
      crew.push(referees[next % referees.length].id);
      next++;
    }
    season.crews[crewKeyOf(match)] = crew;
  }
}

// The referees of a match, the people (the engine and the court want them): undefined when the match has no crew.
export function getCrewPeople(save, crewKey) {
  const ids = save.season && save.season.crews ? save.season.crews[crewKey] : undefined;
  if (ids === undefined) {
    return undefined;
  }
  return ids.map(function (id) { return save.referees.find(function (referee) { return referee.id === id; }); }).filter(function (referee) { return referee !== undefined; });
}

// The best working referee of the year, with enough games: { refereeId, rating } or null.
export function getRefereeOfTheYear(save) {
  const ratings = getRefereeRatings(save);
  let best = null;
  for (const [id, row] of ratings) {
    if (row.games >= config.AWARD_MIN_GAMES && (best === null || row.rating > best.rating)) {
      best = { refereeId: id, rating: row.rating };
    }
  }
  return best;
}

// The end of the year (called from the offseason, while save.season is the finished season): the year's rating is filed, the Referee of the Year is named, everyone is a year older, those at
// their retirement age stop, the worst working referees of the year are replaced by better free agents (and go to the free agents themselves), and new free agents are made to keep the pool full.
// Returns the report: { awarded, retired, released, hired, made }.
export function runRefereeMarket(save) {
  const report = { awarded: null, retired: [], released: [], hired: [], made: 0 };
  if (!save.referees) {
    return report;
  }
  if (save.refereeAwards === undefined) {
    save.refereeAwards = [];
  }
  const ratings = getRefereeRatings(save);
  const best = getRefereeOfTheYear(save);
  if (best !== null) {
    save.refereeAwards.push({ year: save.year, refereeId: best.refereeId, rating: Math.round(best.rating) });
    report.awarded = best;
  }
  for (const referee of getActiveReferees(save)) {
    const row = ratings.get(referee.id);
    referee.rating = Math.round(row.rating);
    referee.record.push({ year: save.year, rating: referee.rating, games: row.games });
  }
  for (const referee of save.referees) {
    referee.age += 1;
    if (referee.status !== "retired" && referee.age >= referee.retireAge) {
      referee.status = "retired";
      report.retired.push(referee.id);
    }
  }
  // The worst of the year are replaced, if a free agent is better than they are.
  const working = getActiveReferees(save).sort(function (a, b) { return a.rating - b.rating || a.id - b.id; });
  const waiting = getFreeAgentReferees(save).sort(function (a, b) { return b.rating - a.rating || a.id - b.id; });
  const gone = report.retired.length;
  const toReplace = Math.max(config.REFEREE_REPLACED_PER_YEAR, 0);
  for (const referee of working.slice(0, toReplace)) {
    const candidate = waiting.length > 0 ? waiting[0] : null;
    if (candidate !== null && candidate.rating > referee.rating) {
      waiting.shift();
      candidate.status = "active";
      referee.status = "freeAgent";
      report.released.push(referee.id);
      report.hired.push(candidate.id);
      waiting.push(referee);
      waiting.sort(function (a, b) { return b.rating - a.rating || a.id - b.id; });
    }
  }
  // Retirements leave seats open: the best free agents fill them, and new referees are made until the pool is full and enough wait.
  let id = nextId(save);
  while (getActiveReferees(save).length < config.REFEREE_POOL_SIZE) {
    const free = getFreeAgentReferees(save).sort(function (a, b) { return b.rating - a.rating || a.id - b.id; });
    if (free.length === 0) {
      save.referees.push(createReferee(id, {}));
      id++;
      report.made++;
    } else {
      free[0].status = "active";
      report.hired.push(free[0].id);
    }
  }
  while (getFreeAgentReferees(save).length < config.REFEREE_FREE_AGENT_MIN) {
    save.referees.push(createReferee(id, { freeAgent: true }));
    id++;
    report.made++;
  }
  report.vacancies = gone;
  return report;
}
