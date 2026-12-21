import { generateLeague } from "../js/generation/teamGenerator.js";
import { ROSTER_TEMPLATE, TEAM_COUNT, FREE_AGENT_POOL_SIZE } from "../data/league/teamConfig.js";
import { basketballAttributeNames } from "../data/player/playerConfig.js";

// Builds teams of different styles with the same amount of talent, for the simulation harness.
// Talent is a player's overall: the mean of his 8 best stats (the same measure the team labels use).
// A style team has STYLE_PLAYERS players picked for the style from players of the same overall,
// and the rest are random players of that overall. The set is chosen by createMatchTeam from the fit.

export const TARGET_OVERALL = 69;
export const OVERALL_BAND = 3;
const STYLE_PLAYERS = 3;
const STYLE_POOL_SHARE = 0.12;

// A style is a score for how much a player suits it.
export const styles = {
  balanced: null,
  threePoint: function (player) {
    return player.threePoint * 0.8 + player.midRange * 0.2;
  },
  post: function (player) {
    return (player.hook + player.fadeaway) * 0.3 + (player.layup + player.dunk) * 0.2;
  },
  drive: function (player) {
    return player.offTheDribble * 0.4 + player.layup * 0.3 + player.ballHandling * 0.3;
  },
};

export function getOverall(player) {
  const ratings = basketballAttributeNames.map(function (name) {
    return player[name];
  }).sort(function (a, b) {
    return b - a;
  });
  return ratings.slice(0, 8).reduce(function (sum, rating) {
    return sum + rating;
  }, 0) / 8;
}

// The players of many random leagues, with their overall, from which style teams are drawn.
export function createPlayerPool(leagueCount) {
  const pool = [];
  for (let i = 0; i < leagueCount; i++) {
    const league = generateLeague(TEAM_COUNT, ROSTER_TEMPLATE, FREE_AGENT_POOL_SIZE);
    for (const player of league.players) {
      if (player.teamId !== null) {
        pool.push({ ...player, id: pool.length, overall: getOverall(player) });
      }
    }
  }
  return pool;
}

function pickRandom(list, count, rng, used) {
  const picked = [];
  let guard = 0;
  while (picked.length < count && guard++ < 1000) {
    const player = list[Math.floor(rng() * list.length)];
    if (!used.has(player.id)) {
      used.add(player.id);
      picked.push(player);
    }
  }
  return picked;
}

// Five players for a style. rng returns a number from 0 up to 1.
export function createStylePlayers(pool, styleName, rng) {
  const band = pool.filter(function (player) {
    return Math.abs(player.overall - TARGET_OVERALL) <= OVERALL_BAND;
  });
  const used = new Set();
  const score = styles[styleName];
  let chosen = [];

  if (score !== null) {
    const ranked = [...band].sort(function (a, b) {
      return score(b) - score(a);
    });
    const topShare = ranked.slice(0, Math.ceil(ranked.length * STYLE_POOL_SHARE));
    chosen = pickRandom(topShare, STYLE_PLAYERS, rng, used);
  }
  return [...chosen, ...pickRandom(band, 5 - chosen.length, rng, used)];
}
