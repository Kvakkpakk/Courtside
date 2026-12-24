import * as config from "../../data/league/awardsConfig.js";

// The awards of the season (Ola, 24 Dec; data/league/awardsConfig.js): the MVP of each tournament and the Cup. save.awards keeps them: { id, year, playerId, teamId }.
// player.holds lists what a player carries until the next edition is done (drawn on his portrait).

function getScore(totals) {
  const games = Math.max(1, totals.games || 1);
  const rebounds = (totals.oreb || 0) + (totals.dreb || 0);
  const w = config.SCORE_WEIGHTS;
  return ((totals.points || 0) * w.points + rebounds * w.rebounds + (totals.assists || 0) * w.assists + (totals.steals || 0) * w.steals + (totals.blocks || 0) * w.blocks) / games;
}

function bestOf(candidates, scoreOf) {
  let best = null;
  for (const player of candidates) {
    const score = scoreOf(player);
    if (score !== null && (best === null || score > best.score)) {
      best = { playerId: player.id, score: score };
    }
  }
  return best;
}

export function getTournamentMvp(save, number) {
  const tournament = save.season.tournaments[number - 1];
  const stats = save.season.tournamentStats["t" + number];
  if (tournament === undefined || !tournament.finished || stats === undefined) {
    return null;
  }
  const winner = Number(Object.keys(tournament.placements).find(function (id) { return tournament.placements[id] === 1; }));
  const team = save.playerDatabase.filter(function (player) { return player.teamId === winner; });
  const found = bestOf(team, function (player) { return stats[player.id] === undefined ? null : getScore(stats[player.id].totals); });
  return found === null ? null : Object.assign(found, { teamId: winner });
}

// The Cup MVP, the crown (Ola, 24 Dec): the best player in the Cup itself, among the players of the Cup winner. If none of them has Cup stats, the whole season decides.
export function getCupMvp(save) {
  const winner = save.season.cup.winner;
  if (winner === null || winner === undefined) {
    return null;
  }
  const team = save.playerDatabase.filter(function (player) { return player.teamId === winner; });
  const cupStats = save.season.tournamentStats.cup;
  const found = bestOf(team, function (player) {
    return cupStats === undefined || cupStats[player.id] === undefined ? null : getScore(cupStats[player.id].totals);
  });
  if (found !== null) {
    return Object.assign(found, { teamId: winner });
  }
  const seasonFound = bestOf(team, function (player) {
    let sum = 0;
    let weights = 0;
    for (const [key, weight] of Object.entries(config.SEASON_WEIGHTS)) {
      const stats = save.season.tournamentStats[key];
      if (stats !== undefined && stats[player.id] !== undefined) {
        sum += weight * getScore(stats[player.id].totals);
        weights += weight;
      }
    }
    return weights === 0 ? null : sum / weights;
  });
  return seasonFound === null ? null : Object.assign(seasonFound, { teamId: winner });
}

// Gives the award to the player: he now holds it and the holder before him does not.
export function giveAward(save, awardId, found) {
  if (found === null) {
    return null;
  }
  const item = awardId;
  for (const player of save.playerDatabase) {
    if (player.holds !== undefined && player.holds.includes(item)) {
      player.holds = player.holds.filter(function (entry) { return entry !== item; });
    }
  }
  const player = save.playerDatabase.find(function (entry) { return entry.id === found.playerId; });
  if (player === undefined) {
    return null;
  }
  player.holds = (player.holds || []).concat(item);
  save.awards = save.awards || [];
  const entry = { id: awardId, year: save.year, playerId: player.id, teamId: found.teamId };
  save.awards.push(entry);
  return entry;
}

export function awardTournament(save, number) {
  return giveAward(save, "t" + number, getTournamentMvp(save, number));
}

export function awardCup(save) {
  return giveAward(save, "cup", getCupMvp(save));
}

// The years a player won an award: { awardId: [year] }.
export function getPlayerAwards(save, playerId) {
  const result = {};
  for (const entry of save.awards || []) {
    if (entry.playerId === playerId) {
      (result[entry.id] = result[entry.id] || []).push(entry.year);
    }
  }
  return result;
}

// ---- Honors of a team ------------------------------------------------------------------------------------------------------------------------------------

// The tournaments a team has won, counted from the history and the season in play: { awardId: count }.
export function countWins(save, teamId) {
  const counts = {};
  const add = function (id) {
    counts[id] = (counts[id] || 0) + 1;
  };
  const winnerOf = function (placements) {
    return Number(Object.keys(placements).find(function (id) { return placements[id] === 1; }));
  };
  for (const entry of save.history || []) {
    (entry.placements || []).forEach(function (placements, index) {
      if (winnerOf(placements) === teamId) {
        add("t" + (index + 1));
      }
    });
    if (entry.cupWinner === teamId) {
      add("cup");
    }
  }
  const season = save.season;
  if (season !== undefined) {
    season.tournaments.forEach(function (tournament, index) {
      if (tournament.finished && winnerOf(tournament.placements) === teamId) {
        add("t" + (index + 1));
      }
    });
    if (season.cup && season.cup.winner === teamId) {
      add("cup");
    }
  }
  return counts;
}

// Count to tiers: [yellow, purple, ...], HONOR_MERGE of one tier make one of the next.
export function getTiers(count) {
  const tiers = [];
  let left = count;
  for (let i = 0; i < config.HONOR_TIERS.length; i++) {
    const last = i === config.HONOR_TIERS.length - 1;
    tiers.push(last ? left : left % config.HONOR_MERGE);
    left = Math.floor(left / config.HONOR_MERGE);
  }
  return tiers;
}

export function getHonors(save, teamId) {
  const counts = countWins(save, teamId);
  return config.AWARDS.filter(function (award) { return counts[award.id] > 0; }).map(function (award) {
    return { award: award, count: counts[award.id], tiers: getTiers(counts[award.id]) };
  });
}

// The years of the wins of a team: { awardId: [years, oldest first] }, from the history and the season in play.
export function getWinYears(save, teamId) {
  const years = {};
  const add = function (id, year) {
    (years[id] = years[id] || []).push(year);
  };
  const winnerOf = function (placements) {
    return Number(Object.keys(placements).find(function (id) { return placements[id] === 1; }));
  };
  for (const entry of save.history || []) {
    (entry.placements || []).forEach(function (placements, index) {
      if (winnerOf(placements) === teamId) {
        add("t" + (index + 1), entry.year);
      }
    });
    if (entry.cupWinner === teamId) {
      add("cup", entry.year);
    }
  }
  const season = save.season;
  if (season !== undefined) {
    season.tournaments.forEach(function (tournament, index) {
      if (tournament.finished && winnerOf(tournament.placements) === teamId) {
        add("t" + (index + 1), save.year);
      }
    });
    if (season.cup && season.cup.winner === teamId) {
      add("cup", save.year);
    }
  }
  return years;
}

// The marks of one award as [{ tier, years }]: the highest tier takes the oldest wins (HONOR_MERGE ^ tier each), the lower tiers the later ones.
export function getMarks(years) {
  const marks = [];
  let index = 0;
  for (let tier = config.HONOR_TIERS.length - 1; tier >= 0; tier--) {
    const size = Math.pow(config.HONOR_MERGE, tier);
    while (years.length - index >= size && (tier === config.HONOR_TIERS.length - 1 || years.length - index >= size)) {
      if (tier < config.HONOR_TIERS.length - 1 && marks.filter(function (mark) { return mark.tier === tier; }).length >= config.HONOR_MERGE - 1) {
        break;
      }
      marks.push({ tier: tier, years: years.slice(index, index + size) });
      index += size;
    }
  }
  return marks;
}
