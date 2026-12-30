import { getMinutesCap } from "../../js/season/season.js";
import { loadCurrentGame, saveGame, getCurrentSlot } from "../../js/shared/storage.js";
import { getPlayedTeamIds } from "../../js/season/seasonFlow.js";
import { simulateGame, getBoxAt } from "../../js/match/game.js";
import { createSession } from "../../js/match/gameSession.js";
import { loadControls, getKeyType, findOptionByKey } from "../../js/shared/controls.js";
import { getOptionHelp } from "../../data/match/optionHelp.js";
import { describeGame, describeEvent } from "../../js/match/log.js";
import { getCardStrengthOf } from "../../js/match/outcomes.js";
import { basketballAttributes } from "../../data/player/playerConfig.js";
import { COACH_STATS } from "../../data/league/coachGenerationConfig.js";
import { zoneLabels } from "../../data/match/zoneLabels.js";
import { LINEUP_STATS } from "../../data/match/lineupConfig.js";
import { formatHeight, formatWeight } from "../../js/shared/units.js";
import { getShortName, getFullName } from "../../js/shared/names.js";
import { setFormResilience, getFormAt, getHeatLevel, getExpression, getCoachExpression } from "../../js/match/form.js";
import { COURT_PLAYED_FRAMES, COURT_MOTION_MAX_EVENTS, COURT_REPLAY_FRAMES, COURT_PHASE_STEP_MILLISECONDS, COURT_TRANSITION_STEP_MILLISECONDS, COURT_STOPPAGE_STEP_MILLISECONDS, COURT_FULL_MIN_Y_FEET, WATCH_MILLISECONDS_PER_LINE } from "./courtViewConfigV1.js";
import { drawCourt } from "./courtViewV1.js";
import { getCourt } from "../../js/generation/court.js";
import { drawSidelines, getCommentatorExpression } from "../../js/pages/sidelines.js";
import { getMotionMs } from "./courtAnimationV1.js";
import { HEAT_WORDS } from "../../data/match/formConfig.js";
import { getLook, getCoachLook } from "../../js/generation/look.js";
import { createCoachElement } from "../../js/shared/coachAvatar.js";
import { COMMENTATORS, REFEREES } from "../../data/player/coachLookConfig.js";
import { createAvatarElement } from "../../js/shared/avatar.js";
import { chooseMatchKits } from "../../js/generation/kit.js";
import { getStatColor, getCurrentStatColors } from "../../js/shared/statColor.js";
import { CARD_LEVEL_BANDS } from "../../data/player/cardLevelConfig.js";
import { STAT_GROUPS } from "../../data/player/statGroups.js";
import { playtypes } from "../../data/player/playtypes.js";
import { SETTING_LABELS } from "../../data/match/coachSettingsConfig.js";
import { BEHAVIOR_LEVELS, COACHABILITY_TYPES } from "../../data/player/behaviorConfig.js";
import { schemes } from "../../data/match/schemes.js";
import { sets } from "../../data/match/sets.js";
import { QUARTERS, POSSESSIONS_PER_TEAM_PER_QUARTER, GAME_MINUTES, OVERTIME_POSSESSIONS_PER_TEAM, QUARTER_MINUTES, OVERTIME_MINUTES, TIMEOUTS_PER_QUARTER, TIMEOUTS_LAST_QUARTER, TIMEOUTS_PER_OVERTIME } from "../../data/match/gameConfig.js";
import { ENERGY_BAR_YELLOW_BELOW, ENERGY_BAR_RED_BELOW } from "../../data/match/staminaConfig.js";

// The game screen: plays a whole game with simulateGame, then replays it possession by possession. The overview shows the five
// on the court of each team with a stamina bar, a click on a player shows his cards and his defender, and the play by play and
// the box score follow the replay.

const REPLAY_STEP_MILLISECONDS = 200;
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
const courtBox = document.getElementById("game-court");
const sidelinesBox = document.getElementById("game-sidelines");
const boxBox = document.getElementById("game-box");
const playButton = document.getElementById("play-button");
const modeSelect = document.getElementById("mode-select");
const watchBar = document.getElementById("watch-bar");
const watchPause = document.getElementById("watch-pause");
const watchFinish = document.getElementById("watch-finish");
const sideField = document.getElementById("side-field");
const sideSelect = document.getElementById("side-select");
const playerField = document.getElementById("player-field");
const playerSelect = document.getElementById("player-select");
const controlsBox = document.getElementById("replay-controls");
const callPanel = document.getElementById("call-panel");
const callHint = document.getElementById("call-hint");
const callButtons = document.querySelector("#call-panel .call-panel__actions");
const callTitle = document.getElementById("call-title");
const callText = document.getElementById("call-text");
const callOptions = document.getElementById("call-options");
const confirmButton = document.getElementById("confirm-button");
const undoButton = document.getElementById("undo-button");

const state = { liveEvents: [], kits: null, game: null, rosters: {}, teams: [], names: {}, lines: [], index: 0, selectedId: null, timer: null, session: null, step: null, chosen: -1, shownCounts: [], feed: [], revealed: 0, logLimit: Infinity, live: false, openGroup: null, controlSide: undefined, matchups: null, coaches: {}, commentators: COMMENTATORS, referees: REFEREES, controls: loadControls() };

function getName(player) {
  return getShortName(player);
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

// The state of the game at the current spot. While lines are still coming one at a time (state.logLimit), the scoreboard, the lineups and
// the box score show the last state whose lines are all shown, so nothing is given away before its line.
function getSnapshot() {
  const snapshots = state.game.snapshots;
  if (state.logLimit === Infinity || state.index !== snapshots.length - 1) {
    return snapshots[state.index];
  }
  let shown = snapshots[0];
  for (const snapshot of snapshots) {
    if (snapshot.eventCount <= state.logLimit) {
      shown = snapshot;
    }
  }
  return shown;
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

// The time left in the period of a snapshot as "m:ss", and the timeouts a team has in it (see gameConfig.js). The clock only follows the
// possessions that have been played: every possession takes the same share of the period.
function getClock(snapshot) {
  const label = snapshot.period;
  const perQuarter = 2 * POSSESSIONS_PER_TEAM_PER_QUARTER;
  let start;
  let length;
  let minutes;
  let timeouts;
  if (label.startsWith("OT")) {
    const overtime = Number(label.slice(2));
    start = QUARTERS * perQuarter + (overtime - 1) * 2 * OVERTIME_POSSESSIONS_PER_TEAM;
    length = 2 * OVERTIME_POSSESSIONS_PER_TEAM;
    minutes = OVERTIME_MINUTES;
    timeouts = TIMEOUTS_PER_OVERTIME;
  } else {
    const quarter = Number(label.slice(1));
    start = (quarter - 1) * perQuarter;
    length = perQuarter;
    minutes = QUARTER_MINUTES;
    timeouts = quarter === QUARTERS ? TIMEOUTS_LAST_QUARTER : TIMEOUTS_PER_QUARTER;
  }
  const played = Math.max(0, Math.min(length, snapshot.possession - start));
  const seconds = Math.round(minutes * 60 * (1 - played / length));
  return { text: Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0"), timeouts };
}

function drawScoreboard() {
  const snapshot = getSnapshot();
  const clock = getClock(snapshot);
  homeName.textContent = state.game.sides.home.name;
  homeName.append(make("span", "game-scoreboard__timeouts", "Timeouts " + (snapshot.home.timeouts === undefined ? clock.timeouts : snapshot.home.timeouts)));
  awayName.textContent = state.game.sides.away.name;
  awayName.append(make("span", "game-scoreboard__timeouts", "Timeouts " + (snapshot.away.timeouts === undefined ? clock.timeouts : snapshot.away.timeouts)));
  // While lines are still coming one at a time, the score is the one of the last line shown.
  let score = snapshot.score;
  if (state.logLimit !== Infinity && state.index === state.game.snapshots.length - 1) {
    const last = state.game.events[Math.min(state.logLimit, state.game.events.length) - 1];
    score = last === undefined ? { home: 0, away: 0 } : last.score;
  }
  scoreText.textContent = score.home + " - " + score.away;
  periodText.textContent = snapshot.period + " " + clock.text;
  positionText.textContent = "Possession " + snapshot.possession + " of " + state.game.possessions;
  slider.value = state.index;
}

function drawTeam(key) {
  const snapshot = getSnapshot();
  const side = state.game.sides[key];
  const info = snapshot[key];
  const forms = getFormAt(state.game.events, snapshot.eventCount, snapshot.possession);
  const column = make("section", "game-team");
  column.append(make("h2", "game-team__title", side.name));
  column.append(make("p", "game-team__note", "Set: " + sets[info.setId].label + ". Defense: " + schemes[info.schemeId].label.toLowerCase() + "."));
  const coach = side.coach;
  const stats = COACH_STATS.map(function (stat) {
    return stat.abbreviation + " " + coach[stat.name];
  }).join(", ");
  const coachBox = make("div", "game-coach");
  const coachFigure = make("div", "game-coach__figure");
  coachFigure.append(createCoachElement(getCoachLook(coach), { age: coach.age, tieColor: state.kits[key].jersey, expression: getCoachExpression(state.game.events, snapshot.eventCount, snapshot.possession, key) }));
  coachBox.append(coachFigure, make("p", "game-team__note", "Coach: " + getName(coach) + ", " + coach.age + ". " + stats + "."));
  column.append(coachBox);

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
    // Hot or cold players carry the word after their name (the same form as on the card).
    const heat = forms[id] === undefined ? 0 : getHeatLevel(forms[id].form);
    if (heat !== 0) {
      button.classList.add(heat > 0 ? "game-player--hot" : "game-player--cold");
    }
    button.append(make("span", "", player.positions[0].toUpperCase()), make("span", "", getName(player) + (heat === 0 ? "" : " (" + HEAT_WORDS[heat] + ")")), createEnergyBar(info.energy[id]));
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
  const head = make("div", "game-detail__head");
  // Form (hot or cold) and the face of the last play come from the events up to this point; they do not touch the game itself.
  const entry = getFormAt(state.game.events, snapshot.eventCount, snapshot.possession)[player.id];
  const heat = entry === undefined ? 0 : getHeatLevel(entry.form);
  const energy = snapshot[key].energy[player.id];
  head.append(createAvatarElement(getLook(player), { kit: state.kits[key], age: player.age, heat, expression: getExpression(entry, onCourt ? energy : undefined, snapshot.possession) }));
  const info = make("div", "game-detail__info");
  info.append(make("h3", "game-detail__title", getFullName(player) + " (" + player.positions[0].toUpperCase() + ", energy " + Math.round(snapshot[key].energy[player.id]) + (heat === 0 ? "" : ", " + HEAT_WORDS[heat]) + ")"));
  if (player.wingspan !== undefined) {
    info.append(make("p", "game-detail__cards", "Height " + formatHeight(player.height) + ", wingspan " + formatHeight(player.wingspan) + (player.weight === undefined ? "" : ", weight " + formatWeight(player.weight))));
  }
  const cards = player.loadout.map(function (cardId) {
    const strength = getCardStrengthOf(player, cardId);
    let level = CARD_LEVEL_BANDS[0].label;
    for (const band of CARD_LEVEL_BANDS) {
      if (strength >= band.from) {
        level = band.label;
      }
    }
    return playtypes[cardId].label + " (" + level + ")";
  });
  info.append(make("p", "game-detail__cards", "Cards: " + (cards.length > 0 ? cards.join(", ") : "none")));
  if (!onCourt) {
    info.append(make("p", "", "On the bench."));
  }
  head.append(info);
  detailBox.append(head);
  const grid = make("div", "game-detail__grid");
  const colors = getCurrentStatColors();
  for (const group of STAT_GROUPS) {
    const column = make("div", "game-detail__group");
    column.append(make("h4", "game-detail__group-title", group.title));
    for (const name of group.stats) {
      const attribute = basketballAttributes.find(function (entry) {
        return entry.name === name;
      });
      const stat = make("span", "game-detail__stat");
      const value = make("strong", "", String(Math.round(player[name])));
      value.style.color = getStatColor(player[name], colors);
      stat.append(make("span", "", attribute.label), value);
      column.append(stat);
    }
    grid.append(column);
  }
  detailBox.append(grid);
}

function drawLog() {
  const snapshot = getSnapshot();
  logBox.replaceChildren();
  let period = null;
  for (const line of state.lines) {
    if (line.index >= (state.logLimit !== Infinity ? state.logLimit : state.live ? Infinity : snapshot.eventCount)) {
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

const BOX_COLUMNS = ["Player", "MIN", "PTS", "FG", "FG%", "3P", "3P%", "FT", "OREB", "DREB", "REB", "AST", "STL", "BLK", "TOV", "PF", "+/-"];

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
    const total = { points: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0, oreb: 0, dreb: 0, assists: 0, steals: 0, blocks: 0, turnovers: 0, fouls: 0 };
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
      const cells = [getName(player) + " (" + player.positions[0].toUpperCase() + ")", minutes, line.points, line.fgm + "/" + line.fga, formatPercent(line.fgm, line.fga), line.tpm + "/" + line.tpa, formatPercent(line.tpm, line.tpa), line.ftm + "/" + line.fta, line.oreb, line.dreb, line.oreb + line.dreb, line.assists, line.steals, line.blocks, line.turnovers, line.fouls, formatPlusMinus(line.plusMinus)];
      for (const cell of cells) {
        row.append(make("td", "", String(cell)));
      }
      table.append(row);
    }
    const totals = make("tr", "game-table__total");
    const cells = ["Total", "", total.points, total.fgm + "/" + total.fga, formatPercent(total.fgm, total.fga), total.tpm + "/" + total.tpa, formatPercent(total.tpm, total.tpa), total.ftm + "/" + total.fta, total.oreb, total.dreb, total.oreb + total.dreb, total.assists, total.steals, total.blocks, total.turnovers, total.fouls, ""];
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
    const statColors = getCurrentStatColors();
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
        const cell = make("td", "", String(Math.round(player[name])));
        cell.style.color = getStatColor(player[name], statColors);
        row.append(cell);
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

// The court view: the picture of the court after the last event that is shown in the log (the same limit as the log lines).
// The court view: the picture of the court after the last event that is shown in the log (the same limit as the log lines). When the court moves on
// from an earlier picture by a few events that have frames (the way into the set, the moves off the ball), they are played one after the other, so the
// players are seen to run and move; a bigger jump (the slider, Back) shows only the last picture.
function drawCourtView() {
  const snapshot = getSnapshot();
  const events = state.live ? state.liveEvents : state.game.events;
  const limit = Math.min(events.length, state.logLimit !== Infinity ? state.logLimit : state.live ? Infinity : snapshot.eventCount);
  let target = -1;
  for (let index = limit - 1; index >= 0; index--) {
    if (events[index].frame !== undefined) {
      target = index;
      break;
    }
  }
  const forms = getFormAt(events, limit, target < 0 ? 0 : events[target].possession);
  // A timeout or a substitution after the last picture is drawn on that picture (the huddle, the player walking on and off).
  const last = limit > 0 ? events[limit - 1] : undefined;
  const stoppage = target >= 0 && last !== undefined && limit - 1 > target && (last.type === "timeout" || last.type === "substitution") ? { type: last.type, team: last.team, outId: last.outId, inId: last.inId, key: limit - 1 } : undefined;
  const stoppageNew = stoppage !== undefined && state.courtStoppage !== stoppage.key;
  state.courtStoppage = stoppage === undefined ? undefined : stoppage.key;
  // A jump ball is the last thing that happened (the start of the game, or an overtime): the two jumpers in the center circle.
  const tipEvent = last !== undefined && last.type === "tip" && limit - 1 > target ? last : undefined;
  const tipNew = tipEvent !== undefined && state.courtTip !== limit - 1;
  state.courtTip = tipEvent === undefined ? undefined : limit - 1;
  const possessionNow = limit === 0 ? 0 : events[limit - 1].possession;
  const tip = tipEvent === undefined ? undefined : { winnerId: tipEvent.playerId, loserId: tipEvent.loserId, ids: { home: snapshot.home.lineup, away: snapshot.away.lineup }, event: tipEvent };
  const draw = function (index, animate, extraStoppage) {
    const event = index < 0 ? undefined : events[index];
    // (extraStoppage: a stoppage that comes between two pictures; false: this picture without the stoppage that follows it, so what the event did is played first.)
    const useStoppage = extraStoppage === false ? undefined : extraStoppage !== undefined ? extraStoppage : index === target ? stoppage : undefined;
    const showTip = index === target && tip !== undefined && useStoppage === undefined;
    // The events that share this event's picture (the engine takes one picture for a few events in a row).
    const groupEvents = [];
    if (event !== undefined && event.frame !== undefined) {
      for (let other = index - 1; other >= 0 && events[other].frame === event.frame; other--) {
        groupEvents.push(events[other]);
      }
      for (let other = index + 1; other < events.length && events[other].frame === event.frame; other++) {
        groupEvents.push(events[other]);
      }
    }
    // The line above the court: which team attacks (the picture always faces the far basket, COURT_ONE_WAY).
    const attackLine = document.getElementById("attack-line");
    if (attackLine !== null && !showTip && event !== undefined && event.frame !== undefined) {
      const side = getSideOf(event.frame.ball);
      const attackingTeam = state.teams.find(function (team) { return String(team.id) === (side === "home" ? homeSelect.value : awaySelect.value); });
      attackLine.textContent = (attackingTeam === undefined ? side : attackingTeam.name) + " on offense";
      attackLine.style.borderColor = state.kits[side].jersey;
    }
    return drawCourt(courtBox, showTip || event === undefined ? undefined : event.frame, {
      events,
      tip: showTip ? tip : undefined,
      groupEvents,
      index,
      possession: event === undefined ? undefined : event.possession,
      nextEvent: index >= 0 ? events[index + 1] : undefined,
      rosters: { home: state.game.sides.home.roster.map((player) => player.id), away: state.game.sides.away.roster.map((player) => player.id) },
      coachExpression: { home: getCoachExpression(events, limit, possessionNow, "home"), away: getCoachExpression(events, limit, possessionNow, "away") },
      event: useStoppage !== undefined ? undefined : event,
      animate: animate === true,
      stoppage: useStoppage,
      coaches: state.teamCoaches,
      sideOf: getSideOf,
      kits: state.kits,
      court: state.court,
      referees: state.referees,
      getNumber: function (id) {
        return getLook(getPlayer(id)).number;
      },
      getLastName: function (id) {
        return getPlayer(id).lastName;
      },
      getPosition: function (id) {
        return getPlayer(id).positions[0].toUpperCase();
      },
      courtNames: state.controls.courtNames,
      courtPositions: state.controls.courtPositions,
      getLook: function (id) {
        return getLook(getPlayer(id));
      },
      getAge: function (id) {
        return getPlayer(id).age;
      },
      getExpression: function (id) {
        return getExpression(forms[id], snapshot[getSideOf(id)].energy[id], event === undefined ? 0 : event.possession);
      },
      getHeat: function (id) {
        return forms[id] === undefined ? 0 : getHeatLevel(forms[id].form);
      },
      actorId: event === undefined ? null : event.playerId,
    });
  };
  if (state.courtTimer !== undefined) {
    clearTimeout(state.courtTimer);
    state.courtTimer = undefined;
  }
  const shown = state.courtShown === undefined ? -1 : state.courtShown;
  state.courtShown = target;
  // The steps of the play: { index } is the picture of an event, { index, stoppage } a timeout or a substitution that came between two pictures, drawn on the picture before it
  // (the huddle, the substitute walking on). The engine puts a timeout in front of the possession it precedes, so it is never the last event of a snapshot.
  const steps = [];
  if (target > shown && shown >= 0 && events[shown] !== undefined && events[target].possession - events[shown].possession <= 1) {
    for (let index = shown + 1; index < target; index++) {
      const event = events[index];
      if (event.frame !== undefined && event.frame !== events[index + 1].frame) {
        steps.push({ index });
      } else if (event.frame === undefined && (event.type === "timeout" || event.type === "substitution")) {
        let base = index - 1;
        while (base > shown && events[base].frame === undefined) {
          base--;
        }
        if (events[base].frame !== undefined) {
          steps.push({ index: base, stoppage: { type: event.type, team: event.team, outId: event.outId, inId: event.inId, key: index } });
        }
      }
    }
  }
  // A timeout or a substitution right after the last picture: the picture first plays what its event did (the shot, the pass), then the stoppage is shown on it.
  const stoppageAfter = stoppageNew && (steps.length > 0 || (shown >= 0 && target > shown && target - shown <= COURT_MOTION_MAX_EVENTS));
  if (stoppageAfter) {
    steps.push({ index: target, stoppage: false });
  }
  // In a replay (Forward, Play) the whole possession is played; while the lines come one at a time, only the last few pictures.
  const played = steps.slice(-(state.live ? COURT_PLAYED_FRAMES : COURT_REPLAY_FRAMES));
  state.courtDuration = 0;
  state.courtEndAt = performance.now();
  if (played.length === 0) {
    // The court moves on by one event or a few: what the event did is shown moving (the ball in flight, a jump); a bigger jump shows the picture only.
    draw(target, (shown >= 0 && target > shown && target - shown <= COURT_MOTION_MAX_EVENTS) || stoppageNew || tipNew);
    return;
  }
  // Each picture is shown as long as what the event does takes to play (a pass in flight, a drive), at least a step.
  const waits = played.map((step) => (step.stoppage ? COURT_STOPPAGE_STEP_MILLISECONDS : Math.max(events[step.index].frame.furthest > COURT_FULL_MIN_Y_FEET ? COURT_TRANSITION_STEP_MILLISECONDS : COURT_PHASE_STEP_MILLISECONDS, getMotionMs(events[step.index], events[step.index + 1]))));
  state.courtDuration = waits.reduce((sum, wait) => sum + wait, 0) + (stoppageAfter ? COURT_STOPPAGE_STEP_MILLISECONDS : getMotionMs(events[target], events[target + 1]));
  state.courtEndAt = performance.now() + state.courtDuration;
  played.push({ index: target, stoppage: stoppageAfter ? stoppage : undefined });
  let next = 0;
  const run = function () {
    // (A picture that starts with the court turning lasts longer: drawCourt tells how long.)
    const drawn = draw(played[next].index, true, played[next].stoppage);
    const last = next >= waits.length;
    const base = last ? (stoppageAfter ? COURT_STOPPAGE_STEP_MILLISECONDS : getMotionMs(events[target], events[target + 1])) : waits[next];
    const wait = last ? 0 : Math.max(base, typeof drawn === "number" ? drawn : 0);
    // The next possession waits until this one is played: the end is worked out again from now at every step (a turn makes a step longer, and each timer fires a little late, which
    // added up to the last step being cancelled by the next possession on a slow machine).
    const finalMs = stoppageAfter ? COURT_STOPPAGE_STEP_MILLISECONDS : getMotionMs(events[target], events[target + 1]);
    state.courtEndAt = performance.now() + (last ? base : wait + waits.slice(next + 1).reduce((sum, ms) => sum + ms, 0) + finalMs);
    next++;
    if (next < played.length) {
      state.courtTimer = setTimeout(run, wait);
    }
  };
  run();
}

// The commentators at their desk, for the same spot as the log (the benches are on the court, see drawCourtView).
function drawSidelinesView() {
  const snapshot = getSnapshot();
  const events = state.live ? state.liveEvents : state.game.events;
  const limit = Math.min(events.length, state.logLimit !== Infinity ? state.logLimit : state.live ? Infinity : snapshot.eventCount);
  drawSidelines(sidelinesBox, { commentators: state.commentators, commentatorExpression: getCommentatorExpression(limit === 0 ? undefined : events[limit - 1]) });
}

function draw() {
  drawScoreboard();
  drawCourtView();
  drawSidelinesView();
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
    clearTimeout(state.timer);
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
  // One possession at a time; the next one comes when the court has finished moving (the run is played).
  const tick = function () {
    const left = state.courtEndAt === undefined ? 0 : state.courtEndAt + REPLAY_STEP_MILLISECONDS - performance.now();
    if (left > 30) {
      state.timer = setTimeout(tick, left);
      return;
    }
    goTo(state.index + 1);
    if (state.timer !== null) {
      state.timer = setTimeout(tick, Math.max(REPLAY_STEP_MILLISECONDS, state.courtDuration === undefined ? 0 : state.courtDuration + REPLAY_STEP_MILLISECONDS));
    }
  };
  state.timer = setTimeout(tick, REPLAY_STEP_MILLISECONDS);
}

function play() {
  stop();
  stopWatch();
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
  const teamOf = function (id) {
    return state.teams.find(function (entry) {
      return String(entry.id) === String(id);
    });
  };
  // The kits of the two teams, switched to the other kit where the two jerseys look too much alike.
  state.kits = chooseMatchKits(teamOf(homeSelect.value), teamOf(awaySelect.value));
  // The game is played on the home team's court.
  state.court = getCourt(teamOf(homeSelect.value));
  state.teamCoaches = { home: coachOf(homeSelect.value), away: coachOf(awaySelect.value) };
  const teams = { home: { name: teamName(homeSelect.value), roster: home, coach: coachOf(homeSelect.value) }, away: { name: teamName(awaySelect.value), roster: away, coach: coachOf(awaySelect.value) } };
  setFormResilience(function (id) {
    const found = home.concat(away).find(function (player) { return player.id === id; });
    return found === undefined ? 50 : found.resilienceMental;
  });
  state.selectedId = null;
  document.body.classList.add("game-playing");
  showTab("court");
  if (modeSelect.value === "sim") {
    state.session = null;
    state.controlSide = undefined;
    callPanel.hidden = true;
    state.game = simulateGame(teams, { seed: Number(seedInput.value) });
    showReplay();
    return;
  }
  stopWatch();
  const watching = modeSelect.value === "watch";
  // Watch: the live view with the engine making every call for the home team (a call left to the engine is the engine's own choice).
  const control = watching ? { side: "home", mode: "team", coach: false } : { side: sideSelect.value, mode: modeSelect.value };
  state.watch = watching;
  state.controlSide = control.side;
  if (control.mode === "lock") {
    control.playerId = Number(playerSelect.value);
  }
  state.shownCounts = [];
  state.session = createSession(teams, { seed: Number(seedInput.value), control, referees: state.seasonMatch !== undefined && state.seasonMatch.pending.crew !== undefined ? state.referees : undefined, minutesCap: state.seasonMatch === undefined ? undefined : getMinutesCap(state.seasonMatch.pending.label, loadCurrentGame().rules), foulFloor: (loadCurrentGame().rules || {}).foulFloor || 0 });
  view.hidden = false;
  showStep();
  if (watching) {
    watchBar.hidden = false;
    state.watchPaused = false;
    watchPause.textContent = "Pause";
    state.watchTimer = setInterval(tickWatch, WATCH_MILLISECONDS_PER_LINE);
  }
}

// Watch mode: one line at a time, and the engine answers each call.
function tickWatch() {
  if (state.watchPaused || state.session === null) {
    return;
  }
  const step = state.session.getStep();
  if (step.done) {
    stopWatch();
    return;
  }
  if (state.revealed < state.feed.length) {
    revealNext(false);
  } else {
    answer(undefined);
  }
}

function stopWatch() {
  if (state.watchTimer !== undefined) {
    clearInterval(state.watchTimer);
    state.watchTimer = undefined;
  }
  state.watch = false;
  watchBar.hidden = true;
}

watchPause.addEventListener("click", function () {
  state.watchPaused = !state.watchPaused;
  watchPause.textContent = state.watchPaused ? "Resume" : "Pause";
});

// Finish: the engine plays the rest of the game at once, and the replay opens at the end.
watchFinish.addEventListener("click", function () {
  while (state.session !== null && !state.session.getStep().done) {
    state.session.answer(undefined);
  }
  stopWatch();
  if (state.session !== null) {
    showStep();
  }
});

// The finished game (or a game played in full sim): the replay controls and the whole log.
function showReplay(atEnd) {
  state.live = false;
  if (atEnd === true || state.session === null) {
    state.finalGame = state.game;
    if (state.finishLink !== undefined) {
      state.finishLink.style.display = "inline-block";
    }
  }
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

// The play by play of a game with a call waiting: the game so far and the lines of the possession that waits (they are not in the game yet).
function getLiveLines(waiting) {
  const extra = waiting.possessionEvents.map(function (event) {
    return { ...event, period: waiting.period, possession: waiting.possession, team: waiting.offenseKey, score: { ...waiting.score } };
  });
  return describeGame({ ...waiting.game, events: waiting.game.events.concat(extra) }, state.controlSide, state.controls.showShotQuality);
}

// The game with a human in it: shows the call that waits, or the finished game.
function showStep(fresh = true) {
  const step = state.session.getStep();
  if (step.done) {
    stopWatch();
    state.game = step.value;
    showReplay(true);
    return;
  }
  const waiting = step.value;
  state.game = waiting.game;
  state.live = true;
  state.openGroup = null;
  state.lines = getLiveLines(waiting);
  state.index = state.game.snapshots.length - 1;
  state.chosen = -1;
  state.matchups = waiting.matchupIds === undefined ? null : { offenseKey: waiting.offenseKey, ids: waiting.matchupIds };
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
  callHint.hidden = !pending;
  callPanel.classList.toggle("call-panel--advancing", pending);
  callHint.textContent = "Click for the next line. " + state.controls.keys.skip.toUpperCase() + " shows all of them.";
  callTitle.hidden = pending;
  callText.hidden = pending;
  callOptions.hidden = pending;
  callButtons.hidden = pending;
  drawCall(waiting);
  if (state.watch) {
    callPanel.hidden = true;
  }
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
  state.liveEvents = events;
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
    return { label: "Pass to " + getName(getPlayer(option.receiverId)), detail: words([option.likelihood, option.difficulty, option.openness === undefined ? null : "on the catch: " + OPENNESS_TEXT[option.openness]]) };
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

// Options of the same kind that come more than one at a time (the drive lanes, the passes) are one box that opens (Ola): a click on it shows
// the ways, with a button back to the other options. The keys of the ways still work from either view. GROUP_LABELS names the kinds; the
// others use the label of their first option. Only the ball handler's pick has groups.
const GROUP_LABELS = { drive: "Drive", pass: "Pass" };
const GROUP_DETAIL = { drive: "lanes", pass: "teammates" };

function getCallGroups(prompt) {
  const groups = [];
  for (const option of prompt.options) {
    const type = prompt.kind === "pick" ? option.type : option.index;
    let group = groups.find(function (entry) {
      return entry.type === type;
    });
    if (group === undefined) {
      group = { type, options: [] };
      groups.push(group);
    }
    group.options.push(option);
  }
  return groups;
}

function makeOptionButton(prompt, option, seen) {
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
  return button;
}

// The coach's settings for each player (see data/match/coachSettingsConfig.js), at a timeout, a quarter break or before overtime.
const COACH_COLUMNS = [["drift", "Moves"], ["screening", "Screens"], ["shooting", "Shoots"]] ;

function drawCoachPanel(waiting) {
  const prompt = waiting.prompt;
  callTitle.textContent = prompt.reason === "timeout" ? "Timeout" : prompt.reason === "break" ? "Quarter break" : "Before overtime";
  callText.textContent = "Your instructions for each player. A stubborn or immovable player does not like to be told, and an immovable one does not listen.";
  callOptions.replaceChildren();
  callOptions.classList.add("call-panel__options--coach");
  const side = state.game.sides[prompt.teamKey];
  const lineup = state.game.snapshots[state.game.snapshots.length - 1][prompt.teamKey].lineup;
  const players = [...side.roster].sort(function (a, b) {
    const aIn = lineup.includes(a.id) ? 0 : 1;
    const bIn = lineup.includes(b.id) ? 0 : 1;
    return aIn - bIn;
  });
  const table = make("table", "coach-table");
  const head = make("tr");
  for (const title of ["Player", ...COACH_COLUMNS.map((entry) => entry[1])]) {
    head.append(make("th", "", title));
  }
  table.append(head);
  const selects = {};
  for (const player of players) {
    const row = make("tr", lineup.includes(player.id) ? "" : "coach-table__bench");
    const type = COACHABILITY_TYPES.find((entry) => entry.id === player.coachability);
    const cell = make("td", "coach-table__name", getName(player));
    cell.title = "Moves " + BEHAVIOR_LEVELS[player.drift] + ", screens " + BEHAVIOR_LEVELS[player.screening] + ", " + (type === undefined ? "" : type.label.toLowerCase());
    cell.append(make("span", "coach-table__tag", (type === undefined ? "" : type.label) + " · moves " + BEHAVIOR_LEVELS[player.drift] + " · screens " + BEHAVIOR_LEVELS[player.screening]));
    row.append(cell);
    selects[player.id] = {};
    for (const [name] of COACH_COLUMNS) {
      const select = make("select");
      SETTING_LABELS[name].forEach(function (label, index) {
        const option = make("option", "", label);
        option.value = String(index - 2);
        select.append(option);
      });
      const current = (prompt.settings[player.id] || {})[name] || 0;
      select.value = String(current);
      selects[player.id][name] = select;
      const td = make("td");
      td.append(select);
      row.append(td);
    }
    table.append(row);
  }
  const scroll = make("div", "coach-panel");
  scroll.append(table);
  callOptions.append(scroll);
  const done = make("button", "match-button call-panel__option", "Done");
  done.type = "button";
  done.addEventListener("click", function () {
    const result = {};
    for (const player of players) {
      const entry = {};
      for (const [name] of COACH_COLUMNS) {
        entry[name] = Number(selects[player.id][name].value);
      }
      result[player.id] = entry;
    }
    answer(result);
  });
  callOptions.append(done);
  confirmButton.hidden = true;
  undoButton.hidden = !state.controls.undo;
  undoButton.disabled = state.session.getAnswerCount() === 0;
  callPanel.hidden = false;
}

function drawCall(waiting) {
  callOptions.classList.remove("call-panel__options--coach");
  if (waiting.prompt.kind === "coach") {
    drawCoachPanel(waiting);
    return;
  }
  const prompt = waiting.prompt;
  const described = describeCall(prompt);
  callTitle.textContent = described.title;
  callText.textContent = described.text;
  callOptions.replaceChildren();
  const seen = new Set();
  const groups = getCallGroups(prompt);
  const open = groups.find(function (group) {
    return group.type === state.openGroup && group.options.length > 1;
  });
  if (open !== undefined) {
    const back = make("button", "match-button match-button--secondary call-panel__option call-panel__back", "Back");
    back.type = "button";
    back.addEventListener("click", function () {
      closeGroup();
    });
    callOptions.append(back);
    for (const option of open.options) {
      callOptions.append(makeOptionButton(prompt, option, seen));
    }
  } else {
    for (const group of groups) {
      if (group.options.length === 1) {
        callOptions.append(makeOptionButton(prompt, group.options[0], seen));
        continue;
      }
      const label = GROUP_LABELS[group.type] === undefined ? group.options[0].label : GROUP_LABELS[group.type];
      const button = make("button", "match-button call-panel__option call-panel__group");
      button.type = "button";
      button.append(document.createTextNode(label));
      button.append(make("span", "call-panel__detail", group.options.length + " " + (GROUP_DETAIL[group.type] === undefined ? "ways" : GROUP_DETAIL[group.type])));
      button.addEventListener("click", function () {
        state.openGroup = group.type;
        drawCall(waiting);
      });
      callOptions.append(button);
    }
  }
  confirmButton.hidden = !state.controls.confirm;
  confirmButton.disabled = true;
  undoButton.hidden = !state.controls.undo;
  undoButton.disabled = state.session.getAnswerCount() === 0;
  callPanel.hidden = false;
}

function closeGroup() {
  state.openGroup = null;
  state.chosen = -1;
  drawCall(state.session.getStep().value);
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
  state.commentators = game.commentators === undefined ? COMMENTATORS : game.commentators;
  state.referees = game.referees === undefined ? REFEREES : game.referees;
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
  startSeasonMatch(game);
}

// A match of the season (season.html sends you here with ?live=1): the two teams and the seed are fixed, you play your side, and when the game is over the result goes back to the season.
function startSeasonMatch(game) {
  const pending = new URLSearchParams(location.search).get("live") === "1" && game.season ? game.season.pending : null;
  if (!pending) {
    return;
  }
  state.seasonMatch = { save: game, pending: pending };
  // The crew the round gave this match (js/league/referees.js) works it, and stands on the court.
  if (pending.crew !== undefined) {
    state.referees = pending.crew.map(function (id) { return game.referees.find(function (referee) { return referee.id === id; }); }).filter(function (referee) { return referee !== undefined; });
  }
  homeSelect.value = pending.home;
  awaySelect.value = pending.away;
  seedInput.value = pending.seed;
  for (const field of [homeSelect, awaySelect, seedInput]) {
    field.disabled = true;
  }
  const played = getPlayedTeamIds(game);
  const side = played.includes(Number(pending.home)) ? "home" : "away";
  sideSelect.value = side;
  const seat = game.seat;
  modeSelect.value = seat && seat.kind === "player" ? "lock" : seat && (seat.kind === "owner" || seat.kind === "gm") ? "watch" : "team";
  updateModeFields();
  if (modeSelect.value === "lock") {
    playerSelect.value = String(seat.playerId);
  }
  const bar = document.createElement("p");
  bar.className = "pcard__line";
  const names = [pending.home, pending.away].map(function (id) { return game.teams.find(function (team) { return team.id === Number(id); }).name; });
  bar.textContent = "Season match: " + names[0] + " against " + names[1] + ". ";
  const finish = document.createElement("a");
  finish.className = "match-button";
  finish.textContent = "Back to the season (the result counts)";
  finish.href = "./season.html";
  finish.style.display = "none";
  finish.addEventListener("click", function () {
    const final = state.finalGame;
    game.season.live = { id: pending.id, game: { score: final.score, box: final.box, possessions: final.possessions, events: final.events } };
    saveGame(getCurrentSlot(), game);
  });
  state.finishLink = finish;
  bar.append(finish);
  setupForm.before(bar);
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
// Find next: jumps the replay to the next possession that has a thing in it you want to look at (a dunk, a block, a steal, a screen, a timeout...), so that each
// drawing and animation of the court can be reviewed without watching the whole game.
const FIND_TYPES = [
  ["Made shot", (event) => event.type === "shot" && event.made],
  ["Missed shot", (event) => event.type === "shot" && !event.made && !event.blocked],
  ["Three-pointer", (event) => event.type === "shot" && event.kind === "three"],
  ["Mid-range shot", (event) => event.type === "shot" && event.kind === "mid"],
  ["Shot at the rim (layup, dunk)", (event) => event.type === "shot" && event.kind === "rim"],
  ["Posterizer (a dunk over a defender)", (event) => event.type === "shot" && event.posterized],
  ["Post shot", (event) => event.type === "shot" && event.kind === "post"],
  ["Blocked shot", (event) => event.type === "shot" && event.blocked],
  ["Shooting foul", (event) => event.type === "shot" && event.fouled],
  ["Foul", (event) => event.type === "foul" || event.type === "inboundFoul"],
  ["Free throws", (event) => event.type === "freeThrows"],
  ["Offensive rebound", (event) => event.type === "rebound" && event.offensive],
  ["Defensive rebound", (event) => event.type === "rebound" && !event.offensive],
  ["Steal", (event) => event.type === "turnover" && event.stealerId !== undefined && event.stealerId !== null],
  ["Turnover without a steal", (event) => event.type === "turnover" && (event.stealerId === undefined || event.stealerId === null)],
  ["Drive", (event) => event.type === "drive"],
  ["Pick and roll", (event) => event.type === "pickAndRoll"],
  ["Screen off the ball", (event) => event.type === "offBall" && event.kind === "screen"],
  ["Cut", (event) => event.type === "offBall" && event.kind === "cut"],
  ["Low post", (event) => event.type === "lowPost"],
  ["High post", (event) => event.type === "highPost"],
  ["Gamble (lunge for the ball)", (event) => event.type === "gamble"],
  ["Pass", (event) => event.type === "pass"],
  ["Inbound pass", (event) => event.type === "inbound"],
  ["Timeout", (event) => event.type === "timeout"],
  ["Substitution", (event) => event.type === "substitution"],
  ["Jump ball", (event) => event.type === "tip"],
];
const findSelect = document.getElementById("find-type");
FIND_TYPES.forEach(function (entry, index) {
  const option = document.createElement("option");
  option.value = String(index);
  option.textContent = entry[0];
  findSelect.append(option);
});
document.getElementById("find-button").addEventListener("click", function () {
  stop();
  const test = FIND_TYPES[Number(findSelect.value)][1];
  const snapshots = state.game.snapshots;
  const events = state.game.events;
  for (let step = 1; step <= snapshots.length; step++) {
    // Starts after the current spot and wraps around to the start of the game.
    const index = ((state.index + step - 1) % (snapshots.length - 1)) + 1;
    const from = snapshots[index - 1].eventCount;
    const to = snapshots[index].eventCount;
    if (events.slice(from, to).some(test)) {
      goTo(index);
      return;
    }
  }
  showMessage("There is no such event in this game.");
});


function fillPlayers() {
  const roster = state.rosters[sideSelect.value === "home" ? homeSelect.value : awaySelect.value] || [];
  playerSelect.replaceChildren();
  for (const player of roster) {
    addOption(playerSelect, player.id, getName(player) + " (" + player.positions[0].toUpperCase() + ")");
  }
}

function updateModeFields() {
  const interactive = modeSelect.value === "team" || modeSelect.value === "lock";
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
  if (event.key === "Escape" && state.openGroup !== null && state.revealed >= state.feed.length) {
    event.preventDefault();
    closeGroup();
    return;
  }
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
    state.lines = getLiveLines(waiting);
    buildFeed(waiting);
    drawFeed(waiting);
    draw();
  } else {
    draw();
  }
});
updateModeFields();
start();
