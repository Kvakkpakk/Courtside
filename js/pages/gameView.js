import { loadCurrentGame } from "../shared/storage.js";
import { simulateGame, getBoxAt } from "../match/game.js";
import { createSession } from "../match/gameSession.js";
import { loadControls, getKeyType, findOptionByKey } from "../shared/controls.js";
import { getOptionHelp } from "../../data/match/optionHelp.js";
import { describeGame, describeEvent } from "../match/log.js";
import { getCardStrengthOf } from "../match/outcomes.js";
import { basketballAttributes } from "../../data/player/playerConfig.js";
import { COACH_STATS } from "../../data/league/coachGenerationConfig.js";
import { zoneLabels } from "../../data/match/zoneLabels.js";
import { LINEUP_STATS } from "../../data/match/lineupConfig.js";
import { formatHeight } from "../shared/units.js";
import { playtypes } from "../../data/player/playtypes.js";
import { schemes } from "../../data/match/schemes.js";
import { sets } from "../../data/match/sets.js";
import { QUARTERS, POSSESSIONS_PER_TEAM_PER_QUARTER, GAME_MINUTES } from "../../data/match/gameConfig.js";
import { ENERGY_BAR_YELLOW_BELOW, ENERGY_BAR_RED_BELOW } from "../../data/match/staminaConfig.js";

// The game screen: plays a whole game with simulateGame, then replays it possession by possession. The overview shows the five
// on the court of each team with a stamina bar, a click on a player shows his cards and his defender, and the play by play and
// the box score follow the replay.

const REPLAY_STEP_MILLISECONDS = 200;
const RECENT_LINES = 6; // how many lines of what just happened the call panel shows
const REGULATION_POSSESSIONS = QUARTERS * POSSESSIONS_PER_TEAM_PER_QUARTER * 2;

const message = document.getElementById("game-message");
const content = document.getElementById("game-content");
const setupForm = document.getElementById("game-setup");
const homeSelect = document.getElementById("home-select");
const awaySelect = document.getElementById("away-select");
const seedInput = document.getElementById("seed-input");
const view = document.getElementById("game-view");
const homeName = document.getElementById("home-name");
const awayName = document.getElementById("away-name");
const scoreText = document.getElementById("score-text");
const periodText = document.getElementById("period-text");
const slider = document.getElementById("position-slider");
const positionText = document.getElementById("position-text");
const teamsBox = document.getElementById("game-teams");
const lineupBox = document.getElementById("lineup-panel");
const detailBox = document.getElementById("game-detail");
const logBox = document.getElementById("game-log");
const boxBox = document.getElementById("game-box");
const playButton = document.getElementById("play-button");
const modeSelect = document.getElementById("mode-select");
const sideField = document.getElementById("side-field");
const sideSelect = document.getElementById("side-select");
const playerField = document.getElementById("player-field");
const playerSelect = document.getElementById("player-select");
const controlsBox = document.querySelector(".game-controls");
const callPanel = document.getElementById("call-panel");
const callRecent = document.getElementById("call-recent");
const callHint = document.getElementById("call-hint");
const callButtons = document.querySelector("#call-panel .call-panel__actions");
const callTitle = document.getElementById("call-title");
const callText = document.getElementById("call-text");
const callOptions = document.getElementById("call-options");
const confirmButton = document.getElementById("confirm-button");
const undoButton = document.getElementById("undo-button");

const state = { game: null, rosters: {}, teams: [], names: {}, lines: [], index: 0, selectedId: null, timer: null, session: null, step: null, chosen: -1, shownCounts: [], feed: [], revealed: 0, logLimit: Infinity, controlSide: undefined, matchups: null, coaches: {}, controls: loadControls() };

function getName(player) {
  return player.firstName + " " + player.lastName;
}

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

function showMessage(text) {
  message.textContent = text;
  message.hidden = false;
}

function addOption(select, value, text) {
  const option = document.createElement("option");
  option.value = value;
  option.textContent = text;
  select.append(option);
}

function getSnapshot() {
  return state.game.snapshots[state.index];
}

function getPlayer(id) {
  return state.game.sides.home.playersById[id] || state.game.sides.away.playersById[id];
}

function getSideOf(playerId) {
  return state.game.sides.home.playersById[playerId] === undefined ? "away" : "home";
}

function createEnergyBar(energy) {
  const bar = make("span", "game-bar");
  const fill = make("span", "game-bar__fill");
  fill.classList.add(energy >= ENERGY_BAR_YELLOW_BELOW ? "game-bar__fill--green" : energy >= ENERGY_BAR_RED_BELOW ? "game-bar__fill--yellow" : "game-bar__fill--red");
  fill.style.width = Math.round(energy) + "%";
  bar.append(fill);
  return bar;
}

function drawScoreboard() {
  const snapshot = getSnapshot();
  homeName.textContent = state.game.sides.home.name;
  awayName.textContent = state.game.sides.away.name;
  scoreText.textContent = snapshot.score.home + " - " + snapshot.score.away;
  periodText.textContent = snapshot.period;
  positionText.textContent = "Possession " + snapshot.possession + " of " + state.game.possessions;
  slider.value = state.index;
}

function drawTeam(key) {
  const snapshot = getSnapshot();
  const side = state.game.sides[key];
  const info = snapshot[key];
  const column = make("section", "game-team");
  column.append(make("h2", "game-team__title", side.name));
  column.append(make("p", "game-team__note", "Set: " + sets[info.setId].label + ". Defense: " + schemes[info.schemeId].label.toLowerCase() + "."));
  const coach = side.coach;
  const stats = COACH_STATS.map(function (stat) {
    return stat.abbreviation + " " + coach[stat.name];
  }).join(", ");
  column.append(make("p", "game-team__note", "Coach: " + getName(coach) + ", " + coach.age + ". " + stats + "."));

  function addPlayer(id, bench) {
    const player = side.playersById[id];
    const button = make("button", "game-player");
    button.type = "button";
    if (bench) {
      button.classList.add("game-player--bench");
    }
    if (state.selectedId === id) {
      button.classList.add("game-player--selected");
    }
    button.append(make("span", "", player.positions[0].toUpperCase()), make("span", "", getName(player)), createEnergyBar(info.energy[id]));
    button.addEventListener("click", function () {
      state.selectedId = id;
      showTab("lineups");
      draw();
    });
    column.append(button);
  }
  info.lineup.forEach(function (id) {
    addPlayer(id, false);
  });
  side.roster.filter(function (player) {
    return !info.lineup.includes(player.id);
  }).forEach(function (player) {
    addPlayer(player.id, true);
  });
  return column;
}

// The tabs on the right of the game screen: lineups, the bench with energy, and the box score.
function showTab(name) {
  for (const tab of document.querySelectorAll(".game-tabs__tab")) {
    tab.classList.toggle("game-tabs__tab--active", tab.dataset.tab === name);
  }
  for (const panel of document.querySelectorAll(".game-tabs__panel")) {
    panel.hidden = panel.id !== "tab-" + name;
  }
}

for (const tab of document.querySelectorAll(".game-tabs__tab")) {
  tab.addEventListener("click", function () {
    showTab(tab.dataset.tab);
  });
}
document.getElementById("new-game-button").addEventListener("click", function () {
  window.location.reload();
});

function drawDetail() {
  detailBox.replaceChildren();
  if (state.selectedId === null) {
    detailBox.hidden = true;
    return;
  }
  detailBox.hidden = false;
  const snapshot = getSnapshot();
  const player = getPlayer(state.selectedId);
  const key = getSideOf(player.id);
  const onCourt = snapshot[key].lineup.includes(player.id);
  detailBox.append(make("h3", "game-detail__title", getName(player) + " (" + player.positions[0].toUpperCase() + ", energy " + Math.round(snapshot[key].energy[player.id]) + ")"));

  const cards = player.loadout.map(function (cardId) {
    return playtypes[cardId].label + " " + Math.round(100 * getCardStrengthOf(player, cardId)) + "%";
  });
  detailBox.append(make("p", "game-detail__cards", "Cards: " + (cards.length > 0 ? cards.join(", ") : "none")));

  if (!onCourt) {
    detailBox.append(make("p", "", "On the bench."));
  }
  const grid = make("div", "game-detail__grid");
  for (const attribute of basketballAttributes) {
    const stat = make("span", "game-detail__stat");
    stat.append(make("span", "", attribute.label), make("strong", "", String(Math.round(player[attribute.name]))));
    grid.append(stat);
  }
  detailBox.append(grid);
}

function drawLog() {
  const snapshot = getSnapshot();
  logBox.replaceChildren();
  let period = null;
  for (const line of state.lines) {
    if (line.index >= Math.min(snapshot.eventCount, state.logLimit)) {
      break;
    }
    if (line.period !== period) {
      period = line.period;
      logBox.append(make("p", "game-log__period", period));
    }
    const paragraph = make("p");
    paragraph.append(make("span", "game-log__score", line.score.home + "-" + line.score.away), document.createTextNode(line.text));
    logBox.append(paragraph);
  }
  logBox.scrollTop = logBox.scrollHeight;
}

const BOX_COLUMNS = ["Player", "MIN", "PTS", "FG", "FG%", "3P", "3P%", "FT", "OREB", "DREB", "REB", "AST", "STL", "BLK", "TOV", "+/-"];

function formatPercent(made, attempts) {
  return attempts === 0 ? "-" : Math.round((made / attempts) * 100) + "%";
}

function formatPlusMinus(value) {
  return value > 0 ? "+" + value : String(value);
}

function drawBox() {
  const snapshot = getSnapshot();
  const box = getBoxAt(state.game, snapshot.eventCount);
  boxBox.replaceChildren();
  for (const key of ["home", "away"]) {
    const side = state.game.sides[key];
    boxBox.append(make("h3", "game-team__title", side.name + " " + snapshot.score[key]));
    const table = make("table", "game-table");
    const head = make("tr");
    for (const title of BOX_COLUMNS) {
      head.append(make("th", "", title));
    }
    table.append(head);
    const total = { points: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0, oreb: 0, dreb: 0, assists: 0, steals: 0, blocks: 0, turnovers: 0 };
    // Players who played first, most minutes first; the rest are listed as not played.
    const roster = [...side.roster].sort(function (a, b) {
      return box[key][b.id].possessions - box[key][a.id].possessions;
    });
    for (const player of roster) {
      const line = box[key][player.id];
      const row = make("tr");
      if (line.possessions === 0) {
        row.append(make("td", "", getName(player)));
        const note = make("td", "", "Did not play");
        note.colSpan = BOX_COLUMNS.length - 1;
        row.append(note);
        table.append(row);
        continue;
      }
      for (const name of Object.keys(total)) {
        total[name] += line[name];
      }
      const minutes = Math.round((line.possessions * GAME_MINUTES) / REGULATION_POSSESSIONS);
      const cells = [getName(player) + " (" + player.positions[0].toUpperCase() + ")", minutes, line.points, line.fgm + "/" + line.fga, formatPercent(line.fgm, line.fga), line.tpm + "/" + line.tpa, formatPercent(line.tpm, line.tpa), line.ftm + "/" + line.fta, line.oreb, line.dreb, line.oreb + line.dreb, line.assists, line.steals, line.blocks, line.turnovers, formatPlusMinus(line.plusMinus)];
      for (const cell of cells) {
        row.append(make("td", "", String(cell)));
      }
      table.append(row);
    }
    const totals = make("tr", "game-table__total");
    const cells = ["Total", "", total.points, total.fgm + "/" + total.fga, formatPercent(total.fgm, total.fga), total.tpm + "/" + total.tpa, formatPercent(total.tpm, total.tpa), total.ftm + "/" + total.fta, total.oreb, total.dreb, total.oreb + total.dreb, total.assists, total.steals, total.blocks, total.turnovers, ""];
    for (const cell of cells) {
      totals.append(make("td", "", String(cell)));
    }
    table.append(totals);
    boxBox.append(table);
  }
}

// Both fives on the floor with the ratings that matter in a call. Your team comes first when you play; a click opens the full card.
function drawLineup() {
  const snapshot = getSnapshot();
  const keys = state.controlSide === "away" ? ["away", "home"] : ["home", "away"];
  const abbreviations = Object.fromEntries(basketballAttributes.map(function (attribute) { return [attribute.name, attribute.abbreviation]; }));
  lineupBox.replaceChildren();
  // While a call waits, the defending five stand in the order of the man each guards (the matchup the defense chose, see chooseMatchup),
  // so a row on one team faces the row on the other, and each defender says whom he guards.
  const defenseKey = state.matchups === null ? null : state.matchups.offenseKey === "home" ? "away" : "home";
  const guarded = {};
  let defenderOrder = null;
  if (defenseKey !== null) {
    const attackers = snapshot[state.matchups.offenseKey].lineup;
    const defenders = attackers.map(function (attackerId) {
      return state.matchups.ids[attackerId];
    });
    if (defenders.every(function (id) { return id !== undefined && snapshot[defenseKey].lineup.includes(id); })) {
      defenderOrder = defenders;
      attackers.forEach(function (attackerId) {
        guarded[state.matchups.ids[attackerId]] = attackerId;
      });
    }
  }
  for (const key of keys) {
    const side = state.game.sides[key];
    const table = make("table", "game-table lineup__table");
    const head = make("tr");
    const aligned = key === defenseKey && defenderOrder !== null;
    head.append(make("th", "", side.name), make("th", "", "Pos"), make("th", "", "Hgt"));
    if (aligned) {
      head.append(make("th", "", "Guards"));
    }
    for (const name of LINEUP_STATS) {
      head.append(make("th", "", abbreviations[name]));
    }
    head.append(make("th", "", "En"));
    table.append(head);
    for (const id of aligned ? defenderOrder : snapshot[key].lineup) {
      const player = side.playersById[id];
      const row = make("tr", "lineup__row");
      if (state.selectedId === id) {
        row.classList.add("lineup__row--selected");
      }
      row.append(make("td", "", getName(player)), make("td", "", player.positions[0].toUpperCase()), make("td", "", formatHeight(player.height)));
      if (aligned) {
        row.append(make("td", "", getName(getPlayer(guarded[id])).split(" ").slice(1).join(" ")));
      }
      for (const name of LINEUP_STATS) {
        row.append(make("td", "", String(Math.round(player[name]))));
      }
      row.append(make("td", "", String(Math.round(snapshot[key].energy[id]))));
      row.addEventListener("click", function () {
        state.selectedId = state.selectedId === id ? null : id;
        draw();
      });
      table.append(row);
    }
    lineupBox.append(table);
  }
}

function draw() {
  drawScoreboard();
  teamsBox.replaceChildren(drawTeam("home"), drawTeam("away"));
  drawLineup();
  drawDetail();
  drawLog();
  drawBox();
}

function goTo(index) {
  state.index = Math.max(0, Math.min(state.game.snapshots.length - 1, index));
  draw();
  if (state.index === state.game.snapshots.length - 1) {
    stop();
  }
}

function stop() {
  if (state.timer !== null) {
    clearInterval(state.timer);
    state.timer = null;
  }
  playButton.textContent = "Play";
}

function togglePlay() {
  if (state.timer !== null) {
    stop();
    return;
  }
  if (state.index >= state.game.snapshots.length - 1) {
    state.index = 0;
  }
  playButton.textContent = "Pause";
  state.timer = setInterval(function () {
    goTo(state.index + 1);
  }, REPLAY_STEP_MILLISECONDS);
}

function play() {
  stop();
  const home = state.rosters[homeSelect.value];
  const away = state.rosters[awaySelect.value];
  const teamName = function (id) {
    return state.teams.find(function (team) {
      return String(team.id) === String(id);
    }).name;
  };
  // A team's coach.
  const coachOf = function (id) {
    const team = state.teams.find(function (entry) {
      return String(entry.id) === String(id);
    });
    return team === undefined ? undefined : state.coaches[team.coachId];
  };
  const teams = { home: { name: teamName(homeSelect.value), roster: home, coach: coachOf(homeSelect.value) }, away: { name: teamName(awaySelect.value), roster: away, coach: coachOf(awaySelect.value) } };
  state.selectedId = null;
  document.body.classList.add("game-playing");
  showTab("lineups");
  if (modeSelect.value === "sim") {
    state.session = null;
    state.controlSide = undefined;
    callPanel.hidden = true;
    state.game = simulateGame(teams, { seed: Number(seedInput.value) });
    showReplay();
    return;
  }
  const control = { side: sideSelect.value, mode: modeSelect.value };
  state.controlSide = control.side;
  if (control.mode === "lock") {
    control.playerId = Number(playerSelect.value);
  }
  state.shownCounts = [];
  state.session = createSession(teams, { seed: Number(seedInput.value), control });
  view.hidden = false;
  showStep();
}

// The finished game (or a game played in full sim): the replay controls and the whole log.
function showReplay(atEnd) {
  state.lines = describeGame(state.game, undefined, state.controls.showShotQuality);
  state.index = atEnd === true ? state.game.snapshots.length - 1 : 0;
  slider.max = state.game.snapshots.length - 1;
  state.matchups = null;
  state.logLimit = Infinity;
  controlsBox.hidden = false;
  callPanel.hidden = true;
  view.hidden = false;
  draw();
}

// The game with a human in it: shows the call that waits, or the finished game.
function showStep(fresh = true) {
  const step = state.session.getStep();
  if (step.done) {
    state.game = step.value;
    showReplay(true);
    return;
  }
  const waiting = step.value;
  state.game = waiting.game;
  state.lines = describeGame(state.game, state.controlSide, state.controls.showShotQuality);
  state.index = state.game.snapshots.length - 1;
  state.chosen = -1;
  state.matchups = { offenseKey: waiting.offenseKey, ids: waiting.matchupIds };
  controlsBox.hidden = true;
  buildFeed(waiting);
  // The new lines come one at a time on a click, the first one at once; after an undo they are all there (Ola).
  state.revealed = fresh && state.feed.length > 0 ? 1 : state.feed.length;
  drawFeed(waiting);
}

// The lines since the last call, one click at a time. The call (the question and the options) comes after the last line.
function drawFeed(waiting) {
  const total = state.feed.length;
  const pending = state.revealed < total;
  state.logLimit = pending ? state.feed[state.revealed - 1].eventIndex + 1 : Infinity;
  draw();
  callRecent.replaceChildren();
  for (const entry of state.feed.slice(0, state.revealed).slice(-RECENT_LINES)) {
    callRecent.append(make("p", "", entry.text));
  }
  callRecent.hidden = state.revealed === 0;
  callHint.hidden = !pending;
  callPanel.classList.toggle("call-panel--advancing", pending);
  callHint.textContent = "Click for the next line. " + state.controls.keys.skip.toUpperCase() + " shows all of them.";
  callTitle.hidden = pending;
  callText.hidden = pending;
  callOptions.hidden = pending;
  callButtons.hidden = pending;
  drawCall(waiting);
}

// The next line (a click on the call panel), or all of them (the skip key).
function revealNext(all) {
  if (state.session === null || state.revealed >= state.feed.length) {
    return;
  }
  state.revealed = all ? state.feed.length : state.revealed + 1;
  drawFeed(state.session.getStep().value);
}

// What happened since the last call was shown (the lines of the feed): the outcome of the last answer (a missed gamble, a steal, a shot, the next possession's
// start). The events of the possession that waits are not in the game yet, so they are added. The count of events at each call is kept
// so an undo shows the right lines again.
function buildFeed(waiting) {
  const events = state.game.events.concat(waiting.possessionEvents);
  const call = state.session.getAnswerCount();
  const from = call === 0 ? 0 : state.shownCounts[call - 1];
  state.shownCounts.length = call;
  state.shownCounts[call] = events.length;
  const names = {};
  for (const key of ["home", "away"]) {
    for (const player of state.game.sides[key].roster) {
      names[player.id] = getName(player);
    }
  }
  state.feed = [];
  // The team with the ball in each event: an event of the game has it as its team, the ones of the possession that waits are the waiting team's.
  events.slice(from).forEach(function (event, index) {
    const offenseKey = from + index < state.game.events.length ? event.team : waiting.offenseKey;
    const text = describeEvent(event, names, offenseKey === state.controlSide, state.controls.showShotQuality);
    if (text !== null) {
      state.feed.push({ text, eventIndex: from + index });
    }
  });
}

function getSlotOf(playerId) {
  return state.game.snapshots[state.game.snapshots.length - 1][sideSelect.value].lineup.indexOf(playerId) + 1;
}

const OPENNESS_TEXT = { Smothered: "smothered", Contested: "contested", Open: "open", "Wide open": "wide open" };

// The text of an option on the call panel: what the player sees, only labels (see prompts.js).
function describeOption(prompt, option) {
  const words = function (list) {
    return list.filter(Boolean).join(", ");
  };
  if (option.type === "pass") {
    return { label: "Pass to " + getName(getPlayer(option.receiverId)), detail: words([option.likelihood, option.difficulty, option.openness === undefined ? null : OPENNESS_TEXT[option.openness]]) };
  }
  if (option.type === "shoot") {
    return { label: option.label, detail: words([option.likelihood, option.openness === undefined ? null : OPENNESS_TEXT[option.openness]]) };
  }
  if (option.type === "drive") {
    return { label: option.label, detail: words([option.likelihood, option.target === undefined ? null : "to the " + zoneLabels[option.target].toLowerCase(), option.offset === undefined ? null : "defender " + option.offset.toLowerCase()]) };
  }
  if (option.type === "pickAndRoll" && option.screenerId !== undefined) {
    return { label: option.label, detail: words([option.likelihood, "screen by " + getName(getPlayer(option.screenerId))]) };
  }
  if (option.type === "gamble") {
    return { label: option.label, detail: words([option.likelihood, option.risk]) };
  }
  if (prompt.kind === "stance") {
    return { label: option.label, detail: option.scheme ? "(Play the scheme)" : "" };
  }
  if (option.type === "scheme" && state.controlSide !== undefined) {
    return { label: option.label, detail: schemes[getSnapshot()[state.controlSide].schemeId].label };
  }
  return { label: option.label, detail: words([option.likelihood]) };
}

function describeCall(prompt) {
  const handler = prompt.handlerId === undefined ? null : getName(getPlayer(prompt.handlerId));
  if (prompt.kind === "pick") {
    return { title: handler + " has the ball", text: String(Math.round(prompt.actionsLeft * 10) / 10) + " actions left." };
  }
  if (prompt.kind === "gamble") {
    const defender = getName(getPlayer(prompt.defenderId));
    return prompt.where === "ball"
      ? { title: defender + " guards " + handler, text: "Gamble for the steal, or stay in front?" }
      : { title: defender + " can jump the passing lane", text: handler + " has the ball. Gamble, or stay home?" };
  }
  if (prompt.kind === "double") {
    return { title: getName(getPlayer(prompt.defenderId)) + " can double the post", text: handler + " is posting up." };
  }
  if (prompt.kind === "coverage") {
    return { title: getName(getPlayer(prompt.defenderId)) + " meets a screen", text: handler + " comes off a screen by " + getName(getPlayer(prompt.screenerId)) + ". How do you cover it?" };
  }
  if (prompt.kind === "stance") {
    return { title: getName(getPlayer(prompt.defenderId)) + " guards " + getName(getPlayer(prompt.manId)), text: "He is off the ball. Stay tight, play the gap, or sag off?" };
  }
  if (prompt.kind === "crash") {
    return { title: getName(getPlayer(prompt.playerId)) + " on the shot", text: "Crash the boards, or get back?" };
  }
  return { title: getName(getPlayer(prompt.defenderId)) + " on the shot", text: "Box out, or leak out to run?" };
}

function drawCall(waiting) {
  const prompt = waiting.prompt;
  const described = describeCall(prompt);
  callTitle.textContent = described.title;
  callText.textContent = described.text;
  callOptions.replaceChildren();
  const seen = new Set();
  for (const option of prompt.options) {
    const type = getKeyType(option, getSlotOf);
    const key = state.controls.keys[type];
    const text = describeOption(prompt, option);
    const button = make("button", "match-button call-panel__option");
    button.type = "button";
    button.dataset.index = String(option.index);
    if (key !== undefined && !seen.has(key)) {
      seen.add(key);
      button.append(make("span", "call-panel__key", key.toUpperCase()));
    }
    button.append(document.createTextNode(text.label));
    if (text.detail) {
      button.append(make("span", "call-panel__detail", text.detail));
    }
    const help = getOptionHelp(prompt, option);
    if (help !== "") {
      button.append(make("span", "call-panel__help", help));
    }
    button.addEventListener("click", function () {
      choose(option.index);
    });
    callOptions.append(button);
  }
  confirmButton.hidden = !state.controls.confirm;
  confirmButton.disabled = true;
  undoButton.hidden = !state.controls.undo;
  undoButton.disabled = state.session.getAnswerCount() === 0;
  callPanel.hidden = false;
}

// A pick of an option: with the confirm step on it only marks the option, otherwise it counts.
function choose(index) {
  if (state.controls.confirm) {
    state.chosen = index;
    for (const button of callOptions.children) {
      button.classList.toggle("call-panel__option--chosen", Number(button.dataset.index) === index);
    }
    confirmButton.disabled = false;
    return;
  }
  answer(index);
}

function answer(index) {
  state.session.answer(index);
  showStep();
}

function undo() {
  if (state.session !== null && state.session.undo()) {
    showStep(false);
  }
}

function start() {
  const game = loadCurrentGame();
  if (!game || !game.playerDatabase || !game.teams) {
    showMessage("No game loaded. Start a new game or load a save from the main menu.");
    return;
  }
  if (game.coaches === undefined) {
    showMessage("This save has no coaches. Start a new game.");
    return;
  }
  state.teams = game.teams;
  for (const coach of game.coaches) {
    state.coaches[coach.id] = coach;
  }
  for (const player of game.playerDatabase) {
    if (player.teamId !== null && player.teamId !== undefined) {
      (state.rosters[player.teamId] = state.rosters[player.teamId] || []).push(player);
    }
  }
  for (const id of Object.keys(state.rosters)) {
    state.rosters[id].sort(function (a, b) {
      return a.id - b.id;
    });
  }
  for (const team of game.teams) {
    addOption(homeSelect, team.id, team.name);
    addOption(awaySelect, team.id, team.name);
  }
  homeSelect.value = game.teams[0].id;
  awaySelect.value = game.teams[1].id;
  content.hidden = false;
}

setupForm.addEventListener("submit", function (event) {
  event.preventDefault();
  if (homeSelect.value === awaySelect.value) {
    showMessage("Pick two different teams.");
    return;
  }
  message.hidden = true;
  play();
});
slider.addEventListener("input", function () {
  stop();
  goTo(Number(slider.value));
});
document.getElementById("start-button").addEventListener("click", function () {
  stop();
  goTo(0);
});
document.getElementById("back-button").addEventListener("click", function () {
  stop();
  goTo(state.index - 1);
});
document.getElementById("forward-button").addEventListener("click", function () {
  stop();
  goTo(state.index + 1);
});
document.getElementById("end-button").addEventListener("click", function () {
  stop();
  goTo(state.game.snapshots.length - 1);
});
playButton.addEventListener("click", togglePlay);

function fillPlayers() {
  const roster = state.rosters[sideSelect.value === "home" ? homeSelect.value : awaySelect.value] || [];
  playerSelect.replaceChildren();
  for (const player of roster) {
    addOption(playerSelect, player.id, getName(player) + " (" + player.positions[0].toUpperCase() + ")");
  }
}

function updateModeFields() {
  const interactive = modeSelect.value !== "sim";
  sideField.hidden = !interactive;
  playerField.hidden = modeSelect.value !== "lock";
  if (modeSelect.value === "lock") {
    fillPlayers();
  }
}

modeSelect.addEventListener("change", updateModeFields);
sideSelect.addEventListener("change", updateModeFields);
homeSelect.addEventListener("change", updateModeFields);
awaySelect.addEventListener("change", updateModeFields);
confirmButton.addEventListener("click", function () {
  if (state.chosen >= 0) {
    answer(state.chosen);
  }
});
undoButton.addEventListener("click", undo);
callPanel.addEventListener("click", function (event) {
  if (state.revealed < state.feed.length && !(event.target instanceof HTMLButtonElement)) {
    revealNext(false);
  }
});

// Shortcut keys: only while a call waits, and not while typing in a field.
document.addEventListener("keydown", function (event) {
  if (state.session === null || callPanel.hidden || event.ctrlKey || event.metaKey || event.altKey) {
    return;
  }
  const target = event.target;
  if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement) {
    return;
  }
  const waiting = state.session.getStep().value;
  if (state.revealed < state.feed.length) {
    if (event.key.toLowerCase() === state.controls.keys.skip) {
      event.preventDefault();
      revealNext(true);
    }
    return;
  }
  if (state.controls.confirm && event.key === "Enter") {
    if (state.chosen >= 0) {
      event.preventDefault();
      answer(state.chosen);
    }
    return;
  }
  if (event.key.length !== 1) {
    return;
  }
  const index = findOptionByKey(state.controls, waiting.prompt.options, getSlotOf, event.key);
  if (index >= 0) {
    event.preventDefault();
    choose(index);
  }
});

// The Settings screen is open in another tab: its changes count at once.
window.addEventListener("storage", function () {
  state.controls = loadControls();
  if (state.game === null) {
    return;
  }
  state.lines = describeGame(state.game, controlsBox.hidden ? state.controlSide : undefined, state.controls.showShotQuality);
  if (state.session !== null && !state.session.getStep().done) {
    const waiting = state.session.getStep().value;
    buildFeed(waiting);
    drawFeed(waiting);
  } else {
    draw();
  }
});
start();
updateModeFields();
