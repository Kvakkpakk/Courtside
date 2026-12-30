import { enableFit, makeTabs } from "../shared/fit.js";
import { getHonors, getWinYears, getMarks } from "../season/awards.js";
import { makeCabinet } from "./trophyCabinet.js";
import { getYearLabel } from "../shared/years.js";
import { getReputation } from "../league/reputation.js";
import { getTeamFans, getTeamLevel, getJerseys, ensureFans } from "../media/fans.js";
import { HONOR_TIERS } from "../../data/league/awardsConfig.js";
import { loadCurrentGame, saveGame, getCurrentSlot } from "../shared/storage.js";
import { getKits } from "../generation/kit.js";
import { getShortName, getFullName } from "../shared/names.js";
import { getPayroll, getAskedSalary, getContractYears } from "../league/contracts.js";
import { getPlayerValue } from "../league/value.js";
import { orderRoster } from "../league/rosters.js";
import { getTeamMode, evaluateTrade, executeTrade } from "../league/trades.js";
import { getFocusPlayerIds, getRosterTeamIds } from "../league/seats.js";
import { SALARY_CAP } from "../../data/league/contractConfig.js";
import { ROSTER_SIZE } from "../../data/league/teamConfig.js";
import { SEASON_STEPS } from "../../data/league/seasonConfig.js";
import { basketballAttributes } from "../../data/player/playerConfig.js";
import { createSeededRandom, hashText } from "../shared/seeded.js";
import { COACH_STATS } from "../../data/league/coachGenerationConfig.js";
import { getStatColor, getCurrentStatColors } from "../shared/statColor.js";

// A team's page (/team.html?id=): roster in playing order with value, salary and contract, payroll against the cap, what the team is looking for,
// the coach, and for a team the player runs as GM, owner or in the sandbox: signing free agents, releasing players and proposing trades (only in a trade window or the offseason).

const save = loadCurrentGame();
const root = document.getElementById("team-page");
const id = Number(new URLSearchParams(location.search).get("id"));
const team = save ? save.teams.find(function (entry) { return entry.id === id; }) : undefined;
const nameToAttribute = new Map(basketballAttributes.map(function (attribute) { return [attribute.name, attribute]; }));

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

// The honors of the team (data/league/awardsConfig.js): the emblem of each tournament it has won, in the color of its tier (5 of one tier are 1 of the next).
function makeHonors(save, teamId) {
  const wrap = make("p", "team-honors");
  const years = getWinYears(save, teamId);
  for (const honor of getHonors(save, teamId)) {
    const group = make("span", "team-honors__group");
    // One symbol per tournament, its color the tier; the hover of a mark lists the years it stands for.
    for (const mark of getMarks(years[honor.award.id] || [])) {
      const glyph = make("span", "team-honors__mark", honor.award.emblem + "\uFE0E");
      glyph.style.color = HONOR_TIERS[mark.tier].color;
      glyph.title = tournamentName(honor.award) + (mark.years.length > 1 ? " (" + mark.years.length + " wins, " + HONOR_TIERS[mark.tier].label + ")" : "") + ": " + mark.years.map(getYearLabel).join(", ");
      group.append(glyph);
    }
    wrap.append(group);
  }
  return wrap;
}

function tournamentName(award) {
  const step = SEASON_STEPS.find(function (entry) { return award.id === "cup" ? entry.kind === "cup" : entry.number === award.number; });
  return step && step.name ? step.name : award.title;
}

// The reputation labels (js/league/reputation.js): hover for the criteria that were met. And the fans and jersey sales of the team.
function makeReputation(save, teamId) {
  const wrap = make("p", "team-reputation");
  for (const label of getReputation(save, teamId)) {
    const chip = make("span", "team-reputation__chip", label.label);
    chip.title = label.criteria;
    wrap.append(chip);
  }
  return wrap;
}

function makeFansLine(save, teamId) {
  const jerseys = getJerseys(save, "team", teamId);
  const level = getTeamLevel(save, teamId);
  const text = "Fans " + getTeamFans(save, teamId).toLocaleString("en-US") + " (" + level.label + ")" + (jerseys.year === null ? "" : " · jerseys sold in year " + jerseys.year + ": " + jerseys.lastSeason.toLocaleString("en-US") + ", all time: " + jerseys.total.toLocaleString("en-US"));
  return make("p", "pcard__line", text);
}

function link(text, href) {
  const anchor = make("a", "", text);
  anchor.href = href;
  return anchor;
}

let lastMessage = "";

function persist() {
  saveGame(getCurrentSlot(), save);
}

function ownsTeam() {
  return getRosterTeamIds(save).includes(team.id);
}

function canTrade() {
  const kind = SEASON_STEPS[save.season.step].kind;
  return kind === "window" || kind === "offseason";
}

let openTab = 0;
enableFit();

function draw() {
  root.replaceChildren();
  const kit = getKits(team).home;
  const roster = orderRoster(save.playerDatabase.filter(function (player) { return player.teamId === team.id; }));
  const payroll = getPayroll(save.playerDatabase, team.id);
  const mode = getTeamMode(save, team);
  const colors = getCurrentStatColors();
  document.title = team.name;

  const head = make("div", "team-head");
  const swatch = make("span", "team-card__kit", String(team.id));
  swatch.style.background = kit.jersey;
  swatch.style.borderColor = kit.trim;
  swatch.style.color = kit.numberColor;
  head.append(swatch);
  const titles = make("div", "");
  titles.append(make("p", "team-head__city", team.city), make("h1", "team-head__name", team.nickname), makeHonors(save, team.id), makeReputation(save, team.id), makeFansLine(save, team.id));
  head.append(titles);
  root.append(head);

  const coach = save.coaches.find(function (entry) { return entry.id === team.coachId; });
  const info = make("p", "pcard__line", "Looking for: " + mode + " · coach " + getShortName(coach) + " (" + COACH_STATS.map(function (stat) { return stat.abbreviation + " " + coach[stat.name]; }).join(", ") + ") · circuit points " + (save.season.points[team.id] || 0));
  root.append(info);
  const cabinet = makeCabinet(save, team.id);

  const rosterTab = make("div", "");
  const capBox = make("div", "cap");
  const capText = make("p", "cap__text", "Payroll " + payroll + " of " + SALARY_CAP + (payroll > SALARY_CAP ? " (over the cap)" : " (" + (SALARY_CAP - payroll) + " room)"));
  const capBar = make("div", "cap__bar");
  const capFill = make("div", "cap__fill" + (payroll > SALARY_CAP ? " cap__fill--over" : ""));
  capFill.style.width = Math.min(100, (100 * payroll) / SALARY_CAP) + "%";
  capBar.append(capFill);
  capBox.append(capText, capBar);
  rosterTab.append(capBox);

  const table = make("table", "season-table");
  const header = make("tr");
  for (const label of ["", "Player", "Pos", "Age", "Value", "Best stats", "Salary", "Years"]) {
    header.append(make("th", ["Value", "Salary", "Years", "Age"].includes(label) ? "num" : "", label));
  }
  table.append(header);
  roster.forEach(function (player, index) {
    const row = make("tr", index < 5 ? "" : "bench");
    row.append(make("td", "", index < 5 ? "▸" : ""));
    const nameCell = make("td", "");
    nameCell.append(link(getShortName(player), "player.html?id=" + player.id));
    row.append(nameCell, make("td", "", player.positions[0].toUpperCase()), make("td", "num", String(player.age)));
    const value = make("td", "num", getPlayerValue(player).toFixed(1));
    row.append(value);
    const best = basketballAttributes.map(function (attribute) { return [attribute, player[attribute.name]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 3);
    const bestCell = make("td", "");
    for (const [attribute, rating] of best) {
      const chip = make("span", "chip", attribute.abbreviation + " " + rating);
      chip.style.color = getStatColor(rating, colors);
      bestCell.append(chip);
    }
    row.append(bestCell, make("td", "num", player.contract ? String(player.contract.salary) : ""), make("td", "num", player.contract ? String(player.contract.years) : ""));
    if (ownsTeam()) {
      const cell = make("td", "");
      const release = make("button", "season-button season-button--quiet season-button--small", "Release");
      release.type = "button";
      release.disabled = !canTrade() || roster.length <= ROSTER_SIZE - 2;
      release.addEventListener("click", function () {
        player.teamId = null;
        player.contract = null;
        persist();
        draw();
      });
      cell.append(release);
      row.append(cell);
    }
    table.append(row);
  });
  rosterTab.append(table);
  rosterTab.append(make("p", "pcard__note", "Roster " + roster.length + " of " + ROSTER_SIZE + ". The first five start, one for each position where possible."));

  const tabs = [{ label: "Roster", element: rosterTab }, { label: "Trophies", element: cabinet }];
  if (ownsTeam()) {
    tabs.push({ label: "You run this team", element: drawGmPanel(roster) });
  }
  root.append(makeTabs(tabs, { id: "team", start: openTab, onOpen: function (index) { openTab = index; } }));
}

function drawGmPanel(roster) {
  const panel = make("section", "season-panel");
  panel.append(make("h2", "", "You run this team"));
  const open = canTrade();
  panel.append(make("p", "", open ? "The window is open: sign free agents, release players and propose trades." : "Signing and trading are closed until the next trade window."));
  const message = make("p", "start-page__message", lastMessage);
  lastMessage = "";
  message.setAttribute("aria-live", "polite");

  // Free agents.
  const free = save.playerDatabase.filter(function (player) { return player.teamId === null && !player.prospect; }).sort(function (a, b) { return getPlayerValue(b) - getPlayerValue(a); }).slice(0, 12);
  panel.append(make("h3", "pcard__group-title", "Best free agents"));
  const random = createSeededRandom(hashText("ask|" + save.year + "|" + team.id));
  const freeTable = make("table", "season-table");
  for (const player of free) {
    const ask = getAskedSalary(player, createSeededRandom(hashText("ask|" + player.id + "|" + save.year)));
    const row = make("tr");
    const nameCell = make("td", "");
    nameCell.append(link(getShortName(player), "player.html?id=" + player.id));
    const button = make("button", "season-button season-button--small", "Sign for " + ask);
    button.type = "button";
    button.disabled = !open || roster.length >= ROSTER_SIZE || getPayroll(save.playerDatabase, team.id) + ask > SALARY_CAP;
    button.addEventListener("click", function () {
      player.teamId = team.id;
      player.contract = { salary: ask, years: getContractYears(player.age, random) };
      persist();
      draw();
    });
    const buttonCell = make("td", "");
    buttonCell.append(button);
    row.append(nameCell, make("td", "", player.positions[0].toUpperCase()), make("td", "num", String(player.age)), make("td", "num", getPlayerValue(player).toFixed(1)), buttonCell);
    freeTable.append(row);
  }
  panel.append(freeTable);

  // A trade: pick a team and one player each side.
  panel.append(make("h3", "pcard__group-title", "Propose a trade (one for one)"));
  const form = make("div", "trade-form");
  const others = save.teams.filter(function (entry) { return entry.id !== team.id; });
  const teamSelect = make("select", "trade-form__select");
  for (const other of others) {
    teamSelect.append(new Option(other.name, String(other.id)));
  }
  const mine = make("select", "trade-form__select");
  for (const player of roster) {
    mine.append(new Option("Send " + getShortName(player) + " (" + player.positions[0].toUpperCase() + ", " + player.age + ", " + getPlayerValue(player).toFixed(0) + ")", String(player.id)));
  }
  const theirs = make("select", "trade-form__select");
  function fillTheirs() {
    theirs.replaceChildren();
    for (const player of save.playerDatabase.filter(function (entry) { return entry.teamId === Number(teamSelect.value); })) {
      theirs.append(new Option("Get " + getShortName(player) + " (" + player.positions[0].toUpperCase() + ", " + player.age + ", " + getPlayerValue(player).toFixed(0) + ")", String(player.id)));
    }
  }
  teamSelect.addEventListener("change", fillTheirs);
  fillTheirs();
  const propose = make("button", "season-button", "Propose");
  propose.type = "button";
  propose.disabled = !open;
  propose.addEventListener("click", function () {
    const other = save.teams.find(function (entry) { return entry.id === Number(teamSelect.value); });
    const result = evaluateTrade(save, team, [Number(mine.value)], other, [Number(theirs.value)]);
    if (!result.legal) {
      message.textContent = "Not possible: " + result.reason;
      return;
    }
    if (result.gainB < 0) {
      message.textContent = other.nickname + " decline: they would lose value (they are " + getTeamMode(save, other) + ").";
      return;
    }
    executeTrade(team, [Number(mine.value)], other, [Number(theirs.value)], save.playerDatabase);
    persist();
    lastMessage = "Done. " + other.nickname + " accept.";
    draw();
  });
  form.append(teamSelect, mine, theirs, propose);
  panel.append(form, message);
  return panel;
}

if (team === undefined) {
  root.append(make("p", "", "No such team."));
} else {
  draw();
}
