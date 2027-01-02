import { loadCurrentGame, saveGame, getCurrentSlot } from "../shared/storage.js";
import { getRosterPlayers } from "../league/rosters.js";
import { getMinutesCap } from "../season/season.js";
import { getPlayedTeamIds } from "../season/seasonFlow.js";
import { buildMatchSetup } from "../season/matchSummary.js";
import { runGame } from "../match3/flow/runGame.js";
import { createSession } from "../match3/flow/humanGame.js";
import { describeLog } from "../log3/describeLog.js";
import { describePrompt, getNameFunction } from "../log3/promptText.js";
import { chooseMatchKits } from "../generation/kit.js";
import { getCourt } from "../generation/court.js";
import { REFEREES } from "../../data/player/coachLookConfig.js";
import { loadControls, saveControls } from "../shared/controls.js";
import { COURT3_SIDE_LAYOUT } from "../../data/match3/court3ViewConfig.js";
import { createPlayback } from "./gameCourt3.js";
import { getShownLines, drawLog, getScoreAt, drawBox, drawLineups, drawPrompt, getBanner, drawLastLines } from "./gamePanels3.js";

// The game page on engine 3 (js/match3/): game.html redirects here. The game is played by the engine (watch, instant sim) or with your answers (whole team, lock to a player);
// the court (js/court3/) and the lines and box follow the court clock, so nothing shows before the court shows it. A live game waits at each prompt until you answer; the court plays
// the possessions you answered on to the next one.
const el = function (id) { return document.getElementById(id); };
const ui = { sideLines: el("side-lines"), strip: document.querySelector(".court-strip"), columnToggle: el("column-toggle"), menuButton: el("menu-button"), mainMenu: el("main-menu"), message: el("game-message"), content: el("game-content"), form: el("game-setup"), home: el("home-select"), away: el("away-select"), seed: el("seed-input"), mode: el("mode-select"), side: el("side-select"), sideField: el("side-field"), player: el("player-select"), playerField: el("player-field"), view: el("game-view"), call: el("call-panel"), log: el("game-log"), box: el("game-box"), lineups: el("lineup-panel"), court: el("game-court"), banner: el("court-banner"), lines: el("court-lines"), drawer: el("game-drawer"), score: el("score-text"), period: el("period-text"), slider: el("position-slider"), time: el("position-text"), play: el("play-button"), undo: el("undo-button") };
// How many of the latest play-by-play lines the strip under the court shows.
const STRIP_LINES = 3;
const app = { save: null, rosters: {}, sides: null, playback: null, session: null, result: null, lines: [], seasonMatch: null, shown: [], lastSample: null, menu: null, docked: false, lineCount: STRIP_LINES };

function show(text) {
  ui.message.textContent = text;
  ui.message.hidden = false;
}

function option(select, value, text) {
  const node = document.createElement("option");
  node.value = value;
  node.textContent = text;
  select.append(node);
}

function getTeam(id) {
  return app.save.teams.find(function (team) { return String(team.id) === String(id); });
}

function getCoach(team) {
  return app.save.coaches.find(function (coach) { return coach.id === team.coachId; });
}

function makeSides() {
  const home = getTeam(ui.home.value);
  const away = getTeam(ui.away.value);
  return { home: { name: home.name, players: app.rosters[home.id] }, away: { name: away.name, players: app.rosters[away.id] }, teams: { home, away } };
}

// What the court clock has shown so far: the lines up to this court time, the score, the box and the five on the floor.
function onTime(recordMs, record) {
  app.shown = getShownLines(app.lines, record.getMarks(), recordMs);
  drawLog(ui.log, app.shown);
  const score = getScoreAt(app.shown);
  ui.score.textContent = score.home + " - " + score.away;
  const last = app.shown[app.shown.length - 1];
  ui.period.textContent = last === undefined ? " Q1" : " " + last.period;
  ui.slider.value = record.duration === 0 ? 0 : Math.round(1000 * recordMs / record.duration);
  app.lastSample = record.sample(recordMs);
  const banner = getBanner(app.shown, record.getEvents(), record.getMarks(), recordMs, getNameFunction(app.sides));
  ui.banner.textContent = banner;
  ui.banner.hidden = banner === "";
  drawLastLines(ui.lines, app.shown, app.lineCount);
  if (!el("tab-box").hidden) {
    drawBox(ui.box, app.sides, record.getEvents(), app.shown.length === 0 ? 0 : app.shown[app.shown.length - 1].index + 1);
  }
  if (!el("tab-lineups").hidden) {
    drawLineups(ui.lineups, app.sides, app.lastSample);
  }
}

// The menus of the hub open over the court from the buttons above it (a second click closes). A call that is due opens its own panel at once and the menu comes back when it is answered.
function updateDrawer() {
  const docked = loadControls().dockPanels;
  if (docked && app.menu === null) {
    app.menu = "log";
  } else if (!docked && app.docked === true) {
    app.menu = null;
  }
  app.docked = docked;
  el("game-screen-hub").classList.toggle("game-screen__hub--docked", docked);
  const open = !ui.call.hidden ? "call" : app.menu;
  const panels = { call: ui.call, log: el("tab-log"), lineups: el("tab-lineups"), box: el("tab-box") };
  for (const key of Object.keys(panels)) {
    panels[key].hidden = key !== open;
  }
  ui.drawer.hidden = open === null;
  if (open === "log") {
    ui.log.scrollTop = ui.log.scrollHeight;
  }
  for (const tab of document.querySelectorAll(".game-tabs__tab")) {
    tab.classList.toggle("game-tabs__tab--active", tab.dataset.tab === app.menu);
  }
  if (app.lastSample !== null) {
    onTime(app.playback.getClock().getView(app.playback.getClock().ms).ms, app.playback.getRecord());
  }
}

function showMenu(name) {
  app.menu = app.menu === name && !loadControls().dockPanels ? null : name;
  updateDrawer();
}

// The lines under the court start at the edge of the court's picture: the half court is narrower than the box, so the strip takes the picture's left edge and width.
function alignStrip() {
  if (app.playback === undefined || app.playback === null) { return; }
  const box = app.playback.court.getPictureBox();
  const strip = ui.strip;
  strip.style.marginLeft = box.left + "px";
  strip.style.width = box.width + "px";
}
// The side layout: see COURT3_SIDE_LAYOUT.
// With the setting "hide the left column" the scoreboard shrinks to a score and the menu button over the court's corner, the controls go under the court, and the menus (play by play,
// lineups, box score) are in the menu button's menu. The setting "latest lines in the left column" moves the lines out of the strip under the court into the column.
function applyLayout() {
  const controls = loadControls();
  const wide = window.innerWidth >= COURT3_SIDE_LAYOUT.minWidthPx && window.innerHeight >= COURT3_SIDE_LAYOUT.minHeightPx;
  const bare = wide && controls.hideSideColumn;
  const side = wide && !bare;
  const linesSide = side && controls.linesPlace === "side";
  ui.view.classList.toggle("game-screen--side", side);
  ui.view.classList.toggle("game-screen--bare", bare);
  ui.view.classList.toggle("game-screen--lines-side", linesSide);
  ui.view.style.setProperty("--side-column", COURT3_SIDE_LAYOUT.columnPx + "px");
  ui.sideLines.hidden = !linesSide;
  (linesSide ? ui.sideLines : ui.strip).append(ui.lines);
  app.lineCount = linesSide ? COURT3_SIDE_LAYOUT.sideLines : STRIP_LINES;
  ui.columnToggle.hidden = !wide;
  ui.columnToggle.textContent = bare ? "Show the left column" : "Hide the left column";
  for (const item of document.querySelectorAll(".game-main-menu__tab")) { item.hidden = !bare; }
  drawLastLines(ui.lines, app.shown, app.lineCount);
}
applyLayout();
window.addEventListener("resize", applyLayout);
ui.court.addEventListener("courtview", alignStrip);
window.addEventListener("resize", alignStrip);
// The court box changes size when the controls move beside or under it, when the window changes and when the menu docks: the strip and the controls follow.
new ResizeObserver(alignStrip).observe(ui.court);

const PLAY_ICON = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M7 4.5l13 7.5-13 7.5z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round" /></svg>';
const PAUSE_ICON = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M8 5v14M16 5v14" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" /></svg>';

// The play button shows what a click does: pause while it plays, play while it is paused.
function setPlayIcon(playing) {
  ui.play.innerHTML = playing ? PAUSE_ICON : PLAY_ICON;
  ui.play.title = playing ? "Pause" : "Play";
  ui.play.setAttribute("aria-label", playing ? "Pause" : "Play");
}

function setMainMenu(open) {
  ui.mainMenu.hidden = !open;
  ui.menuButton.setAttribute("aria-expanded", open ? "true" : "false");
}

function startPlayback() {
  applyLayout();
  const kits = chooseMatchKits(app.sides.teams.home, app.sides.teams.away);
  ui.court.replaceChildren();
  const coaches = { home: getCoach(app.sides.teams.home), away: getCoach(app.sides.teams.away) };
  app.playback = createPlayback(ui.court, { home: app.sides.home.players, away: app.sides.away.players }, kits, { onTime }, { coaches, referees: app.save.referees || REFEREES, style: getCourt(app.sides.teams.home) });
  app.playback.setSpeed(Number(el("speed-select").value));
  app.playback.setViewMode(loadControls().courtView);
  app.playback.setSpaceControl(loadControls().showSpaceControl);
  alignStrip();
  updateDrawer();
}

// The view setting changed in the Settings tab: the court follows at once.
window.addEventListener("storage", function () {
  applyLayout();
  if (app.playback !== undefined && app.playback !== null) { app.playback.setViewMode(loadControls().courtView); app.playback.setSpaceControl(loadControls().showSpaceControl); updateDrawer(); }
});

function showLog(log, options) {
  app.lines = describeLog({ log }, app.sides, { showQuality: loadControls().showShotQuality });
  app.playback.show(log, options);
}

function showPrompt() {
  const step = app.session.getStep();
  ui.call.hidden = false;
  updateDrawer();
  ui.undo.hidden = !app.session.canUndo();
  drawPrompt(ui.call, describePrompt(step, getNameFunction(app.sides)), answer);
  ui.call.append(ui.undo);
}

function answer(id) {
  ui.call.hidden = true;
  updateDrawer();
  app.session.answer(id);
  continueLive();
}

function continueLive() {
  ui.undo.hidden = true;
  const over = app.session.getStep() === null;
  showLog(app.session.getLog(), { from: "previousEnd", play: true, onEnd: over ? finishGame : showPrompt });
}

function undo() {
  if (!app.session.canUndo()) {
    return;
  }
  ui.call.hidden = true;
  updateDrawer();
  app.session.undo();
  app.playback.setSpeed(Number(el("speed-select").value));
  showLog(app.session.getLog(), { from: "end", play: false, onEnd: showPrompt });
}

// A season match: the result goes back to the season without its frames.
function finishGame() {
  const result = app.session === null ? app.result : app.session.getResult();
  if (app.seasonMatch === null || result === null) {
    return;
  }
  const link = el("season-link");
  link.hidden = false;
  link.onclick = function () {
    const { pending, save } = app.seasonMatch;
    save.season.live = { id: pending.id, game: { log: { events: result.log.events, score: result.log.score }, score: result.score, box: result.box, periods: result.periods, possessions: result.possessions } };
    saveGame(getCurrentSlot(), save);
  };
}

function getOptions(pending) {
  const rules = app.save.rules || {};
  const home = getTeam(ui.home.value);
  const away = getTeam(ui.away.value);
  return {
    seed: Number(ui.seed.value),
    referees: pending !== null && pending.crew !== undefined ? pending.crew.map(function (id) { return app.save.referees.find(function (referee) { return referee.id === id; }); }) : app.save.referees || REFEREES,
    minutesCap: pending === null ? undefined : getMinutesCap(pending.label, rules),
    foulFloor: rules.foulFloor || 0,
    coaches: { home: getCoach(home), away: getCoach(away) },
  };
}

function play() {
  app.sides = makeSides();
  const pending = app.seasonMatch === null ? null : app.seasonMatch.pending;
  const options = getOptions(pending);
  const rosters = { home: app.sides.home.players, away: app.sides.away.players };
  ui.home.closest("form").hidden = true;
  ui.view.hidden = false;
  document.body.classList.add("game-playing");
  ui.home.disabled = true;
  el("home-name").textContent = app.sides.home.name;
  el("away-name").textContent = app.sides.away.name;
  ui.log.replaceChildren();
  startPlayback();
  const mode = ui.mode.value;
  if (mode === "team" || mode === "lock") {
    const control = { side: ui.side.value, mode, playerId: mode === "lock" ? Number(ui.player.value) : undefined };
    app.session = createSession(buildMatchSetup(rosters, { ...options, control }));
    app.result = null;
    continueLive();
    return;
  }
  app.session = null;
  app.result = runGame(buildMatchSetup(rosters, options));
  showLog(app.result.log, { from: mode === "sim" ? "end" : "start", play: mode === "watch", onEnd: finishGame });
}

function fillPlayers() {
  const side = ui.side.value === "home" ? ui.home.value : ui.away.value;
  ui.player.replaceChildren();
  for (const player of app.rosters[side] || []) {
    option(ui.player, player.id, player.firstName + " " + player.lastName + " (" + player.positions[0].toUpperCase() + ")");
  }
}

function updateMode() {
  const interactive = ui.mode.value === "team" || ui.mode.value === "lock";
  ui.sideField.hidden = !interactive;
  ui.playerField.hidden = ui.mode.value !== "lock";
  if (ui.mode.value === "lock") {
    fillPlayers();
  }
}

function lockSeasonMatch() {
  const pending = new URLSearchParams(location.search).get("live") === "1" && app.save.season ? app.save.season.pending : null;
  if (!pending) {
    return;
  }
  app.seasonMatch = { save: app.save, pending };
  ui.home.value = pending.home;
  ui.away.value = pending.away;
  ui.seed.value = pending.seed;
  for (const field of [ui.home, ui.away, ui.seed]) {
    field.disabled = true;
  }
  const side = getPlayedTeamIds(app.save).includes(Number(pending.home)) ? "home" : "away";
  ui.side.value = side;
  const seat = app.save.seat;
  ui.mode.value = seat && seat.kind === "player" ? "lock" : seat && (seat.kind === "owner" || seat.kind === "gm") ? "watch" : "team";
  updateMode();
  if (ui.mode.value === "lock") {
    ui.player.value = String(seat.playerId);
  }
}

function bind() {
  ui.form.addEventListener("submit", function (event) {
    event.preventDefault();
    if (ui.home.value === ui.away.value) {
      show("Pick two different teams.");
      return;
    }
    ui.message.hidden = true;
    ui.home.disabled = false;
    play();
  });
  ui.mode.addEventListener("change", updateMode);
  ui.side.addEventListener("change", updateMode);
  ui.play.addEventListener("click", function () {
    app.playback.toggle();
    setPlayIcon(app.playback.getClock().playing);
  });
  setPlayIcon(true);
  // The main menu (Settings, New game, Home, Main menu): the menu button and Esc open and close it; a click outside closes it. Esc first closes an open menu of the court (not a call, which has to be answered).
  ui.menuButton.addEventListener("click", function () { setMainMenu(ui.mainMenu.hidden); });
  document.addEventListener("click", function (event) {
    if (!ui.mainMenu.hidden && !event.target.closest(".game-scoreboard__menu")) { setMainMenu(false); }
  });
  document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape" || event.ctrlKey || event.metaKey || event.altKey) { return; }
    if (ui.mainMenu.hidden && app.menu !== null && ui.call.hidden && !app.docked) { showMenu(app.menu); return; }
    setMainMenu(ui.mainMenu.hidden);
  });
  document.addEventListener("keydown", function (event) {
    const target = event.target;
    if (ui.call.hidden || event.ctrlKey || event.metaKey || event.altKey || target instanceof HTMLInputElement || target instanceof HTMLSelectElement) {
      return;
    }
    const buttons = ui.call.querySelectorAll(".call-panel__option");
    const index = Number(event.key) - 1;
    if (index >= 0 && index < buttons.length) {
      event.preventDefault();
      buttons[index].click();
    } else if (event.key.toLowerCase() === loadControls().keys.skip) {
      app.playback.finish();
    }
  });
  el("restart-button").addEventListener("click", function () { app.playback.seekRecord(0); });
  el("skip-button").addEventListener("click", function () { app.playback.finish(); });
  el("speed-select").addEventListener("change", function () { app.playback.setSpeed(Number(el("speed-select").value)); });
  ui.slider.addEventListener("input", function () { app.playback.seekRecord(app.playback.getRecord().duration * Number(ui.slider.value) / 1000); });
  ui.undo.addEventListener("click", undo);
  ui.columnToggle.addEventListener("click", function () {
    const controls = loadControls();
    controls.hideSideColumn = !controls.hideSideColumn;
    saveControls(controls);
    setMainMenu(false);
    applyLayout();
  });
  for (const item of document.querySelectorAll(".game-main-menu__tab")) {
    item.addEventListener("click", function () { setMainMenu(false); showMenu(item.dataset.tab); });
  }
  el("new-game-button").addEventListener("click", function () { location.reload(); });
  for (const tab of document.querySelectorAll(".game-tabs__tab")) {
    tab.addEventListener("click", function () { showMenu(tab.dataset.tab); });
  }
}

function start() {
  const save = loadCurrentGame();
  if (!save || !save.playerDatabase || !save.teams || save.coaches === undefined) {
    show("No game loaded. Start a new game or load a save from the main menu.");
    return;
  }
  app.save = save;
  const players = save.playerDatabase.filter(function (player) { return player.teamId !== null && player.teamId !== undefined; });
  for (const team of save.teams) {
    app.rosters[team.id] = getRosterPlayers(players, team.id);
    option(ui.home, team.id, team.name);
    option(ui.away, team.id, team.name);
  }
  ui.home.value = save.teams[0].id;
  ui.away.value = save.teams[1].id;
  ui.content.hidden = false;
  bind();
  lockSeasonMatch();
  updateMode();
}

start();
