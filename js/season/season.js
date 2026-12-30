import { addGrievances, getImportance } from "./grievances.js";
import { addRefereeCalls, assignCrews, getCrewKey, getCrewPeople } from "../league/referees.js";
import { getPlayerStrength } from "../generation/teamProfile.js";
import { createSeededRandom, hashText } from "../shared/seeded.js";
import { getRosterPlayers } from "../league/rosters.js";
import { playMatch3, summaryOfResult } from "./matchSummary.js";
import { createTournament, startRound, setResult, finishRound, getCircuitPoints } from "./tournament.js";
import { FIRST_PICK, PICK_NOISE, MATCH_SEED_BASE, CUP_TEAMS, TOURNAMENT_ROUNDS, SEASON_STEPS, SEEDED_TOURNAMENTS, CIRCUIT_POINTS_MULTIPLIER, CUP_WINS } from "../../data/league/seasonConfig.js";

// A season of the league (see docs/planned/league.md): four tournaments, then the Cup. This module plays them with the match engine.
// season = { year, step (index in SEASON_STEPS), seeds (pick order of tournament 1), tournaments: [tournament], cup, points: { teamId: circuit points },
//   results: [{ key, number, id, round, from, home, away, score }], stats: { playerId: { winners: totals, consolation: totals } }, ranking: [teamId] | null }
// It holds only plain data, so it saves as it is. The league (teams, players, coaches) is passed in, never kept in the season.

const STAT_FIELDS = ["points", "fgm", "fga", "tpm", "tpa", "ftm", "fta", "assists", "oreb", "dreb", "steals", "blocks", "turnovers", "fouls", "plusMinus"];

export function createSeason(year, teamIds, lastRanking) {
  const points = {};
  for (const id of teamIds) {
    points[id] = 0;
  }
  // Tournament 1 is seeded by last year's ranking (best first). The first season has no last year: the order is drawn from the year.
  let seeds = lastRanking === undefined || lastRanking === null ? null : lastRanking.slice();
  if (seeds === null) {
    const random = createSeededRandom(hashText("firstSeeds|" + year));
    seeds = teamIds.slice().sort(function () { return random() - 0.5; });
  }
  return { year: year, step: 0, seeds: seeds, tournaments: [], cup: null, points: points, results: [], stats: {}, ranking: null, breaks: [], windows: [], tournamentStats: {} };
}

export function getStep(season) {
  return SEASON_STEPS[season.step];
}

// Moves to the next step of the season. Returns the new step, or null after the last.
export function advanceStep(season) {
  if (season.step >= SEASON_STEPS.length - 1) {
    return null;
  }
  season.step += 1;
  return SEASON_STEPS[season.step];
}

// A team's players in playing order (the first five start).
export function getRoster(league, teamId) {
  return getRosterPlayers(league.players, teamId);
}

export function getTeamStrength(league, teamId) {
  const strengths = getRoster(league, teamId).map(getPlayerStrength).sort(function (a, b) { return b - a; }).slice(0, 8);
  return strengths.reduce(function (sum, value) { return sum + value; }, 0) / strengths.length;
}

function addTotals(totals, line, minutes) {
  totals.games += 1;
  totals.minutes += minutes;
  for (const field of STAT_FIELDS) {
    totals[field] += line[field];
  }
}

function emptyTotals() {
  const totals = { games: 0, minutes: 0 };
  for (const field of STAT_FIELDS) {
    totals[field] = 0;
  }
  return totals;
}

// Plays one match with the engine and files the result and the stats. winnersSide says whether it counts for the global leaderboards.
// Returns the game (the engine's result), so the caller can keep the box score or the events of a match it cares about.
// The cap on minutes of a tournament with that rule (see seasonConfig.js), or undefined.
// A league meeting can change it (rules.minutesCap: a number, or null for none).
export function getMinutesCap(key, rules) {
  const step = SEASON_STEPS.find(function (entry) { return key === "t" + entry.number; });
  if (step === undefined || step.minutesCap === undefined) {
    return undefined;
  }
  const cap = rules !== undefined && rules.minutesCap !== undefined ? rules.minutesCap : step.minutesCap;
  return cap === null ? undefined : cap;
}

function playMatch(season, league, key, match, winnersSide, seed, given) {
  const home = league.teams.find(function (team) { return team.id === match.home; });
  const away = league.teams.find(function (team) { return team.id === match.away; });
  const coachOf = function (team) { return league.coaches.find(function (coach) { return coach.id === team.coachId; }); };
  // The referees of the match: the crew of three the round gave it (js/league/referees.js); a league without a save uses all its referees.
  const crew = league.save === undefined ? undefined : getCrewPeople(league.save, getCrewKey(key, match));
  // A game played live on the game page comes in ready (given, a match3 game filed without its frames); every other match is simulated here with match3 (the old engine went to
  // archive/match-v2/ on 29 Dec).
  let game;
  let summary;
  if (given !== undefined && given.log !== undefined) {
    game = given;
    summary = summaryOfResult(given, { home: getRoster(league, home.id).map(function (player) { return player.id; }), away: getRoster(league, away.id).map(function (player) { return player.id; }) });
  } else {
    const played = playMatch3({ home: getRoster(league, home.id), away: getRoster(league, away.id) }, { seed: seed, referees: crew === undefined ? league.referees : crew, minutesCap: getMinutesCap(key, league.rules), foulFloor: league.rules ? league.rules.foulFloor : 0, coaches: { home: coachOf(home), away: coachOf(away) } });
    game = played.result;
    summary = played.summary;
  }
  setResult(match, summary.score.home, summary.score.away);
  const playersById = {};
  for (const player of league.players) {
    playersById[player.id] = player;
  }
  summary.addUnits(playersById);
  summary.addFouls(season);
  if (crew !== undefined) {
    addRefereeCalls(season, summary.getCalls(), crew.map(function (referee) { return referee.id; }));
  }
  addGrievances(season, { grievances: summary.grievances }, getImportance(key, match.round));
  season.results.push({ key: key, number: match.number === undefined ? null : match.number, id: match.id, round: match.round, from: match.from, home: match.home, away: match.away, score: { home: summary.score.home, away: summary.score.away }, seed: seed });
  for (const side of ["home", "away"]) {
    for (const playerId of Object.keys(summary.lines[side])) {
      const line = summary.lines[side][playerId];
      if (season.stats[playerId] === undefined) {
        season.stats[playerId] = { winners: emptyTotals(), consolation: emptyTotals() };
      }
      const minutes = line.minutes;
      addTotals(season.stats[playerId][winnersSide ? "winners" : "consolation"], line, minutes);
      // The same for this tournament alone (its leaders and single-game highs make the news).
      if (season.tournamentStats[key] === undefined) {
        season.tournamentStats[key] = {};
      }
      if (season.tournamentStats[key][playerId] === undefined) {
        season.tournamentStats[key][playerId] = { winners: winnersSide, totals: emptyTotals(), high: { points: 0, assists: 0, rebounds: 0, steals: 0, blocks: 0 } };
      }
      const entry = season.tournamentStats[key][playerId];
      addTotals(entry.totals, line, minutes);
      if (line.points > entry.high.points) {
        entry.highAgainst = side === "home" ? match.away : match.home;
      }
      entry.high.points = Math.max(entry.high.points, line.points);
      entry.high.assists = Math.max(entry.high.assists, line.assists);
      entry.high.rebounds = Math.max(entry.high.rebounds, line.oreb + line.dreb);
      entry.high.steals = Math.max(entry.high.steals, line.steals);
      entry.high.blocks = Math.max(entry.high.blocks, line.blocks);
    }
  }
  return game;
}

// The AI picks the opponent it is most likely to beat: the weakest of those still free, with some noise.
function createPicker(league, season, number) {
  return function (picker, candidates, group) {
    const random = createSeededRandom(hashText("pick|" + season.year + "|" + number + "|" + picker + "|" + group.from + "|" + candidates.length));
    let best = candidates[0];
    let bestValue = Infinity;
    for (const id of candidates) {
      const value = getTeamStrength(league, id) + (random() - 0.5) * 2 * PICK_NOISE;
      if (value < bestValue) {
        bestValue = value;
        best = id;
      }
    }
    return best;
  };
}

// The pick order of tournament n: tournament 1 by last year's ranking (top first), tournament 2 by the finish of tournament 1, tournaments 3 and 4 by the circuit points so far, each with the bottom team first.
export function getPickOrder(season, number) {
  if (number === 1) {
    return season.seeds.slice();
  }
  let best;
  if (number === 2) {
    const previous = season.tournaments[0];
    best = Object.keys(previous.placements).map(Number).sort(function (a, b) { return previous.placements[a] - previous.placements[b]; });
  } else {
    best = Object.keys(season.points).map(Number).sort(function (a, b) { return season.points[b] - season.points[a] || season.seeds.indexOf(a) - season.seeds.indexOf(b); });
  }
  return FIRST_PICK[number] === "bottom" ? best.slice().reverse() : best;
}

// Plays a tournament, one match per step (a generator, so a page can show progress; playTournament below does it all at once). The tournament is kept in the season
// as it goes, so a run that stopped (see options.live) continues where it was. options.picker(teamId, candidates, group) lets a caller choose for a team (return undefined for the AI's pick),
// options.onMatch(match, game) sees every match as it is played (for keeping a box score).
// options.live(match, key, seed) decides how a match is played: undefined simulates it, a game object files that game (a match played on the game page),
// and "stop" ends the run before the match (the generator returns { stopped: match }).
export function* runTournament(season, league, number, options = {}) {
  let tournament = season.tournaments.find(function (entry) { return entry.number === number; });
  if (tournament === undefined) {
    tournament = createTournament(number, getPickOrder(season, number));
    season.tournaments.push(tournament);
  }
  const aiPicker = createPicker(league, season, number);
  while (!tournament.finished) {
    if (!tournament.open) {
      startRound(tournament, function (picker, candidates, group) {
        if (SEEDED_TOURNAMENTS.includes(number)) {
          return candidates[candidates.length - 1];
        }
        const chosen = options.picker === undefined ? undefined : options.picker(picker, candidates, group);
        return candidates.includes(chosen) ? chosen : aiPicker(picker, candidates, group);
      });
      tournament.open = true;
    }
    const matches = tournament.matches.filter(function (match) { return match.round === tournament.round && match.score === null; });
    if (league.save !== undefined) {
      assignCrews(league.save, matches, function (match) { return getCrewKey("t" + number, match); });
    }
    for (const match of matches) {
      match.number = number;
      const seed = MATCH_SEED_BASE + season.year * 1000 + number * 100 + match.id;
      const given = options.live === undefined ? undefined : options.live(match, "t" + number, seed);
      if (given === "stop") {
        return { stopped: match };
      }
      const game = playMatch(season, league, "t" + number, match, match.from === 1, seed, given);
      if (options.onMatch !== undefined) {
        options.onMatch(match, game);
      }
      yield match;
    }
    finishRound(tournament);
    tournament.open = false;
  }
  for (const id of Object.keys(tournament.placements)) {
    season.points[id] += Math.round(getCircuitPoints(tournament.placements[id]) * (CIRCUIT_POINTS_MULTIPLIER[number] || 1));
  }
  return tournament;
}

// The teams by circuit points, best first (ties by the pick order of tournament 1, so the order is always the same).
export function getStandings(season) {
  return Object.keys(season.points).map(Number).sort(function (a, b) {
    return season.points[b] - season.points[a] || season.seeds.indexOf(a) - season.seeds.indexOf(b);
  });
}

// The Cup (a generator like runTournament, with the same options.live): the top teams by circuit points, single elimination, 1 against the last, 2 against the second last and so on in every round.
export function* runCup(season, league, options = {}) {
  if (season.cup === null) {
    season.cup = { teams: getStandings(season).slice(0, CUP_TEAMS), rounds: [], winner: null, alive: null, current: null, count: 0 };
    season.cup.alive = season.cup.teams.slice();
  }
  const cup = season.cup;
  while (cup.alive.length > 1) {
    if (cup.current === null) {
      cup.current = [];
      for (let i = 0; i < cup.alive.length / 2; i++) {
        cup.count += 1;
        cup.current.push({ id: cup.count, number: "cup", round: cup.rounds.length + 1, from: 1, to: 1, home: cup.alive[i], away: cup.alive[cup.alive.length - 1 - i], score: null, winner: null, loser: null });
      }
    }
    // Every Cup match is a best of three (Ola, 24 Dec): the first to two wins. Each game is played as a match of its own (id = series id * 10 + game number); the second game has
    // the other team at home. match.games keeps the games and match.score the wins, so a series that stopped for a live game continues where it was.
    if (league.save !== undefined) {
      assignCrews(league.save, cup.current.filter(function (match) { return match.score === null; }), function (match) { return "cup:" + match.id; });
    }
    for (const match of cup.current) {
      if (match.score !== null) {
        continue;
      }
      if (match.games === undefined) {
        match.games = [];
        match.wins = { home: 0, away: 0 };
      }
      while (match.wins.home < CUP_WINS && match.wins.away < CUP_WINS) {
        const gameNumber = match.games.length + 1;
        const swap = gameNumber % 2 === 0;
        const gameMatch = { id: match.id * 10 + gameNumber, number: "cup", round: match.round, from: 1, to: 1, home: swap ? match.away : match.home, away: swap ? match.home : match.away, score: null, winner: null, loser: null };
        const seed = MATCH_SEED_BASE + season.year * 1000 + 900 + gameMatch.id;
        const given = options.live === undefined ? undefined : options.live(gameMatch, "cup", seed);
        if (given === "stop") {
          return { stopped: gameMatch };
        }
        const game = playMatch(season, league, "cup", gameMatch, true, seed, given);
        match.games.push({ home: gameMatch.home, away: gameMatch.away, score: { home: gameMatch.score.home, away: gameMatch.score.away } });
        match.wins[gameMatch.winner === match.home ? "home" : "away"] += 1;
        if (options.onMatch !== undefined) {
          options.onMatch(gameMatch, game);
        }
        yield gameMatch;
      }
      setResult(match, match.wins.home, match.wins.away);
    }
    cup.rounds.push(cup.current);
    cup.alive = cup.current.map(function (match) { return match.winner; });
    cup.current = null;
  }
  cup.winner = cup.alive[0];
  return cup;
}

// The same, all at once.
function finish(run) {
  let step = run.next();
  while (!step.done) {
    step = run.next();
  }
  return step.value;
}
export function playTournament(season, league, number, options = {}) {
  return finish(runTournament(season, league, number, options));
}
export function playCup(season, league, options = {}) {
  return finish(runCup(season, league, options));
}

// The final ranking of the season: the Cup winner first, the rest by circuit points (Ola's rule in league.md).
export function finishSeason(season) {
  const standings = getStandings(season);
  season.ranking = [season.cup.winner].concat(standings.filter(function (id) { return id !== season.cup.winner; }));
  return season.ranking;
}

// Plays the whole season at once (every step in order, nothing for a human to decide). Used for tests and for a full simulation.
export function playSeason(season, league, options = {}) {
  for (const number of [1, 2, 3, 4]) {
    playTournament(season, league, number, options);
  }
  playCup(season, league, options);
  finishSeason(season);
  season.step = SEASON_STEPS.length - 1;
  return season;
}
