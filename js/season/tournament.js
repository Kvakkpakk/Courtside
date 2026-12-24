import { TOURNAMENT_ROUNDS, CIRCUIT_POINTS_TOP, CIRCUIT_POINTS_STEP } from "../../data/league/seasonConfig.js";

// A tournament is a placement tree: every round, each group of teams splits into winners and losers. A group of 16 plays 8 matches,
// the 8 winners and the 8 losers each play 4, and so on, so after 4 rounds every team has played 4 matches and has its own place from 1 to 16.
// This module only holds the structure. Who plays whom and who wins is decided by the caller (the season), which keeps it testable.
//
// tournament = { number, seeds: [teamId in pick order], round: 0..4, groups: [{ from, to, teams }], matches: [match], placements: { teamId: place } }
// match = { id, round, group (index in the round's groups), from, to (the places the group plays for), home, away, score: { home, away } | null, winner, loser }

export function createTournament(number, seeds) {
  return { number: number, seeds: seeds.slice(), round: 0, groups: [{ from: 1, to: seeds.length, teams: seeds.slice() }], matches: [], placements: {}, finished: false };
}

// The groups play pairs: pickOpponent(teamId, candidates, group) chooses the opponent of each team in pick order (first pick first), the teams left over
// are paired by the same rule. Returns the matches of the next round (they are also added to the tournament).
export function startRound(tournament, pickOpponent) {
  if (tournament.finished || tournament.round >= TOURNAMENT_ROUNDS) {
    throw new Error("The tournament has no more rounds.");
  }
  tournament.round += 1;
  const created = [];
  tournament.groups.forEach(function (group, groupIndex) {
    const order = tournament.seeds.filter(function (id) { return group.teams.includes(id); });
    const free = order.slice();
    while (free.length > 0) {
      const picker = free.shift();
      const choice = pickOpponent(picker, free.slice(), group);
      const opponent = free.includes(choice) ? choice : free[0];
      free.splice(free.indexOf(opponent), 1);
      const match = { id: tournament.matches.length + 1, round: tournament.round, group: groupIndex, from: group.from, to: group.to, home: picker, away: opponent, score: null, winner: null, loser: null };
      tournament.matches.push(match);
      created.push(match);
    }
  });
  return created;
}

export function setResult(match, homeScore, awayScore) {
  match.score = { home: homeScore, away: awayScore };
  match.winner = homeScore > awayScore ? match.home : match.away;
  match.loser = homeScore > awayScore ? match.away : match.home;
}

// Splits every group by this round's results. Needs every match of the round played.
export function finishRound(tournament) {
  const roundMatches = tournament.matches.filter(function (match) { return match.round === tournament.round; });
  if (roundMatches.some(function (match) { return match.score === null; })) {
    throw new Error("The round is not finished.");
  }
  const next = [];
  for (const group of tournament.groups) {
    const winners = roundMatches.filter(function (match) { return group.teams.includes(match.home); }).map(function (match) { return match.winner; });
    const losers = roundMatches.filter(function (match) { return group.teams.includes(match.home); }).map(function (match) { return match.loser; });
    const half = (group.to - group.from + 1) / 2;
    next.push({ from: group.from, to: group.from + half - 1, teams: winners });
    next.push({ from: group.from + half, to: group.to, teams: losers });
  }
  tournament.groups = next;
  if (tournament.round === TOURNAMENT_ROUNDS) {
    for (const group of next) {
      tournament.placements[group.teams[0]] = group.from;
    }
    tournament.finished = true;
  }
}

// Circuit points for a place (1 is the best).
export function getCircuitPoints(place) {
  return Math.max(0, CIRCUIT_POINTS_TOP - (place - 1) * CIRCUIT_POINTS_STEP);
}

// True while a team is in the winners side of its group: the upper half of every split it has been through (place range starts at 1 until it loses).
export function isInWinnersBracket(tournament, teamId) {
  const group = tournament.groups.find(function (entry) { return entry.teams.includes(teamId); });
  return group !== undefined && group.from === 1;
}
