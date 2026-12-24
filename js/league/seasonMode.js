import * as config from "../../data/league/modeConfig.js";
import { ensureTraits } from "./personality.js";
import { getPlayerPotential, getPlayerValue } from "./value.js";
import { getChain, getBond, getEffectiveTrait } from "./command.js";
import { getTeamStrength } from "../season/season.js";

// Season tags and what a coach does with them. See data/league/modeConfig.js and docs/planned/coaching.md.

function getRankOf(save, teamId) {
  if (save.season.expected !== undefined && save.season.expected[teamId] !== undefined) {
    return save.season.expected[teamId];
  }
  const league = { teams: save.teams, players: save.playerDatabase, coaches: save.coaches };
  const order = save.teams.map(function (team) { return { id: team.id, value: getTeamStrength(league, team.id) }; }).sort(function (a, b) { return b.value - a.value; });
  return order.findIndex(function (entry) { return entry.id === teamId; }) + 1;
}

function getYoungPieces(save, teamId, threshold) {
  return save.playerDatabase.filter(function (player) { return player.teamId === teamId; }).sort(function (a, b) { return getPlayerValue(b) - getPlayerValue(a); }).slice(0, config.YOUNG_LOOK)
    .filter(function (player) { return player.age < player.peakAge - config.YOUNG_YEARS && getPlayerPotential(player) >= threshold; });
}

export function getYoungPotentialIds(save, teamId) {
  const potentials = save.playerDatabase.map(getPlayerPotential).sort(function (a, b) { return b - a; });
  const threshold = potentials[Math.floor(potentials.length * config.POTENTIAL_SHARE)];
  return getYoungPieces(save, teamId, threshold).map(function (player) { return player.id; });
}

// The axes of a team: expected rank, young high-potential players, how old the core is against peak age, how far the best player stands above the next four, how deep it is.
export function getTeamAxes(save, teamId, threshold) {
  const roster = save.playerDatabase.filter(function (player) { return player.teamId === teamId; }).sort(function (a, b) { return getPlayerValue(b) - getPlayerValue(a); });
  const top = roster.slice(0, config.TOP_LOOK);
  const values = top.map(getPlayerValue);
  const next = values.slice(1, 5);
  return {
    rank: getRankOf(save, teamId),
    young: getYoungPieces(save, teamId, threshold).map(function (player) { return player.id; }),
    coreAge: top.reduce(function (sum, player) { return sum + (player.age - player.peakAge); }, 0) / Math.max(1, top.length),
    starGap: values[0] - next.reduce(function (sum, value) { return sum + value; }, 0) / Math.max(1, next.length),
    dropOff: values[0] - values[values.length - 1],
  };
}

export function chooseMode(axes, owner) {
  const contenderLimit = config.CONTENDER_RANK + Math.round((owner.winning - 50) / 50 * config.OWNER_RANK_SHIFT);
  const badLimit = config.BAD_RANK - Math.round(((owner.patience - 50) + (owner.development - 50)) / 100 * config.OWNER_RANK_SHIFT);
  if (axes.rank <= contenderLimit) {
    if (axes.starGap >= config.STAR_GAP) {
      return "starDriven";
    }
    if (axes.coreAge >= config.OLD_CORE) {
      return "lastDance";
    }
    if (axes.coreAge <= config.YOUNG_CORE) {
      return "rising";
    }
    return "contender";
  }
  if (axes.rank >= badLimit) {
    if (axes.young.length >= config.YOUNG_NEEDED) {
      return "developing";
    }
    if (axes.coreAge >= config.OLD_CORE && owner.patience >= config.TANK_PATIENCE) {
      return "tanking";
    }
    if (owner.winning >= config.RETOOL_WINNING) {
      return "retooling";
    }
    return "rebuilding";
  }
  if (axes.starGap <= config.DEEP_GAP) {
    return "deep";
  }
  return "middle";
}

// Gives every team its mode: save.season.modes[teamId] = { mode, rank, young, coreAge, starGap }.
export function assignSeasonModes(save) {
  const potentials = save.playerDatabase.map(getPlayerPotential).sort(function (a, b) { return b - a; });
  const threshold = potentials[Math.floor(potentials.length * config.POTENTIAL_SHARE)];
  const modes = {};
  for (const team of save.teams) {
    const owner = ensureTraits(getChain(save, team.id).owner, "owner");
    const axes = getTeamAxes(save, team.id, threshold);
    modes[team.id] = { mode: chooseMode(axes, owner), rank: axes.rank, young: axes.young, coreAge: Math.round(axes.coreAge * 10) / 10, starGap: Math.round(axes.starGap * 10) / 10 };
  }
  save.season.modes = modes;
}

// The style a team plays in at the moment (Ola, 24 Dec): the tag it started with can move through the season. A rebuilding team that is winning starts to see itself as a
// contender, a contender that is losing as middle or rebuilding. After every tournament the rank counts CURRENT_WEIGHT of the way from the expected rank to the
// rank in the circuit points, less for an owner with patience (he sticks to the plan). save.season.modes[id].current is the style; .mode stays the preseason tag.
export function updateCurrentModes(save, afterTournament) {
  const points = save.season.points;
  const order = save.teams.map(function (team) { return team.id; }).sort(function (a, b) { return points[b] - points[a]; });
  const potentials = save.playerDatabase.map(getPlayerPotential).sort(function (a, b) { return b - a; });
  const threshold = potentials[Math.floor(potentials.length * config.POTENTIAL_SHARE)];
  for (const team of save.teams) {
    const tag = save.season.modes[team.id];
    const owner = ensureTraits(getChain(save, team.id).owner, "owner");
    const actual = order.indexOf(team.id) + 1;
    const weight = config.CURRENT_WEIGHT * (1.3 - owner.patience / 100);
    const axes = getTeamAxes(save, team.id, threshold);
    axes.rank = Math.round(tag.rank + (actual - tag.rank) * weight);
    tag.current = chooseMode(axes, owner);
    tag.currentRank = axes.rank;
    // The final push: the teams still in reach of the Cup before the last tournament (set after tournament 3, cleared after the last one).
    tag.hopeful = afterTournament === config.HOPEFUL_TOURNAMENT && Math.abs(points[team.id] - points[order[7]]) <= config.HOPEFUL_GAP;
  }
}

// The coach's likes among the four modes, ranked: [{ mode, score }] best first. Shown in the office as his top three.
export function getCoachLikes(coach) {
  const traits = ensureTraits(coach, "coach");
  return config.MODES.map(function (mode) {
    const like = config.COACH_LIKES[mode.id];
    let score = 0;
    for (const [id, weight] of Object.entries(like.trait)) {
      score += weight * traits[id] / 100;
    }
    for (const [id, weight] of Object.entries(like.stat)) {
      score += weight * (coach[id] === undefined ? 55 : coach[id]) / 100;
    }
    score += like.reputation * (coach.reputation === undefined ? 50 : coach.reputation) / 100;
    return { mode: mode.id, score: score };
  }).sort(function (a, b) { return b.score - a.score; });
}

// The boosts the coaches add from the mode: { playerId: points }. A coach with a loyalty bar to a player pleases him instead (his wanted minutes), before his own mode.
export function getModeBoosts(save) {
  const boosts = {};
  if (save.season.modes === undefined) {
    return boosts;
  }
  for (const team of save.teams) {
    const tag = save.season.modes[team.id];
    const style = tag.current === undefined ? tag.mode : tag.current;
    const chain = getChain(save, team.id);
    const likes = getCoachLikes(chain.coach);
    let favours = config.MODES.find(function (mode) { return mode.id === style; }).favours;
    let conviction = config.CONVICTION_BY_PLACE[likes.findIndex(function (entry) { return entry.mode === style; })];
    const push = tag.hopeful === true;
    if (push && favours !== "top") {
      favours = "top";
      conviction = config.CONVICTION_BY_PLACE[0];
    }
    const roster = save.playerDatabase.filter(function (player) { return player.teamId === team.id; }).sort(function (a, b) { return getPlayerValue(b) - getPlayerValue(a); });
    roster.forEach(function (player, index) {
      let points = 0;
      if (favours === "top" && index < config.CONTENDER_TOP) {
        points = config.MODE_BOOST_POINTS * conviction * (push ? config.HOPEFUL_BOOST_MULT : 1);
      } else if (favours === "young" && tag.young.includes(player.id)) {
        points = config.MODE_BOOST_POINTS * conviction;
      } else if (favours === "young" && player.age < player.peakAge) {
        points = config.MODE_BOOST_POINTS * conviction * 0.5;
      } else if (favours === "vets" && player.age >= player.peakAge) {
        points = config.MODE_BOOST_POINTS * conviction * 0.7;
      }
      const bar = getBond(save, chain.coach.id, player.id).loyalty;
      if (bar >= config.PLEASE_FROM) {
        const wanted = getEffectiveTrait(save, player, "player", "playingTime") / 100;
        points = config.PLEASE_POINTS * (bar / 100) * (0.4 + wanted);
      }
      if (points > 0) {
        boosts[player.id] = points;
      }
    });
  }
  return boosts;
}
