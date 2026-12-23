import { generateLeague } from "../js/generation/teamGenerator.js";
import { ROSTER_TEMPLATE, TEAM_COUNT, FREE_AGENT_POOL_SIZE } from "../data/league/teamConfig.js";
import { basketballAttributeNames, positions } from "../data/player/playerConfig.js";

// Builds teams for the simulation harness: teams with the same amount of talent, where a team can be "improved" in one stat or
// in a combination of two stats (Ola: no styles, just improved stats, for example threePoint, or threePoint with offTheDribble).
// Talent is a player's overall: the mean of his 8 best stats (the same measure the team labels use).
// A focus team has FOCUS_PLAYERS players picked for the focus from players of the same overall: from the top FOCUS_POOL_SHARE of
// their position by the focus score (the average of the one or two stats), and the rest are random players of that overall.
// A team with no focus (focus null) is the baseline: all players are random. The set is chosen by createMatchTeam from the fit.

export const TARGET_OVERALL = 69;
export const OVERALL_BAND = 3;
const FOCUS_PLAYERS = 3;
const FOCUS_POOL_SHARE = 0.12;

// The stats used when the harness is asked for all single stats or all pairs: the ones a team scores with or creates with.
// (Defensive stats can be named by hand with --focus.)
export const OFFENSE_STATS = ["threePoint", "midRange", "offTheDribble", "layup", "dunk", "hook", "fadeaway", "ballHandling", "passing", "speed", "strength", "postControl"];

// A focus is a list of one or two stat names. "threePoint+offTheDribble" is [threePoint, offTheDribble].
export function parseFocus(text) {
  return text.split("+").map(function (name) {
    if (!basketballAttributeNames.includes(name)) {
      throw new Error("Unknown stat: " + name);
    }
    return name;
  });
}

export function getFocusName(focus) {
  return focus === null ? "baseline" : focus.join("+");
}

// How well a player fits a focus: the average of its stats.
function getFocusScore(player, focus) {
  return focus.reduce(function (sum, name) {
    return sum + player[name];
  }, 0) / focus.length;
}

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

// The players of many random leagues, with their overall, from which the teams are drawn.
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

// Five players for a focus, one for each position (pg, sg, sf, pf, c), in that order. rng returns a number from 0 up to 1.
// FOCUS_PLAYERS of the positions (picked at random) get a player from the top FOCUS_POOL_SHARE of that position by the focus score,
// the other positions get a random player of that position. All of them are from the same overall band.
export function createFocusPlayers(pool, focus, rng) {
  const band = pool.filter(function (player) {
    return Math.abs(player.overall - TARGET_OVERALL) <= OVERALL_BAND;
  });
  const used = new Set();

  const focusSlots = new Set();
  if (focus !== null) {
    const order = [...positions].sort(function () {
      return rng() - 0.5;
    });
    for (const position of order.slice(0, FOCUS_PLAYERS)) {
      focusSlots.add(position);
    }
  }

  return positions.map(function (position) {
    const ofPosition = band.filter(function (player) {
      return player.positions[0] === position;
    });
    let candidates = ofPosition;
    if (focusSlots.has(position)) {
      const ranked = [...ofPosition].sort(function (a, b) {
        return getFocusScore(b, focus) - getFocusScore(a, focus);
      });
      candidates = ranked.slice(0, Math.ceil(ranked.length * FOCUS_POOL_SHARE));
    }
    return pickRandom(candidates, 1, rng, used)[0];
  });
}
