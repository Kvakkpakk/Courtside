import * as config from "../../data/media/fanConfig.js";
import { getPlayerValue } from "../league/value.js";
import { getReputation } from "../league/reputation.js";
import { createSeededRandom, hashText } from "../shared/seeded.js";

// The fan pool of a save (data/media/fanConfig.js). Made when the world is made (seeded with it), or the first time a save without one needs it.

export function createFans(save) {
  const size = Math.round(config.POOL_AVERAGE * (config.POOL_FACTOR_MIN + Math.random() * (config.POOL_FACTOR_MAX - config.POOL_FACTOR_MIN)) / config.POOL_ROUND) * config.POOL_ROUND;
  const values = {};
  for (const value of config.FAN_VALUES) {
    values[value.id] = Math.round(config.VALUE_MIN + Math.random() * (config.VALUE_MAX - config.VALUE_MIN));
  }
  const raw = {};
  let total = 0;
  for (const team of save.teams) {
    raw[team.id] = Math.exp((Math.random() + Math.random() + Math.random() - 1.5) * 2 * config.TEAM_SHARE_SPREAD);
    total += raw[team.id];
  }
  const teamShare = {};
  for (const id of Object.keys(raw)) {
    teamShare[id] = raw[id] / total;
  }
  const paperShare = {};
  if (save.papers) {
    let sum = 0;
    for (const paper of save.papers) {
      paperShare[paper.id] = config.SHARE_MIN + Math.random() * (config.SHARE_MAX - config.SHARE_MIN);
      sum += paperShare[paper.id];
    }
    for (const id of Object.keys(paperShare)) {
      paperShare[id] = paperShare[id] / sum * config.READERSHIP_TOTAL;
    }
  }
  return { size: size, values: values, teamShare: teamShare, paperShare: paperShare, papers: {} };
}

export function ensureFans(save) {
  if (save.fans === undefined) {
    save.fans = createFans(save);
  }
  if (save.papers) {
    for (const paper of save.papers) {
      if (save.fans.paperShare[paper.id] === undefined) {
        save.fans.paperShare[paper.id] = config.READERSHIP_TOTAL / save.papers.length;
      }
    }
  }
  return save.fans;
}

// The fans of a team: the loyal ones, by the team's share.
export function getTeamFans(save, teamId) {
  const fans = ensureFans(save);
  return Math.round(fans.size * fans.values.loyalty / 100 * (fans.teamShare[teamId] || 0));
}

function getFame(save, player) {
  return Math.pow(Math.max(1, getPlayerValue(player)), config.FAME_EXPONENT) * (1 + config.HONOR_FAME * getHonorCount(save, player));
}

function getHonorCount(save, player) {
  return Object.values(player.holds || {}).length + ((save.awards && save.awards.filter(function (entry) { return entry.playerId === player.id; }).length) || 0);
}

// Every player's share of the fans who follow individuals (adds up to 1), computed once per call chain.
export function getAttentionShares(save) {
  const players = save.playerDatabase.filter(function (player) { return !player.prospect; });
  const fames = new Map(players.map(function (player) { return [player.id, getFame(save, player)]; }));
  let total = 0;
  for (const fame of fames.values()) {
    total += fame;
  }
  const shares = new Map();
  for (const [id, fame] of fames) {
    shares.set(id, fame / total);
  }
  return shares;
}

// The followers of a player: those who follow individuals, by his fame, and a part of his team's fans if he is the best of the team.
export function getFollowers(save, player, shares) {
  const fans = ensureFans(save);
  if (fans.players && fans.players[player.id] !== undefined) {
    return fans.players[player.id].followers;
  }
  return computeFollowers(save, player, shares);
}

// What his fame says he should have (the counter moves towards it).
export function computeFollowers(save, player, shares) {
  const fans = ensureFans(save);
  const attention = (shares || getAttentionShares(save)).get(player.id) || 0;
  let followers = fans.size * fans.values.ego / 100 * config.EGO_FOLLOW * attention;
  if (player.teamId !== null) {
    const mates = save.playerDatabase.filter(function (other) { return other.teamId === player.teamId; });
    const best = mates.reduce(function (top, other) { return getPlayerValue(other) > getPlayerValue(top) ? other : top; }, mates[0]);
    if (best !== undefined && best.id === player.id) {
      followers += getTeamFans(save, player.teamId) * config.TEAM_STAR_SHARE;
    }
  }
  return Math.round(Math.min(followers, fans.size * config.FOLLOWER_MAX_SHARE));
}

// What the fans (as a paper type reaches them) want of an event, 0 to 1.
export function getTopicAppeal(save, event, paperType) {
  const fans = ensureFans(save);
  const tilt = config.PAPER_AUDIENCE[paperType] || {};
  let sum = 0;
  let weight = 0;
  for (const value of config.FAN_VALUES) {
    const w = value.topics[event.type];
    if (w !== undefined) {
      sum += w * Math.min(100, fans.values[value.id] * (tilt[value.id] || 1)) / 100;
      weight += w;
    }
  }
  return weight === 0 ? 0.1 : sum / weight;
}

// Readers of one story in one paper: the share of the pool.
export function getStoryReach(save, paper, event, shares) {
  const fans = ensureFans(save);
  const tilt = config.PAPER_AUDIENCE[paper.type] || {};
  let fraction = getTopicAppeal(save, event, paper.type) * config.TOPIC_REACH;
  if (event.teamId !== undefined && event.teamId !== null) {
    fraction += (fans.teamShare[event.teamId] || 0) * Math.min(100, fans.values.loyalty * (tilt.loyalty || 1)) / 100 * config.LOYAL_REACH * save.teams.length * 0.1;
  }
  if (event.playerId !== undefined && event.playerId !== null) {
    fraction += ((shares || getAttentionShares(save)).get(event.playerId) || 0) * Math.min(100, fans.values.ego * (tilt.ego || 1)) / 100 * config.EGO_REACH * 10;
  }
  return (fans.paperShare[paper.id] || 0) * fraction * (0.6 + 0.8 * event.base);
}

// The readers of a story from its reach. The usual story of a save is the median of its first issue (fans.articleReference): the fans' values differ per save, but a usual article
// is read by about ARTICLE_TYPICAL in every save.
export function getReadersFromReach(fans, reach) {
  const relative = reach / (fans.articleReference || config.ARTICLE_REFERENCE);
  return Math.max(config.ARTICLE_MIN, Math.round(config.ARTICLE_TYPICAL * getPoolScale(fans) * Math.pow(relative, config.ARTICLE_SPREAD)));
}

export function getStoryReaders(save, paper, event, shares) {
  return getReadersFromReach(ensureFans(save), getStoryReach(save, paper, event, shares));
}

// The size of the pool against an average pool: the readers of a bigger league are more.
function getPoolScale(fans) {
  return fans.size / config.POOL_AVERAGE;
}

// After an issue: the readers of each paper's front page, the best story, and the drift of the shares towards the attention each paper got.
export function recordIssue(save, issue) {
  const fans = ensureFans(save);
  if (fans.articleReference === undefined) {
    const reaches = issue.pages.reduce(function (list, page) { return list.concat(page.stories.map(function (story) { return story.reach; })); }, []).filter(function (value) { return value > 0; }).sort(function (a, b) { return a - b; });
    fans.articleReference = reaches.length === 0 ? config.ARTICLE_REFERENCE : reaches[Math.floor(reaches.length / 2)];
    for (const page of issue.pages) {
      for (const story of page.stories) {
        story.readers = getReadersFromReach(fans, story.reach);
      }
    }
  }
  const attention = {};
  let total = 0;
  for (const page of issue.pages) {
    const sum = page.stories.reduce(function (acc, story) { return acc + story.readers; }, 0);
    attention[page.paperId] = sum;
    total += sum;
  }
  for (const page of issue.pages) {
    const mean = page.stories.length === 0 ? 0 : Math.min(1, page.stories.reduce(function (acc, story) { return acc + story.readers; }, 0) / page.stories.length / (config.ARTICLE_TYPICAL * getPoolScale(fans) * 3));
    page.readers = Math.round(config.ISSUE_TYPICAL * getPoolScale(fans) * ((fans.paperShare[page.paperId] || 0) / config.ISSUE_PAPER_SHARE) * (config.ISSUE_BASE + (1 - config.ISSUE_BASE) * mean) * 1.5);
    const entry = fans.papers[page.paperId] || (fans.papers[page.paperId] = { total: 0, issues: 0, best: null });
    entry.total += page.readers;
    entry.issues += 1;
    entry.last = page.readers;
    for (const story of page.stories) {
      if (entry.best === null || story.readers > entry.best.readers) {
        entry.best = { headline: story.headline, readers: story.readers, label: issue.label, year: issue.year };
      }
    }
    if (total > 0) {
      fans.paperShare[page.paperId] = fans.paperShare[page.paperId] * (1 - config.SHARE_DRIFT) + config.SHARE_DRIFT * (attention[page.paperId] / total) * config.READERSHIP_TOTAL;
    }
  }
}

// ---- The pool moves with the season ------------------------------------------------------------------------------------------------------------------------------------

function scoreOf(measure, target) {
  return Math.max(0, Math.min(1, (measure - target.from) / (target.to - target.from)));
}

// How the league's season went for each fan value: { value id: 0..1 } for the values that have a measure.
export function getLeagueScores(save, report) {
  const season = save.season;
  const results = season.results.filter(function (game) { return game.score !== undefined; });
  const games = Math.max(1, results.length);
  let points = 0;
  let close = 0;
  for (const game of results) {
    points += game.score.home + game.score.away;
    close += Math.abs(game.score.home - game.score.away) <= config.CLOSE_MARGIN ? 1 : 0;
  }
  const ppg = points / (2 * games);
  let hard = 0;
  for (const entry of Object.values(season.foulStats || {})) {
    hard += entry.hard + entry.flagrant;
  }
  const sorted = Object.values(season.points).sort(function (a, b) { return b - a; });
  const top4 = Math.max(1, sorted.slice(0, 4).reduce(function (sum, value) { return sum + value; }, 0));
  const balance = 1 - sorted[0] / top4;
  const drama = (report && report.ownerSales ? report.ownerSales.length : 0) + ((save.staffReport || []).length) + season.windows.reduce(function (sum, window) { return sum + window.trades.length; }, 0);
  const scores = {
    scoring: scoreOf(ppg, config.TARGETS.scoringPpg),
    spectacle: scoreOf(close / games, config.TARGETS.closeShare),
    toughness: scoreOf(hard / games, config.TARGETS.hardPerGame),
    winning: scoreOf(balance, config.TARGETS.balance),
    underdogs: scoreOf(balance, config.TARGETS.balance),
    drama: scoreOf(drama, config.TARGETS.dramaCount),
  };
  return scores;
}

// End of season: the fit of the papers (what the front pages of the year were about) and of the league against the values, and the new pool size.
// Returns the entry kept in save.fans.history.
export function updateFanPool(save, report) {
  const fans = ensureFans(save);
  if (fans.startSize === undefined) {
    fans.startSize = fans.size;
  }
  const issues = (save.media ? save.media.issues : []).filter(function (issue) { return issue.year === save.year; });
  let sum = 0;
  let weight = 0;
  for (const issue of issues) {
    for (const page of issue.pages) {
      const paper = save.papers.find(function (entry) { return entry.id === page.paperId; });
      for (const story of page.stories) {
        const w = fans.paperShare[page.paperId] || 0;
        sum += getTopicAppeal(save, { type: story.type }, paper.type) * w;
        weight += w;
      }
    }
  }
  const paperFit = weight === 0 ? config.FIT_NEUTRAL : Math.min(1, sum / weight * 1.5);
  const scores = getLeagueScores(save, report);
  fans.lastScores = scores;
  let leagueSum = 0;
  let leagueWeight = 0;
  for (const value of config.FAN_VALUES) {
    const score = scores[value.id] === undefined ? config.NEUTRAL_SCORE : scores[value.id];
    leagueSum += fans.values[value.id] * score;
    leagueWeight += fans.values[value.id];
  }
  const leagueFit = leagueSum / leagueWeight;
  const fit = config.PAPER_FIT_WEIGHT * paperFit + (1 - config.PAPER_FIT_WEIGHT) * leagueFit;
  let change = Math.max(-config.MAX_CHANGE, Math.min(config.MAX_CHANGE, (fit - config.FIT_NEUTRAL) * config.FIT_SWING));
  const before = fans.size;
  const top = config.POOL_MAX * config.POOL_TYPICAL_TOP;
  if (change > 0 && before >= top) {
    // Past the typical top only something wild grows the pool, and the closer to the maximum the less each year adds.
    const headroom = Math.max(0, (config.POOL_MAX - before) / (config.POOL_MAX - top));
    change = fit >= config.POOL_WILD_FIT ? change * headroom : 0;
  }
  fans.size = Math.round(Math.max(fans.startSize * config.POOL_FLOOR, Math.min(config.POOL_MAX, before * (1 + change))) / config.POOL_ROUND) * config.POOL_ROUND;
  // What is wrong: the values with the most fans behind them that the season scored lowest on.
  const worst = config.FAN_VALUES.filter(function (value) { return scores[value.id] !== undefined; }).sort(function (a, b) { return fans.values[b.id] * (1 - scores[b.id]) - fans.values[a.id] * (1 - scores[a.id]); }).slice(0, 2).map(function (value) { return value.id; });
  const entry = { year: save.year, before: before, size: fans.size, paperFit: Math.round(paperFit * 100) / 100, leagueFit: Math.round(leagueFit * 100) / 100, worst: worst };
  fans.history = (fans.history || []).concat(entry);
  save.leagueCrisis = fans.size < fans.startSize * config.CRISIS_FRACTION ? { year: save.year, size: fans.size, startSize: fans.startSize, worst: worst } : null;
  return entry;
}

// ---- Counters, levels and jersey sales ------------------------------------------------------------------------------------------------------------------------------

function getLevel(levels, value) {
  return levels.find(function (level) { return value < level.below; });
}

// "Big market" and so on, from the team's fans against an even share of the loyal fans.
export function getTeamLevel(save, teamId) {
  const fans = ensureFans(save);
  const even = fans.size * fans.values.loyalty / 100 / save.teams.length;
  return getLevel(config.TEAM_LEVELS, getTeamFans(save, teamId) / even);
}

export function getPlayerLevel(save, player, shares) {
  return getLevel(config.PLAYER_LEVELS, getFollowers(save, player, shares) / ensureFans(save).size);
}

// Jerseys: { year: units } and the total, of a team or a player (zero if none yet).
export function getJerseys(save, kind, id) {
  const fans = ensureFans(save);
  const record = (kind === "team" ? (fans.teams || {}) : (fans.players || {}))[id];
  const byYear = record && record.jerseys ? record.jerseys : {};
  const years = Object.keys(byYear).map(Number).sort(function (x, y) { return y - x; });
  return { year: years.length > 0 ? years[0] : null, lastSeason: years.length > 0 ? byYear[years[0]] : 0, byYear: byYear, total: record ? record.jerseyTotal || 0 : 0 };
}

// End of season, after the pool has moved: the teams' shares move by the finish and the reputation, the players' followers move towards their fame, and the jerseys are counted.
export function updateFanCounters(save) {
  const fans = ensureFans(save);
  const year = save.year;
  const ranking = save.season.ranking || [];
  const count = save.teams.length;
  let total = 0;
  const next = {};
  for (const team of save.teams) {
    const place = ranking.indexOf(team.id);
    const rank = place === -1 ? count : place + 1;
    const growth = config.TEAM_GROWTH_BEST + (config.TEAM_GROWTH_WORST - config.TEAM_GROWTH_BEST) * (rank - 1) / Math.max(1, count - 1);
    const bonus = getReputation(save, team.id).reduce(function (sum, label) { return sum + label.fanGrowth; }, 0);
    next[team.id] = (fans.teamShare[team.id] || 1 / count) * (1 + growth + bonus);
    total += next[team.id];
  }
  for (const id of Object.keys(next)) {
    fans.teamShare[id] = next[id] / total;
  }
  fans.players = fans.players || {};
  fans.teams = fans.teams || {};
  const shares = getAttentionShares(save);
  const perTeam = {};
  for (const player of save.playerDatabase) {
    if (player.prospect) {
      continue;
    }
    const target = computeFollowers(save, player, shares);
    const record = fans.players[player.id] || (fans.players[player.id] = { followers: target, jerseys: {}, jerseyTotal: 0 });
    record.followers = Math.round(record.followers + (target - record.followers) * config.PLAYER_INERTIA);
    const random = createSeededRandom(hashText("jersey|" + year + "|" + player.id));
    const sold = Math.round(record.followers * config.JERSEY_RATE * (1 - config.JERSEY_LUCK + 2 * config.JERSEY_LUCK * random()));
    record.jerseys[year] = sold;
    record.jerseyTotal += sold;
    if (player.teamId !== null) {
      perTeam[player.teamId] = (perTeam[player.teamId] || 0) + sold;
    }
  }
  for (const team of save.teams) {
    const record = fans.teams[team.id] || (fans.teams[team.id] = { jerseys: {}, jerseyTotal: 0, fansByYear: {} });
    const sold = (perTeam[team.id] || 0) + Math.round(getTeamFans(save, team.id) * config.TEAM_JERSEY_RATE);
    record.jerseys[year] = sold;
    record.jerseyTotal += sold;
    record.fansByYear[year] = getTeamFans(save, team.id);
  }
  checkMegaStar(save, fans);
}

// A star bigger than the league: followers of at least MEGASTAR_SHARE of the pool and the honors to go with it. Once he is, he is, until another passes him (a new story each time).
export function checkMegaStar(save, fans) {
  let top = null;
  for (const player of save.playerDatabase) {
    const record = fans.players[player.id];
    if (record !== undefined && (top === null || record.followers > fans.players[top.id].followers)) {
      top = player;
    }
  }
  if (top === null || fans.players[top.id].followers < fans.size * config.MEGASTAR_SHARE || getHonorCount(save, top) < config.MEGASTAR_HONORS) {
    return;
  }
  if (fans.megaStar !== undefined && fans.megaStar !== null && fans.megaStar.playerId === top.id) {
    return;
  }
  const random = createSeededRandom(hashText("mega|" + save.year + "|" + top.id));
  fans.megaStar = { playerId: top.id, year: save.year, moniker: config.MEGASTAR_MONIKERS[Math.floor(random() * config.MEGASTAR_MONIKERS.length)], share: Math.round(fans.players[top.id].followers / fans.size * 100) };
}
