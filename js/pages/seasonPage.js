import { loadCurrentGame, saveGame, getCurrentSlot } from "../shared/storage.js";
import { SEASON_STEPS } from "../../data/league/seasonConfig.js";
import { getStandings } from "../season/season.js";
import { getJobOffers, takeJob } from "../league/market.js";
import { getStepSlogan } from "../season/seasonNames.js";
import { enableFit, bindKeys } from "../shared/fit.js";
import { playCurrentStep, getStepMatchCount } from "../season/seasonFlow.js";
import { getKits } from "../generation/kit.js";
import { getShortName } from "../shared/names.js";
import { basketballAttributes } from "../../data/player/playerConfig.js";

// The season page: the calendar, what is next, the bracket of the latest tournament and the circuit standings.

const save = loadCurrentGame();
if (save === null || save === undefined || save.season === undefined) {
  window.location.href = save ? "home.html" : "index.html";
}

const message = document.getElementById("season-message");
const playButton = document.getElementById("play-button");
const bar = document.getElementById("progress-bar");
const mine = save && save.seat ? save.seat.teamIds : [];

function make(tag, className, text) {
  const element = document.createElement(tag);
  if (className) {
    element.className = className;
  }
  if (text !== undefined) {
    element.textContent = text;
  }
  return element;
}

const teamById = {};
for (const team of save.teams) {
  teamById[team.id] = team;
}

function teamLabel(id, short) {
  const team = teamById[id];
  const dot = make("span", "season-dot");
  const kit = getKits(team).home;
  dot.style.background = kit.jersey;
  dot.style.borderColor = kit.trim;
  const wrap = make("span", "");
  wrap.append(dot, document.createTextNode(short ? team.nickname : team.name));
  return wrap;
}

function drawSteps() {
  const list = document.getElementById("season-steps");
  list.replaceChildren();
  SEASON_STEPS.forEach(function (step, index) {
    const state = index < save.season.step ? "done" : index === save.season.step ? "now" : "next";
    const item = make("li", "season-steps__item season-steps__item--" + state);
    item.append(make("span", "", step.name === undefined ? step.label : (step.kind === "cup" ? step.name : step.label + " · " + step.name) + ": " + getStepSlogan(save, step)));
    let note = "";
    if (step.kind === "tournament" && save.season.tournaments[step.number - 1] && save.season.tournaments[step.number - 1].finished) {
      const placements = save.season.tournaments[step.number - 1].placements;
      const winner = Object.keys(placements).find(function (id) { return placements[id] === 1; });
      note = teamById[winner].nickname;
    } else if (step.kind === "cup" && save.season.cup && save.season.cup.winner) {
      note = teamById[save.season.cup.winner].nickname;
    }
    item.append(make("span", "season-steps__note", note));
    list.append(item);
  });
}

function drawNow() {
  const step = SEASON_STEPS[save.season.step];
  document.getElementById("season-title").textContent = save.leagueName + ", year " + save.year;
  document.getElementById("now-title").textContent = step.label;
  const text = {
    window: "The AI teams trade with each other by what they are looking for (contender, rebuilding or in between).",
    break: "Players develop: every full bar pays out a roll toward the stat's ceiling.",
    tournament: "Sixteen teams, four rounds, every team plays four matches and ends with a place from 1 to 16.",
    cup: "The top " + 8 + " teams by circuit points, single elimination.",
    offseason: "The season is done. Start the next one, seeded by this year's ranking.",
  }[step.kind];
  document.getElementById("now-text").textContent = text;
  drawLiveLine(step);
  playButton.textContent = step.kind === "tournament" || step.kind === "cup" ? "Play " + step.label.toLowerCase() : step.kind === "offseason" ? "Start next season" : "Continue";
}

// The choice of playing your own matches or letting the engine simulate them, and the match that waits.
function drawLiveLine(step) {
  let line = document.getElementById("live-line");
  if (line === null) {
    line = make("p", "pcard__line");
    line.id = "live-line";
    document.getElementById("now-text").after(line);
  }
  line.replaceChildren();
  const seat = save.seat;
  const playsGames = seat !== undefined && (seat.kind === "coach" || seat.kind === "player" || seat.kind === "sandbox" || seat.kind === "owner" || seat.kind === "gm");
  const match = step.kind === "tournament" || step.kind === "cup" ? save.season.pending : null;
  if (!playsGames || (step.kind !== "tournament" && step.kind !== "cup")) {
    return;
  }
  const on = save.livePlay !== false;
  const toggle = make("button", "season-chip" + (on ? " season-chip--on" : ""), on ? (seat.kind === "owner" || seat.kind === "gm" ? "Your matches: watch them" : "Your matches: play them") : "Your matches: simulate them");
  toggle.type = "button";
  toggle.addEventListener("click", function () {
    save.livePlay = !on;
    saveGame(getCurrentSlot(), save);
    drawNow();
  });
  line.append(toggle);
  if (on && match) {
    const names = [match.home, match.away].map(function (id) { return teamById[id].name; });
    line.append(" Next: " + names[0] + " against " + names[1] + ".");
  }
}

function drawBracket() {
  const box = document.getElementById("bracket");
  box.replaceChildren();
  const season = save.season;
  const cup = season.cup;
  let tournament = season.tournaments[season.tournaments.length - 1];
  const title = document.getElementById("bracket-title");
  if (cup && cup.rounds.length > 0 && SEASON_STEPS[season.step].kind !== "tournament") {
    title.textContent = SEASON_STEPS.find(function (step) { return step.kind === "cup"; }).name || "The Cup";
    cup.rounds.forEach(function (round, index) {
      const group = make("div", "bracket__group");
      group.append(make("p", "bracket__title", index === cup.rounds.length - 1 ? "Final" : index === cup.rounds.length - 2 ? "Semifinals" : "Quarterfinals"));
      for (const match of round) {
        group.append(matchRow(match));
      }
      box.append(group);
    });
    return;
  }
  if (tournament === undefined) {
    title.textContent = "Tournament";
    box.append(make("p", "", "No tournament played yet."));
    return;
  }
  const named = SEASON_STEPS.find(function (entry) { return entry.number === tournament.number; });
  title.textContent = "Tournament " + tournament.number + (named !== undefined && named.name !== undefined ? " · " + named.name + " (" + named.season.toLowerCase() + ")" : "");
  for (let round = 1; round <= tournament.round; round++) {
    const group = make("div", "bracket__group");
    group.append(make("p", "bracket__title", "Round " + round));
    let lastRange = "";
    for (const match of tournament.matches.filter(function (entry) { return entry.round === round; })) {
      const range = match.from === match.to ? "Place " + match.from : "Places " + match.from + "\u2013" + match.to;
      if (range !== lastRange && round > 1) {
        group.append(make("p", "bracket__range", range));
      }
      lastRange = range;
      group.append(matchRow(match));
    }
    box.append(group);
  }
}

function matchRow(match) {
  const row = make("div", "bracket__match");
  const home = make("span", match.winner === match.home ? "bracket__win" : "bracket__lose");
  home.append(teamLabel(match.home, true));
  const away = make("span", match.winner === match.away ? "bracket__win" : "bracket__lose");
  away.append(teamLabel(match.away, true));
  const homeScore = make("span", match.winner === match.home ? "bracket__win" : "bracket__lose", match.score ? String(match.score.home) : "");
  const awayScore = make("span", match.winner === match.away ? "bracket__win" : "bracket__lose", match.score ? String(match.score.away) : "");
  row.append(home, homeScore, away, awayScore);
  return row;
}

function drawStandings() {
  const table = document.getElementById("standings");
  table.replaceChildren();
  const head = make("tr");
  for (const label of ["#", "Team", "T1", "T2", "T3", "T4", "Points"]) {
    head.append(make("th", label === "Team" ? "" : "num", label));
  }
  table.append(head);
  getStandings(save.season).forEach(function (id, index) {
    const row = make("tr", mine.includes(id) ? "mine" : "");
    row.append(make("td", "num", String(index + 1)));
    const name = make("td", "");
    const nameLink = make("a", "");
    nameLink.href = "team.html?id=" + id;
    nameLink.append(teamLabel(id, false));
    name.append(nameLink);
    row.append(name);
    for (let n = 0; n < 4; n++) {
      const tournament = save.season.tournaments[n];
      row.append(make("td", "num", tournament && tournament.finished ? String(tournament.placements[id]) : ""));
    }
    row.append(make("td", "num", String(save.season.points[id])));
    table.append(row);
  });
}

const STAT_LABEL = {};
for (const attribute of basketballAttributes) {
  STAT_LABEL[attribute.name] = attribute.abbreviation;
}
const playerById = {};
for (const player of save.playerDatabase) {
  playerById[player.id] = player;
}

function table(headers, rows) {
  const element = make("table", "season-table");
  const head = make("tr");
  for (const label of headers) {
    head.append(make("th", "", label));
  }
  element.append(head);
  for (const cells of rows) {
    const row = make("tr");
    for (const cell of cells) {
      row.append(make("td", "", String(cell)));
    }
    element.append(row);
  }
  return element;
}

// The latest report: the Progression Break just played, or the offseason before this season's first match.
function drawReport() {
  const panel = document.getElementById("report-panel");
  const body = document.getElementById("report-body");
  body.replaceChildren();
  const season = save.season;
  const lastBreak = season.breaks.length > 0 ? season.breaks[season.breaks.length - 1] : null;
  if (lastBreak !== null && season.step - lastBreak.step <= 1) {
    panel.hidden = false;
    document.getElementById("report-title").textContent = "Progression Break: " + lastBreak.count + " rating rises";
    body.append(table(["Player", "Team", "Biggest rises"], lastBreak.top.map(function (entry) {
      const player = playerById[entry.playerId];
      const team = teamById[player.teamId];
      return [getShortName(player) + " (" + player.age + ")", team ? team.nickname : "Free agent", entry.stats.map(function (stat) { return STAT_LABEL[stat.stat] + " " + stat.from + "→" + stat.to; }).join(", ")];
    })));
    return;
  }
  const lastWindow = season.windows.length > 0 ? season.windows[season.windows.length - 1] : null;
  if (lastWindow !== null && season.step - lastWindow.step <= 1) {
    panel.hidden = false;
    document.getElementById("report-title").textContent = lastWindow.trades.length === 0 ? "Trade window: no trades" : "Trade window: " + lastWindow.trades.length + " trades";
    if (lastWindow.trades.length > 0) {
      body.append(table(["Team", "Sends", "Team", "Sends"], lastWindow.trades.map(function (trade) {
        const send = function (id) { const player = playerById[id]; return getShortName(player) + " (" + player.age + ", " + player.positions[0].toUpperCase() + ")"; };
        return [teamById[trade.teamA].nickname + " (" + trade.modeA + ")", send(trade.outA[0]), teamById[trade.teamB].nickname + " (" + trade.modeB + ")", send(trade.outB[0])];
      })));
    }
    return;
  }
  const report = save.offseasonReport;
  if (report !== undefined && season.tournaments.length === 0) {
    panel.hidden = false;
    document.getElementById("report-title").textContent = "Offseason " + report.year + ": " + report.retired.length + " retired, " + report.resigned + " re-signed, " + report.signed.length + " signed as free agents";
    const picks = report.draft.slice(0, 10).map(function (pick) {
      const player = playerById[pick.playerId];
      return [pick.pick, teamById[pick.teamId].nickname, player ? getShortName(player) + " (" + player.age + ")" : "left", pick.signed ? "signed" : "not signed"];
    });
    body.append(make("p", "", "Top of the draft"));
    body.append(table(["Pick", "Team", "Player", ""], picks));
    return;
  }
  panel.hidden = true;
}

// A player who was fired (coach or GM seat) has no team until he takes one of the offers.
function drawJobs() {
  let panel = document.getElementById("job-panel");
  if (panel === null) {
    panel = make("section", "wizard-panel");
    panel.id = "job-panel";
    document.getElementById("season-steps").before(panel);
  }
  panel.replaceChildren();
  const jobless = save.seat !== undefined && save.seat.jobless === true;
  panel.hidden = !jobless;
  playButton.disabled = jobless;
  if (!jobless) {
    return;
  }
  const old = save.teams.find(function (team) { return team.id === save.seat.firedFrom; });
  panel.append(make("h2", "", "You were fired" + (old ? " by " + old.name : "")), make("p", "", "These teams want you. Take one to go on."));
  const cards = make("div", "wizard-cards");
  for (const offer of getJobOffers(save)) {
    const team = save.teams.find(function (entry) { return entry.id === offer.teamId; });
    const tag = save.season.modes === undefined ? undefined : save.season.modes[team.id];
    const button = make("button", "wizard-card");
    button.type = "button";
    button.append(make("span", "wizard-card__title", team.name), make("span", "wizard-card__text", tag === undefined ? "" : "Expected finish " + tag.rank));
    button.addEventListener("click", function () {
      takeJob(save, team.id);
      saveGame(getCurrentSlot(), save);
      drawAll();
    });
    cards.append(button);
  }
  panel.append(cards);
}

function drawAll() {
  drawJobs();
  drawReport();
  drawSteps();
  drawNow();
  drawBracket();
  drawStandings();
}

playButton.addEventListener("click", async function () {
  playButton.disabled = true;
  message.textContent = "";
  const total = getStepMatchCount(save);
  bar.style.width = "0";
  const outcome = await playCurrentStep(save, function (done) {
    bar.style.width = (total === 0 ? 100 : (100 * done) / total) + "%";
    message.textContent = "Match " + done + " of " + total;
  });
  saveGame(getCurrentSlot(), save);
  if (outcome.live) {
    location.href = "./game.html?live=1";
    return;
  }
  for (const player of save.playerDatabase) {
    playerById[player.id] = player;
  }
  message.textContent = "";
  bar.style.width = "0";
  playButton.disabled = false;
  drawAll();
});

if (save && save.season) {
  drawAll();
}


// No scrolling (Ola, 24 Dec): the calendar and the "now" panel stay; the tournament, the standings and the report are three views (keys 1, 2, 3).
enableFit();
{
  const views = document.querySelector(".season-views");
  const buttons = [...views.querySelectorAll("button[data-view]")];
  const reportPanel = document.getElementById("report-panel");
  const reportTab = document.getElementById("report-tab");
  const show = function (view) {
    if (view === "report" && reportPanel.hidden) {
      return;
    }
    views.dataset.view = view;
    for (const button of buttons) {
      button.classList.toggle("fit-tabs__tab--on", button.dataset.view === view);
    }
  };
  const sync = function () {
    reportTab.hidden = reportPanel.hidden;
    if (!reportPanel.hidden) {
      show("report");
    } else if (views.dataset.view === "report") {
      show("tournament");
    }
  };
  new MutationObserver(sync).observe(reportPanel, { attributes: true, attributeFilter: ["hidden"] });
  for (const button of buttons) {
    button.addEventListener("click", function () { show(button.dataset.view); });
  }
  bindKeys({ "1": function () { show("tournament"); }, "2": function () { show("standings"); }, "3": function () { show("report"); } }, "season");
  sync();
}
