import { enableFit, makeTabs } from "../shared/fit.js";
import { getPlayerAwards } from "../season/awards.js";
import { getYearLabel } from "../shared/years.js";
import { getFollowers, getPlayerLevel, getJerseys } from "../media/fans.js";
import { AWARDS } from "../../data/league/awardsConfig.js";
import { loadCurrentGame, saveGame, getCurrentSlot } from "../shared/storage.js";
import { STAT_GROUPS } from "../../data/player/statGroups.js";
import { basketballAttributes } from "../../data/player/playerConfig.js";
import { getLook } from "../generation/look.js";
import { createPlayerPortrait, createPortraitElement, getCardMood } from "../media/poses.js";
import { getKits } from "../generation/kit.js";

import { getFullName } from "../shared/names.js";
import { formatHeight, formatWeight } from "../shared/units.js";
import { getStatColor, getCurrentStatColors } from "../shared/statColor.js";
import { getPeakLabel, getPotentialGrade } from "../generation/development.js";
import { BEHAVIOR_LEVELS, COACHABILITY_TYPES } from "../../data/player/behaviorConfig.js";
import { getProgress, isMaxed, getAgeBand, getReachableCeiling } from "../progression/progression.js";
import { getPlayerValue } from "../league/value.js";
import { getFocusPlayerIds } from "../league/seats.js";
import { MAXED_MARK_MIN_CEILING } from "../../data/player/progressionConfig.js";
import { getMarketSalary } from "../league/contracts.js";

// The player card: the full name, who he is, his stats in the six groups with a bar for each stat's progress (maxed stats show their ceiling grade),
// his contract and his season. The page is /player.html?id=<player id>.

const save = loadCurrentGame();
const root = document.getElementById("player-card");
const id = Number(new URLSearchParams(location.search).get("id"));
const player = save ? save.playerDatabase.find(function (entry) { return entry.id === id; }) : undefined;

enableFit();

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

if (player === undefined) {
  root.append(make("p", "", "No such player."));
} else {
  draw();
}

function draw() {
  const team = save.teams.find(function (entry) { return entry.id === player.teamId; });
  const progress = getProgress(player);
  const band = getAgeBand(player.age);
  const colors = getCurrentStatColors();
  document.title = getFullName(player);

  const head = make("div", "pcard__head");
  const kit = team ? getKits(team).home : undefined;
  const portrait = createPlayerPortrait(player, team, getCardMood(player, progress), "card", "full", true);
  const avatar = createPortraitElement(portrait.svg);
  avatar.classList.add("pcard__avatar");
  head.append(avatar);
  const who = make("div", "pcard__who");
  who.append(make("h1", "pcard__name", getFullName(player)));
  if (player.nickname) {
    const paper = save.papers ? save.papers.find(function (entry) { return entry.id === player.nickname.paperId; }) : undefined;
    who.append(make("p", "pcard__line", "\u201C" + player.nickname.text + "\u201D" + (paper ? ", named by " + paper.name + " in year " + player.nickname.year : "")));
  }
  who.append(make("p", "pcard__line", player.positions[0].toUpperCase() + " · " + player.age + " years · " + formatHeight(player.height) + " · wingspan " + formatHeight(player.wingspan) + " · " + formatWeight(player.weight)));
  const teamLine = make("p", "pcard__line");
  if (team) {
    const link = make("a", "", team.name);
    link.href = "team.html?id=" + team.id;
    teamLine.append(link);
  } else {
    teamLine.textContent = "Free agent";
  }
  who.append(teamLine);
  who.append(make("p", "pcard__line", getPeakLabel(player.peakAge) + " (peaks at " + Math.round(player.peakAge) + ") · value " + getPlayerValue(player).toFixed(1) + " · " + (COACHABILITY_TYPES.find(function (type) { return type.id === player.coachability; }) || { label: "" }).label + " · moves " + BEHAVIOR_LEVELS[player.drift] + " · screens " + BEHAVIOR_LEVELS[player.screening]));
  if (!player.prospect) {
    const jerseys = getJerseys(save, "player", player.id);
    who.append(make("p", "pcard__line", "Followers " + getFollowers(save, player).toLocaleString("en-US") + " (" + getPlayerLevel(save, player).label + ")" + (jerseys.year === null ? "" : " · jerseys sold in year " + jerseys.year + ": " + jerseys.lastSeason.toLocaleString("en-US") + ", all time: " + jerseys.total.toLocaleString("en-US"))));
  }
  const awards = getPlayerAwards(save, player.id);
  for (const award of AWARDS) {
    if (awards[award.id] !== undefined) {
      who.append(make("p", "pcard__line", award.title + ": " + awards[award.id].map(getYearLabel).join(", ") + ((player.holds || []).includes(award.id) ? " (he carries " + award.item + " until the next edition is done)" : "")));
    }
  }
  if (player.contract) {
    who.append(make("p", "pcard__line", "Contract: " + player.contract.salary + " a year, " + player.contract.years + (player.contract.years === 1 ? " season" : " seasons") + " left (market " + getMarketSalary(getPlayerValue(player)) + ")" + (player.contract.minutes === undefined ? "" : ", " + player.contract.minutes + " minutes a game in the contract")));
  }
  head.append(who);
  root.append(head);

  const grid = make("div", "pcard__groups");
  for (const group of STAT_GROUPS) {
    const box = make("section", "pcard__group");
    box.append(make("h2", "pcard__group-title", group.title));
    for (const name of group.stats) {
      const attribute = basketballAttributes.find(function (entry) { return entry.name === name; });
      const row = make("div", "pcard__stat" + (progress.focus === name ? " pcard__stat--focus" : ""));
      row.append(make("span", "pcard__label", attribute.label));
      const value = make("span", "pcard__value", String(player[name]));
      value.style.color = getStatColor(player[name], colors);
      row.append(value);
      const maxed = isMaxed(player, name) && player.ceilings[name] >= MAXED_MARK_MIN_CEILING;
      const mark = make("span", "pcard__mark", maxed ? "MAX " + getPotentialGrade(player.ceilings[name]) : "");
      mark.title = maxed ? "Maxed out: the ceiling is " + Math.round(player.ceilings[name]) + (getReachableCeiling(player, name) < player.ceilings[name] ? ", age has taken " + Math.round(progress.lost[name]) : "") : "";
      row.append(mark);
      const bar = make("span", "pcard__bar");
      const fill = make("span", "pcard__fill");
      fill.style.width = Math.min(100, (100 * progress.units[name]) / band.barSize) + "%";
      bar.append(fill);
      row.append(bar);
      box.append(row);
    }
    grid.append(box);
  }
  const statsTab = make("div", "");
  const more = make("div", "");
  statsTab.append(grid);
  const focus = progress.focus === null ? "none" : basketballAttributes.find(function (entry) { return entry.name === progress.focus; }).label;
  statsTab.append(make("p", "pcard__note", "Training focus: " + focus + ". Bars show this year's progress toward the next roll (a bar is " + band.barSize + " units at his age)."));

  if (getFocusPlayerIds(save).has(player.id)) {
    const picker = make("select", "trade-form__select");
    picker.append(new Option("No focus", ""));
    const open = basketballAttributes.filter(function (entry) { return !isMaxed(player, entry.name); }).sort(function (a, b) { return (getReachableCeiling(player, b.name) - player[b.name]) - (getReachableCeiling(player, a.name) - player[a.name]); });
    for (const entry of open) {
      picker.append(new Option(entry.label + " (" + player[entry.name] + ", room " + (getReachableCeiling(player, entry.name) - player[entry.name]) + ")", entry.name));
    }
    picker.value = progress.focus === null ? "" : progress.focus;
    picker.addEventListener("change", function () {
      progress.focus = picker.value === "" ? null : picker.value;
      saveGame(getCurrentSlot(), save);
    });
    const line = make("p", "pcard__line", "Choose the training focus: it fills that stat's bar twice as fast. ");
    line.append(picker);
    more.append(line);
  }

  const stats = save.season && save.season.stats[player.id];
  if (stats) {
    const totals = stats.winners;
    const extra = stats.consolation;
    const games = totals.games + extra.games;
    const sum = function (field) { return totals[field] + extra[field]; };
    if (games > 0) {
      more.append(make("h2", "pcard__group-title", "This season"));
      more.append(make("p", "pcard__line", games + " games · " + (sum("minutes") / games).toFixed(1) + " min · " + (sum("points") / games).toFixed(1) + " pts · " + ((sum("oreb") + sum("dreb")) / games).toFixed(1) + " reb · " + (sum("assists") / games).toFixed(1) + " ast · " + (sum("steals") / games).toFixed(1) + " stl · " + (sum("blocks") / games).toFixed(1) + " blk · FG " + (sum("fga") ? (100 * sum("fgm") / sum("fga")).toFixed(0) : 0) + "% · 3P " + (sum("tpa") ? (100 * sum("tpm") / sum("tpa")).toFixed(0) : 0) + "%"));
    }
  }
  const tabs = [{ label: "Stats", element: statsTab }];
  if (more.children.length > 0) {
    tabs.push({ label: "Season and training", element: more });
  }
  root.append(tabs.length > 1 ? makeTabs(tabs, { id: "player" }) : statsTab);

}
