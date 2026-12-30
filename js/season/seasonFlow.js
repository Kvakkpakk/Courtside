import { publishIssue } from "../media/frontPage.js";
import { runLeagueMeeting } from "../league/meeting.js";
import { updateFanPool, updateFanCounters } from "../media/fans.js";
import { awardTournament, awardCup } from "./awards.js";
import { assignSeasonModes, getModeBoosts, updateCurrentModes } from "../league/seasonMode.js";
import { makePreseasonRankings, settleRankings } from "../media/rankings.js";
import { runTradeWindow } from "../league/trades.js";
import { applyGrievances, getMinuteBoosts, settlePromises, runSeasonRelations } from "../league/command.js";
import { runOffseason } from "../league/offseason.js";
import { getActiveReferees, getCrewKey } from "../league/referees.js";
import { runProgressionBreak } from "../progression/progression.js";
import { runTournament, runCup, finishSeason, advanceStep, getStep, createSeason } from "./season.js";

// Runs the steps of a season on a save (save.season, save.year, save.history). It is async only so a page can paint progress between matches:
// every match is one turn of the loop, and onProgress(done, total) is called after each one.

function getLeague(save) {
  return { save: save, teams: save.teams, players: save.playerDatabase, coaches: save.coaches, referees: getActiveReferees(save), minuteBoost: getAllMinuteBoosts(save), rules: save.rules };
}

// How many matches the current step plays (0 for steps without matches).
export function getStepMatchCount(save) {
  const step = getStep(save.season);
  if (step.kind === "tournament") {
    return save.teams.length / 2 * 4;
  }
  if (step.kind === "cup") {
    return 21;
  }
  return 0;
}

function wait() {
  return new Promise(function (resolve) {
    setTimeout(resolve, 0);
  });
}

async function runSteps(run, total, onProgress) {
  let done = 0;
  let step = run.next();
  while (!step.done) {
    done += 1;
    onProgress(done, total);
    await wait();
    step = run.next();
  }
  return step.value;
}

// The teams whose matches the player plays himself: the coach's team, the team of the player he is, and the sandbox teams. An owner or GM watches his team's match (the engine plays it); the toggle on the season page can simulate it instead.
export function getPlayedTeamIds(save) {
  const seat = save.seat;
  if (seat === undefined || save.livePlay === false) {
    return [];
  }
  if (seat.kind === "coach" || seat.kind === "sandbox" || seat.kind === "owner" || seat.kind === "gm") {
    return seat.teamIds || [];
  }
  if (seat.kind === "player" && !seat.retired) {
    const player = save.playerDatabase.find(function (entry) { return entry.id === seat.playerId; });
    return player !== undefined && player.teamId !== null ? [player.teamId] : [];
  }
  return [];
}

// The hook of the season generators: a match of a played team waits for the game page (season.pending), and when the page has filed its game (season.live) that game is used.
function createLiveHook(save) {
  const played = getPlayedTeamIds(save);
  if (played.length === 0) {
    return undefined;
  }
  const season = save.season;
  return function (match, key, seed) {
    if (!played.includes(match.home) && !played.includes(match.away)) {
      return undefined;
    }
    const id = key + ":" + match.id;
    if (season.live && season.live.id === id) {
      const game = season.live.game;
      season.live = null;
      season.pending = null;
      return game;
    }
    season.pending = { id: id, home: match.home, away: match.away, seed: seed, label: key, crew: (season.crews || {})[getCrewKey(key, match)] };
    return "stop";
  };
}

// Plays the current step and moves to the next one. The player's own matches are simulated here for now (the live game page comes later).
export async function playCurrentStep(save, onProgress = function () {}) {
  const season = save.season;
  const step = getStep(season);
  const league = getLeague(save);
  if (step.kind === "tournament") {
    const result = await runSteps(runTournament(season, league, step.number, { live: createLiveHook(save) }), getStepMatchCount(save), onProgress);
    if (result.stopped !== undefined) {
      return { live: true };
    }
    applyGrievances(save);
    updateCurrentModes(save, step.number);
    awardTournament(save, step.number);
    publishIssue(save, "tournament", { number: step.number, riser: takeBreakNews(season) });
  } else if (step.kind === "cup") {
    const result = await runSteps(runCup(season, league, { live: createLiveHook(save) }), getStepMatchCount(save), onProgress);
    if (result.stopped !== undefined) {
      return { live: true };
    }
    finishSeason(season);
    awardCup(save);
    applyGrievances(save);
    save.promiseReport = settlePromises(save);
    settleRankings(save);
    updateFanPool(save, save.offseasonReport);
    updateFanCounters(save);
    runLeagueMeeting(save, save.fans.lastScores);
    // The relationships move with the season, bars fill, and a bad relationship can end in a firing or a resignation (js/league/command.js).
    // The decisions are made now; they take effect in the staffing market of the offseason, after the draft (js/league/market.js).
    save.pendingStaffChanges = runSeasonRelations(save);
    save.staffReport = [];
    publishIssue(save, "cup");
  } else if (step.kind === "window") {
    // Teams the player runs himself (GM, owner and sandbox seats) are left out; he trades for them by hand.
    const own = save.seat && save.seat.kind !== "coach" && save.seat.kind !== "player" && save.seat.kind !== "owner" ? save.seat.teamIds : [];
    season.windows.push({ step: season.step, trades: runTradeWindow(save, save.year + "|" + season.step, own) });
  } else if (step.kind === "break") {
    const changes = runProgressionBreak(save.playerDatabase, save.year + "|" + season.step);
    season.breaks.push({ step: season.step, count: changes.length, top: summarizeChanges(save, changes) });
  } else if (step.kind === "offseason") {
    startNextSeason(save);
    return {};
  }
  advanceStep(season);
  return {};
}

// The riser of the last progression break, once (the next front page carries it).
function takeBreakNews(season) {
  const last = season.breaks[season.breaks.length - 1];
  if (last === undefined || last.published === true) {
    return undefined;
  }
  last.published = true;
  return last.top;
}

// The biggest rises of a break, for its screen: the sum of a player's gains, best first.
function summarizeChanges(save, changes) {
  const totals = new Map();
  for (const change of changes) {
    const entry = totals.get(change.playerId) || { playerId: change.playerId, total: 0, stats: [] };
    entry.total += change.to - change.from;
    entry.stats.push({ stat: change.stat, from: change.from, to: change.to });
    totals.set(change.playerId, entry);
  }
  return Array.from(totals.values()).sort(function (a, b) { return b.total - a.total; }).slice(0, 12).map(function (entry) {
    entry.stats.sort(function (a, b) { return (b.to - b.from) - (a.to - a.from); });
    entry.stats = entry.stats.slice(0, 3);
    return entry;
  });
}

// A new season: this one goes into the history, the offseason runs (age, retirements, contracts, draft, free agency), and the ranking seeds tournament 1 of the next.
export function startNextSeason(save) {
  const old = save.season;
  save.history.push({
    year: save.year,
    ranking: old.ranking,
    cupWinner: old.cup.winner,
    points: old.points,
    placements: old.tournaments.map(function (tournament) { return tournament.placements; }),
  });
  save.offseasonReport = runOffseason(save);
  save.year += 1;
  save.season = createSeason(save.year, save.teams.map(function (team) { return team.id; }), old.ranking);
  if (save.journalists) {
    makePreseasonRankings(save);
    assignSeasonModes(save);
    // Two issues: the draft, and "extra, extra" (an owner sale as the big story, with the board winners and losers; "draftWatch" no longer has events, so it is skipped).
    publishIssue(save, "draftWatch", { report: save.offseasonReport });
    publishIssue(save, "offseason", { report: save.offseasonReport });
    publishIssue(save, "extra", { report: save.offseasonReport });
  }
}

// Promise boosts and the mode boosts together: the larger of the two for a player.
function getAllMinuteBoosts(save) {
  const boosts = getModeBoosts(save);
  const promised = getMinuteBoosts(save);
  for (const [id, points] of Object.entries(promised)) {
    boosts[id] = Math.max(boosts[id] || 0, points);
  }
  return boosts;
}
