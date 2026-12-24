import { getTeamStrength } from "../season/season.js";
import { getShortName, getFullName } from "../shared/names.js";
import { basketballAttributes } from "../../data/player/playerConfig.js";
import { SEASON_STEPS, CIRCUIT_POINTS_TOP, CIRCUIT_POINTS_STEP } from "../../data/league/seasonConfig.js";
import { UPSET_GAP, BLOWOUT_MARGIN, THRILLER_MARGIN, SCORING_NIGHT_MIN, LEADER_MIN_GAMES, SURPRISE_PLACES } from "../../data/media/paperConfig.js";
import { getChangeText } from "../league/meeting.js";
import { FAN_VALUES } from "../../data/media/fanConfig.js";
import { ensureTraits, getWealth } from "../league/personality.js";

// What happened, as a list of events with a newsworthiness from 0 to 1 (docs/planned/media.md). Every paper reads the same events and ranks them by what it values.
// event = { type, base, teamId?, opponentId?, playerId?, slots: {...values the headlines use...} }

export function ordinal(n) {
  const rest = n % 100;
  if (rest >= 11 && rest <= 13) {
    return n + "th";
  }
  return n + (["th", "st", "nd", "rd"][n % 10] || "th");
}

function getLeague(save) {
  return { teams: save.teams, players: save.playerDatabase, coaches: save.coaches };
}

function getStrengthRanks(save) {
  const league = getLeague(save);
  const order = save.teams.map(function (team) { return team.id; }).sort(function (a, b) { return getTeamStrength(league, b) - getTeamStrength(league, a); });
  const ranks = {};
  order.forEach(function (id, index) { ranks[id] = index + 1; });
  return ranks;
}

function teamSlots(save, id, prefix) {
  const team = save.teams.find(function (entry) { return entry.id === id; });
  const key = prefix === undefined ? "" : prefix;
  const slots = {};
  slots[key === "" ? "team" : "team2"] = team.nickname;
  slots[key === "" ? "teamFull" : "team2Full"] = team.name;
  return slots;
}

function perGame(entry) {
  const games = Math.max(1, entry.totals.games);
  return {
    games: entry.totals.games,
    points: entry.totals.points / games,
    assists: entry.totals.assists / games,
    rebounds: (entry.totals.oreb + entry.totals.dreb) / games,
    steals: entry.totals.steals / games,
    blocks: entry.totals.blocks / games,
  };
}

function matchSlots(save, match) {
  const winnerHome = match.winner === match.home;
  const winnerScore = winnerHome ? match.score.home : match.score.away;
  const loserScore = winnerHome ? match.score.away : match.score.home;
  const winner = save.teams.find(function (team) { return team.id === match.winner; });
  const loser = save.teams.find(function (team) { return team.id === match.loser; });
  return { team: winner.nickname, teamFull: winner.name, opp: loser.nickname, oppFull: loser.name, city: winner.city, m: winnerScore - loserScore, score: winnerScore + "-" + loserScore, winnerId: winner.id, loserId: loser.id };
}

function playerEvent(save, type, base, playerId, extra) {
  const player = save.playerDatabase.find(function (entry) { return entry.id === playerId; });
  const team = save.teams.find(function (entry) { return entry.id === player.teamId; });
  const slots = { who: getShortName(player), full: getFullName(player), team: team ? team.nickname : "", teamFull: team ? team.name : "", city: team ? team.city : "" };
  return { type: type, base: base, teamId: team ? team.id : null, playerId: playerId, slots: Object.assign(slots, extra) };
}

// The events of a tournament (number 1 to 4) or the Cup ("cup").
export function getTournamentEvents(save, number) {
  const season = save.season;
  const events = [];
  const ranks = getStrengthRanks(save);
  const label = number === "cup" ? "the Cup" : "tournament " + number;
  if (number === "cup") {
    const series = season.cup.rounds.reduce(function (all, round) { return all.concat(round); }, []);
    const final = series[series.length - 1];
    // The stories look at single games: the games of every series.
    const matches = series.reduce(function (all, entry) { return all.concat((entry.games || []).map(function (game) { return { home: game.home, away: game.away, score: game.score, winner: game.score.home > game.score.away ? game.home : game.away, loser: game.score.home > game.score.away ? game.away : game.home, round: entry.round }; })); }, []);
    const slots = matchSlots(save, final);
    events.push({ type: "cupChampion", base: 1, teamId: final.winner, slots: Object.assign(slots, { tournament: label }) });
    addMatchEvents(save, events, matches, ranks, label);
    return events;
  }
  const tournament = season.tournaments.find(function (entry) { return entry.number === number; });
  const matches = tournament.matches;
  const placements = tournament.placements;
  const champion = Number(Object.keys(placements).find(function (id) { return placements[id] === 1; }));
  events.push({ type: "champion", base: 0.9, teamId: champion, slots: Object.assign(teamSlots(save, champion), { tournament: label, city: save.teams.find(function (t) { return t.id === champion; }).city, points: CIRCUIT_POINTS_TOP }) });
  addMatchEvents(save, events, matches, ranks, label);

  // Teams far above or below their strength rank.
  let best = null;
  let worst = null;
  for (const id of Object.keys(placements)) {
    const diff = ranks[id] - placements[id];
    if (best === null || diff > best.diff) { best = { id: Number(id), diff: diff }; }
    if (worst === null || diff < worst.diff) { worst = { id: Number(id), diff: diff }; }
  }
  if (best.diff >= SURPRISE_PLACES) {
    const slots = Object.assign(teamSlots(save, best.id), { place: ordinal(placements[best.id]), rank: ordinal(ranks[best.id]), tournament: label, city: save.teams.find(function (t) { return t.id === best.id; }).city });
    events.push({ type: "cinderella", base: Math.min(1, 0.45 + best.diff * 0.04), teamId: best.id, slots: slots });
  }
  if (worst.diff <= -SURPRISE_PLACES) {
    const slots = Object.assign(teamSlots(save, worst.id), { place: ordinal(placements[worst.id]), rank: ordinal(ranks[worst.id]), tournament: label, city: save.teams.find(function (t) { return t.id === worst.id; }).city });
    events.push({ type: "flop", base: Math.min(1, 0.45 - worst.diff * 0.04), teamId: worst.id, slots: slots });
  }
  const last = Number(Object.keys(placements).find(function (id) { return placements[id] === save.teams.length; }));
  if (last) {
    const team = save.teams.find(function (t) { return t.id === last; });
    events.push({ type: "winless", base: 0.4, teamId: last, slots: { team: team.nickname, teamFull: team.name, city: team.city, tournament: label } });
  }

  // The fans leave (js/media/fans.js): the pool fell below the crisis line, the one story the whole league shares.
  if (number === "cup" && save.leagueCrisis && save.leagueCrisis.year === save.year) {
    const labels = save.leagueCrisis.worst.map(function (id) { return FAN_VALUES.find(function (value) { return value.id === id; }).label.toLowerCase(); });
    events.push({ type: "fanCrisis", base: 0.95, teamId: null, slots: { size: save.leagueCrisis.size.toLocaleString("en-US"), lost: Math.round((1 - save.leagueCrisis.size / save.leagueCrisis.startSize) * 100), wanted: labels.join(" and ") } });
  }
  // A star bigger than the league (js/media/fans.js, checkMegaStar): the league is his now.
  if (number === "cup" && save.fans && save.fans.megaStar && save.fans.megaStar.year === save.year) {
    const mega = save.fans.megaStar;
    const star = save.playerDatabase.find(function (entry) { return entry.id === mega.playerId; });
    events.push(playerEvent(save, "megaStar", 0.97, mega.playerId, { moniker: mega.moniker, surname: star.lastName, share: mega.share, tournament: "the Cup" }));
  }
  // The league meeting changed a rule (js/league/meeting.js): the owners answer what the fans lack.
  if (number === "cup" && save.meetingReport && save.meetingReport.year === save.year && save.meetingReport.changes.length > 0) {
    // The biggest story first: a change that passed, else a vote that failed.
    const first = save.meetingReport.changes.find(function (entry) { return !entry.failed; }) || save.meetingReport.changes[0];
    const value = FAN_VALUES.find(function (entry) { return entry.id === first.value; });
    const speaker = first.speaker;
    events.push({ type: "leagueMeeting", base: save.meetingReport.crisis ? 0.9 : 0.6, teamId: speaker === null ? null : speaker.teamId, slots: { what: getChangeText(first), wanted: value.label.toLowerCase(), n: save.meetingReport.changes.length, mood: save.meetingReport.crisis ? "an emergency meeting" : "the yearly meeting", votes: first.yes + " to " + (first.total - first.yes), by: speaker === null ? "An owner" : speaker.name, byTeam: speaker === null ? "" : speaker.team, quote: speaker === null ? "" : speaker.line, outcome: first.failed ? "voted down" : "passed", asked: first.reversed ? "to take the rule back" : "to give the fans more " + value.label.toLowerCase() } });
  }
  // Players.
  const stats = season.tournamentStats ? season.tournamentStats["t" + number] || {} : {};
  const lines = Object.keys(stats).map(function (id) { return { id: Number(id), entry: stats[id], per: perGame(stats[id]) }; }).filter(function (line) { return line.per.games >= LEADER_MIN_GAMES; });
  function leader(score) {
    return lines.slice().sort(function (a, b) { return score(b) - score(a); })[0];
  }
  if (lines.length > 0) {
    const star = leader(function (line) { return line.per.points + 1.2 * line.per.rebounds + 1.5 * line.per.assists + 2 * line.per.steals + 2 * line.per.blocks; });
    events.push(playerEvent(save, "star", 0.75, star.id, { ppg: star.per.points.toFixed(1), rpg: star.per.rebounds.toFixed(1), apg: star.per.assists.toFixed(1), tournament: label }));
    const scorer = leader(function (line) { return line.per.points; });
    events.push(playerEvent(save, "leaderPoints", 0.45, scorer.id, { ppg: scorer.per.points.toFixed(1), tournament: label }));
    const passer = leader(function (line) { return line.per.assists; });
    events.push(playerEvent(save, "leaderAssists", 0.42, passer.id, { apg: passer.per.assists.toFixed(1), tournament: label }));
    const boards = leader(function (line) { return line.per.rebounds; });
    events.push(playerEvent(save, "leaderBoards", 0.4, boards.id, { rpg: boards.per.rebounds.toFixed(1), tournament: label }));
    // The roughest player of the season so far (hard and flagrant fouls from the foul boards): what the toughness fans read.
    const fouls = season.foulStats || {};
    const roughest = Object.keys(fouls).map(function (id) { return { id: Number(id), hard: fouls[id].hard + 2 * fouls[id].flagrant + 3 * fouls[id].ejected }; }).sort(function (a, b) { return b.hard - a.hard; })[0];
    if (roughest !== undefined && roughest.hard >= 3 && save.playerDatabase.some(function (entry) { return entry.id === roughest.id; })) {
      events.push(playerEvent(save, "roughPlay", Math.min(0.8, 0.4 + roughest.hard * 0.02), roughest.id, { n: roughest.hard, hard: fouls[roughest.id].hard, tournament: label }));
    }
    const defender = leader(function (line) { return line.per.steals + line.per.blocks; });
    events.push(playerEvent(save, "leaderDefense", 0.4, defender.id, { n: (defender.per.steals + defender.per.blocks).toFixed(1), spg: defender.per.steals.toFixed(1), tournament: label }));
  }
  // The best single game (from the tournament's own single-game highs, whoever played at least one game).
  let night = null;
  for (const id of Object.keys(stats)) {
    if (night === null || stats[id].high.points > night.points) {
      night = { id: Number(id), points: stats[id].high.points, against: stats[id].highAgainst };
    }
  }
  if (night !== null && night.points >= SCORING_NIGHT_MIN) {
    const event = playerEvent(save, "scoringNight", Math.min(1, 0.5 + (night.points - SCORING_NIGHT_MIN) * 0.03), night.id, { n: night.points, opp: (save.teams.find(function (team) { return team.id === night.against; }) || { nickname: "the opposition" }).nickname, tournament: label });
    events.push(event);
  }

  // The last trade window and the last progression break, once.
  const lastWindow = season.windows[season.windows.length - 1];
  if (lastWindow && lastWindow.trades.length > 0 && lastWindow.step === findWindowStep(season, number)) {
    const trade = lastWindow.trades.slice().sort(function (a, b) { return (b.gainA + b.gainB) - (a.gainA + a.gainB); })[0];
    const out = save.playerDatabase.find(function (player) { return player.id === trade.outA[0]; });
    const back = save.playerDatabase.find(function (player) { return player.id === trade.outB[0]; });
    const a = save.teams.find(function (team) { return team.id === trade.teamA; });
    const b = save.teams.find(function (team) { return team.id === trade.teamB; });
    if (out && back && a && b) {
      events.push({ type: "trade", base: 0.5, teamId: a.id, slots: { team: a.nickname, team2: b.nickname, who: getShortName(out), who2: getShortName(back), city: a.city, mode: "looking ahead" } });
    }
  }
  return events;
}

// The step number of the trade window that came right before a tournament.
function findWindowStep(season, number) {
  let count = 0;
  for (let i = 0; i < SEASON_STEPS.length; i++) {
    if (SEASON_STEPS[i].kind === "tournament") {
      count += 1;
      if (count === number) {
        return i - 1;
      }
    }
  }
  return -1;
}

function addMatchEvents(save, events, matches, ranks, label) {
  let upset = null;
  let rout = null;
  let close = null;
  for (const match of matches) {
    if (match.score === null) {
      continue;
    }
    const gap = ranks[match.winner] - ranks[match.loser];
    const margin = Math.abs(match.score.home - match.score.away);
    if (gap >= UPSET_GAP && (upset === null || gap > upset.gap)) { upset = { match: match, gap: gap }; }
    if (margin >= BLOWOUT_MARGIN && (rout === null || margin > rout.margin)) { rout = { match: match, margin: margin }; }
    if (margin <= THRILLER_MARGIN) {
      const weight = (match.round || 1) + (match.from === 1 ? 2 : 0);
      if (close === null || weight > close.weight) { close = { match: match, weight: weight }; }
    }
  }
  if (upset) {
    events.push({ type: "upset", base: Math.min(1, 0.3 + upset.gap * 0.06), teamId: upset.match.winner, opponentId: upset.match.loser, slots: Object.assign(matchSlots(save, upset.match), { gap: upset.gap, tournament: label }) });
  }
  if (rout) {
    events.push({ type: "blowout", base: Math.min(1, 0.3 + rout.margin / 100), teamId: rout.match.winner, opponentId: rout.match.loser, slots: Object.assign(matchSlots(save, rout.match), { tournament: label }) });
  }
  if (close) {
    events.push({ type: "thriller", base: 0.3 + close.weight * 0.07, teamId: close.match.winner, opponentId: close.match.loser, slots: Object.assign(matchSlots(save, close.match), { tournament: label }) });
  }
}

// The offseason: the biggest retirement and the first pick of the draft (from the report that runOffseason makes).
export function getOffseasonEvents(save, report) {
  const events = [];
  const retired = (report.retired || []).slice().sort(function (a, b) { return b.age - a.age; });
  if (retired.length > 0) {
    const entry = retired[0];
    const team = save.teams.find(function (t) { return t.id === entry.teamId; });
    events.push({ type: "retirement", base: 0.6, teamId: team ? team.id : null, slots: { who: entry.name, full: entry.name, age: entry.age, team: team ? team.nickname : "the circuit", teamFull: team ? team.name : "the circuit", city: team ? team.city : "the circuit" } });
  }
  const first = (report.draft || []).find(function (pick) { return pick.pick === 1; });
  if (first) {
    const player = save.playerDatabase.find(function (entry) { return entry.id === first.playerId; });
    const team = save.teams.find(function (t) { return t.id === first.teamId; });
    if (player && team) {
      events.push({ type: "topPick", base: 0.7, teamId: team.id, playerId: player.id, slots: { who: getShortName(player), full: getFullName(player), team: team.nickname, teamFull: team.name, city: team.city } });
    }
  }
  return events;
}

// The pieces of the offseason in the order the news covers them (Ola, 24 Dec): "draftWatch" before the draft (a draft board that changed), "extra" after (X has bought Y: the owner sales). The draft itself, retirements and the top pick are in getOffseasonEvents.
export function getOffseasonPartEvents(save, report, part) {
  const events = [];
  const teamSlots = function (team) { return { team: team.nickname, teamFull: team.name, city: team.city }; };
  const nameOf = function (person) { return person.firstName + " " + person.lastName; };
  if (part === "draftWatch") {
    // No issue before the draft any more (Ola, 24 Dec): the sale and what it did to the boards are one story, in "extra".
    return events;
  }
  const traitNames = ["winning", "development", "financial", "patience"];
  for (const sale of report.ownerSales || []) {
    const team = save.teams.find(function (t) { return t.id === sale.teamId; });
    const buyer = save.staff.find(function (p) { return p.id === sale.boughtId; });
    const seller = save.staff.concat(save.ownerPool || []).find(function (p) { return p.id === sale.soldId; });
    if (!team || !buyer || !seller) {
      continue;
    }
    // The comparison: how rich he is against the old one, and the trait where they differ most.
    const now = ensureTraits(buyer, "owner");
    const was = ensureTraits(seller, "owner");
    const richNow = getWealth(buyer);
    const richWas = getWealth(seller);
    const wealthPart = richNow.level > richWas.level ? "He is richer than the old owner (" + richNow.label + ", where " + seller.lastName + " was " + richWas.label + ")." : richNow.level < richWas.level ? "He has less money than the old owner (" + richNow.label + ", where " + seller.lastName + " was " + richWas.label + ")." : "He is as rich as the old owner (" + richNow.label + ").";
    let widest = traitNames[0];
    for (const trait of traitNames) {
      if (Math.abs(now[trait] - was[trait]) > Math.abs(now[widest] - was[widest])) {
        widest = trait;
      }
    }
    const traitPart = Math.abs(now[widest] - was[widest]) < 12 ? "The two want about the same from the team." : "He cares " + (now[widest] > was[widest] ? "more" : "less") + " about " + widest + " than the old owner.";
    const shifts = (report.boardShifts || []).filter(function (shift) { return shift.teamId === team.id; });
    const effect = shifts.length > 0 ? "It already moved the draft board." : "Nothing is expected to change on the draft board.";
    events.push({ type: "ownerBuys", base: 0.95, teamId: team.id, slots: Object.assign({ who: nameOf(buyer), old: nameOf(seller), compare: wealthPart + " " + traitPart + " " + effect }, teamSlots(team)) });
    for (const shift of shifts.slice(0, 2)) {
      const was2 = save.playerDatabase.find(function (p) { return p.id === shift.wasPlayerId; });
      const now2 = save.playerDatabase.find(function (p) { return p.id === shift.nowPlayerId; });
      if (was2 && now2) {
        // Winner and loser of the shift: the one who moves up the board and the one who drops off it.
        events.push({ type: "boardShift", base: 0.7, teamId: team.id, slots: Object.assign({ who: getShortName(was2), now: getShortName(now2), pick: shift.pick }, teamSlots(team)) });
      }
    }
    if (shifts.length === 0) {
      events.push({ type: "ownerQuiet", base: 0.45, teamId: team.id, slots: Object.assign({ who: nameOf(buyer) }, teamSlots(team)) });
    }
  }
  return events;
}

// The biggest riser of a progression break.
export function getRiserEvent(save, summary) {
  if (!summary || summary.length === 0) {
    return null;
  }
  const top = summary[0];
  const player = save.playerDatabase.find(function (entry) { return entry.id === top.playerId; });
  if (!player) {
    return null;
  }
  const change = top.stats[0];
  const label = basketballAttributes.find(function (entry) { return entry.name === change.stat; }).label.toLowerCase();
  return playerEvent(save, "riser", 0.4 + Math.min(0.3, top.total * 0.02), player.id, { stat: label, from: change.from, to: change.to });
}
