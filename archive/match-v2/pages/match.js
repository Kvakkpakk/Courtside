import { enableFit, bindKeys } from "../shared/fit.js";
import { getShortName } from "../shared/names.js";
import { defaultOptionCards } from "../../data/player/optionCards.js";
import { playtypes } from "../../data/player/playtypes.js";
import { sets, setIds } from "../../data/match/sets.js";
import { zones } from "../../data/match/zones.js";
import { zoneLabels } from "../../data/match/zoneLabels.js";
import { shootVersions } from "../../data/match/shootVersions.js";
import { rankSetsByFit, getPlayerZones, getSetFit } from "../match/setAssignment.js";
import { rollVision } from "../match/vision.js";
import { getPassDifficultyLabel } from "../match/passDifficulty.js";
import { createDefenders, advanceDefenders, getAttackers, getDistanceFromMan } from "../match/defense.js";
import { DEFENDER_OFF_MAN_FEET, DEFENDER_SAG_TEXT, DEFENDER_CLOSING_TEXT, DEFENDER_GAP_TEXT } from "../../data/match/defenseConfig.js";
import { loadCurrentGame } from "../shared/storage.js";

const COURT_WIDTH_FEET = 50;
const COURT_DEPTH_FEET = 35;
const FEET_TO_PIXELS = 12;
const DEFENDER_OFFSET_PIXELS = 18;

const matchMessage = document.getElementById("match-message");
const matchContent = document.getElementById("match-content");
const teamSelect = document.getElementById("team-select");
const setSelect = document.getElementById("set-select");
const handlerSelect = document.getElementById("handler-select");
const court = document.getElementById("court");
const slotList = document.getElementById("slot-list");
const optionForm = document.getElementById("option-form");
const handlerTitle = document.getElementById("handler-title");
const defaultCardList = document.getElementById("default-card-list");
const loadoutCardList = document.getElementById("loadout-card-list");
const chooseButton = document.getElementById("choose-button");
const passSection = document.getElementById("pass-section");
const visionResult = document.getElementById("vision-result");
const targetForm = document.getElementById("target-form");
const targetList = document.getElementById("target-list");
const targetContinue = document.getElementById("target-continue");
const targetBack = document.getElementById("target-back");
const confirmPanel = document.getElementById("confirm-panel");
const confirmText = document.getElementById("confirm-text");
const confirmButton = document.getElementById("confirm-button");
const confirmBack = document.getElementById("confirm-back");
const matchLog = document.getElementById("match-log");

// The state of the match screen. possessionIndex goes up after every choice, and is part of the vision seed.
const state = {
  rosters: {},
  playersById: {},
  teamId: null,
  setId: null,
  assignment: [],
  handlerId: null,
  possessionIndex: 0,
  vision: null,
  passTargetId: null,
  defenders: [],
};

function showMessage(text) {
  matchMessage.textContent = text;
  matchMessage.hidden = false;
}

function getName(player) {
  return getShortName(player);
}

// The ball handler's zone, from where he stands in the set.
function getZoneOf(playerId) {
  const found = getPlayerZones(state.setId, state.assignment).find(function (entry) {
    return entry.id === playerId;
  });
  return found.zone;
}

function getCurrentAttackers() {
  return getAttackers(state.setId, state.assignment, state.playersById);
}

// The defenders keep their positions between actions, and move after a pass (see advanceDefenders).
function getDefenders() {
  return state.defenders;
}

// A new possession: every defender is where he should be.
function resetDefenders() {
  state.defenders = createDefenders(getCurrentAttackers(), state.handlerId);
}

function addOption(select, value, text) {
  const option = document.createElement("option");
  option.value = value;
  option.textContent = text;
  select.append(option);
}

// A card is a radio button inside a label, so only one can be chosen per group.
function createCard(groupName, value, name, description, extraText) {
  const card = document.createElement("label");
  card.className = "option-card";

  const radio = document.createElement("input");
  radio.type = "radio";
  radio.name = groupName;
  radio.value = value;
  radio.className = "option-card__input";

  const body = document.createElement("span");
  body.className = "option-card__body";

  const cardName = document.createElement("span");
  cardName.className = "option-card__name";
  cardName.textContent = name;

  const cardDescription = document.createElement("span");
  cardDescription.className = "option-card__description";
  cardDescription.textContent = description;

  body.append(cardName, cardDescription);
  if (extraText) {
    const extra = document.createElement("span");
    extra.className = "option-card__extra";
    extra.textContent = extraText;
    body.append(extra);
  }
  card.append(radio, body);
  return card;
}

function drawCourt() {
  const width = COURT_WIDTH_FEET * FEET_TO_PIXELS;
  const height = COURT_DEPTH_FEET * FEET_TO_PIXELS;
  court.setAttribute("viewBox", "0 0 " + width + " " + height);
  court.replaceChildren();

  const entries = getPlayerZones(state.setId, state.assignment);
  for (const entry of entries) {
    const zone = zones[entry.zone];
    const x = (zone.x + COURT_WIDTH_FEET / 2) * FEET_TO_PIXELS;
    const y = (COURT_DEPTH_FEET - zone.y) * FEET_TO_PIXELS;
    const isHandler = entry.id === state.handlerId;

    const group = document.createElementNS("http://www.w3.org/2000/svg", "g");
    group.setAttribute("class", isHandler ? "court__player court__player--handler" : "court__player");

    const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    circle.setAttribute("cx", x);
    circle.setAttribute("cy", y);
    circle.setAttribute("r", 14);

    const label = document.createElementNS("http://www.w3.org/2000/svg", "text");
    label.setAttribute("x", x);
    label.setAttribute("y", y + 4);
    label.setAttribute("text-anchor", "middle");
    label.textContent = state.playersById[entry.id].positions[0].toUpperCase();

    group.append(circle, label);
    court.append(group);
  }

  for (const defender of getDefenders()) {
    const x = (defender.x + COURT_WIDTH_FEET / 2) * FEET_TO_PIXELS + DEFENDER_OFFSET_PIXELS;
    const y = (COURT_DEPTH_FEET - defender.y) * FEET_TO_PIXELS - DEFENDER_OFFSET_PIXELS;

    const group = document.createElementNS("http://www.w3.org/2000/svg", "g");
    group.setAttribute("class", defender.sagging ? "court__defender court__defender--sagging" : "court__defender");

    const mark = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    mark.setAttribute("cx", x);
    mark.setAttribute("cy", y);
    mark.setAttribute("r", 8);

    const label = document.createElementNS("http://www.w3.org/2000/svg", "text");
    label.setAttribute("x", x);
    label.setAttribute("y", y + 3);
    label.setAttribute("text-anchor", "middle");
    label.textContent = "D";

    group.append(mark, label);
    court.append(group);
  }
}

function drawSlotList() {
  slotList.replaceChildren();
  for (const entry of getPlayerZones(state.setId, state.assignment)) {
    const player = state.playersById[entry.id];
    const item = document.createElement("li");
    item.textContent = zoneLabels[entry.zone] + ": " + getName(player) + " (" + player.positions[0].toUpperCase() + ")";
    if (entry.id === state.handlerId) {
      item.className = "slot-list__handler";
      item.textContent += " has the ball";
    }
    const defender = state.defenders.find(function (entry) {
      return entry.manId === player.id;
    });
    if (getDistanceFromMan(defender, getCurrentAttackers()) >= DEFENDER_OFF_MAN_FEET) {
      item.textContent += ", " + (defender.sagging ? DEFENDER_SAG_TEXT : defender.gap ? DEFENDER_GAP_TEXT : DEFENDER_CLOSING_TEXT);
    }
    slotList.append(item);
  }
}

// The Shoot card follows the zone of the ball handler.
function getShootVersion() {
  return shootVersions[zones[getZoneOf(state.handlerId)].shotType];
}

function renderCards() {
  const handler = state.playersById[state.handlerId];
  handlerTitle.textContent = getName(handler) + " has the ball in the " + zoneLabels[getZoneOf(handler.id)].toLowerCase();

  defaultCardList.replaceChildren();
  for (const card of defaultOptionCards) {
    if (card.id === "shoot") {
      const version = getShootVersion();
      defaultCardList.append(createCard("option", "shoot", version.name, card.description));
    } else {
      defaultCardList.append(createCard("option", card.id, card.name, card.description));
    }
  }

  loadoutCardList.replaceChildren();
  let cardCount = 0;
  for (const playtypeId of handler.loadout) {
    const playtype = playtypes[playtypeId];
    if (playtype.type === "onBall") {
      loadoutCardList.append(createCard("option", playtypeId, playtype.label, "Run " + playtype.label.toLowerCase() + "."));
      cardCount++;
    }
  }
  if (cardCount === 0) {
    const empty = document.createElement("p");
    empty.className = "option-form__status";
    empty.textContent = "No on-ball cards in his loadout.";
    loadoutCardList.append(empty);
  }
  chooseButton.disabled = true;
}

function resetPass() {
  passSection.hidden = true;
  confirmPanel.hidden = true;
  targetForm.hidden = false;
  targetList.replaceChildren();
  targetContinue.disabled = true;
  state.vision = null;
  state.passTargetId = null;
}

function addLog(text) {
  const item = document.createElement("li");
  item.textContent = text;
  matchLog.prepend(item);
}

// Ends the possession: the log gets a line and the next possession starts with every defender in place.
function finishPossession(text) {
  addLog(text);
  state.possessionIndex++;
  resetDefenders();
  resetPass();
  drawCourt();
  drawSlotList();
  optionForm.reset();
  chooseButton.disabled = true;
}

function getSeedParts() {
  return [state.teamId + "-" + state.setId, state.possessionIndex];
}

// The vision roll when the user chooses Pass. The same possession gives the same roll if Pass is chosen again.
function startPass() {
  const passer = state.playersById[state.handlerId];
  const zoneList = getPlayerZones(state.setId, state.assignment);
  const teammates = zoneList.filter(function (entry) {
    return entry.id !== passer.id;
  });
  const passerEntry = { id: passer.id, passIQ: passer.passIQ, zone: getZoneOf(passer.id) };

  state.vision = rollVision(passerEntry, teammates, getSeedParts(), getDefenders());
  visionResult.textContent = state.vision.label + ": " + state.vision.visibleIds.length + " of " + teammates.length + " teammates seen.";

  targetList.replaceChildren();
  for (const teammateId of state.vision.visibleIds) {
    const teammate = state.playersById[teammateId];
    targetList.append(createCard("target", teammateId, getName(teammate), zoneLabels[getZoneOf(teammateId)], teammate.positions[0].toUpperCase()));
  }
  targetContinue.disabled = true;
  targetForm.hidden = false;
  confirmPanel.hidden = true;
  passSection.hidden = false;
}

function setSelectedHandler() {
  state.handlerId = Number(handlerSelect.value);
  resetDefenders();
  resetPass();
  drawCourt();
  drawSlotList();
  renderCards();
}

function fillHandlerSelect() {
  handlerSelect.replaceChildren();
  for (const id of state.assignment) {
    const player = state.playersById[id];
    addOption(handlerSelect, id, getName(player) + " (" + player.positions[0].toUpperCase() + ")");
  }
  handlerSelect.value = state.assignment[0];
  state.handlerId = state.assignment[0];
}

function chooseSet() {
  state.setId = setSelect.value;
  state.assignment = getSetFit(state.setId, state.rosters[state.teamId]).assignment;
  fillHandlerSelect();
  resetDefenders();
  resetPass();
  drawCourt();
  drawSlotList();
  renderCards();
}

function fillSetSelect() {
  const ranking = rankSetsByFit(setIds, state.rosters[state.teamId]);
  setSelect.replaceChildren();
  for (const entry of ranking) {
    addOption(setSelect, entry.setId, sets[entry.setId].label + " (" + entry.fit + "%)");
  }
  setSelect.value = ranking[0].setId;
}

function chooseTeam() {
  state.teamId = Number(teamSelect.value);
  state.possessionIndex = 0;
  matchLog.replaceChildren();
  fillSetSelect();
  chooseSet();
}

// Groups the players by team. The set fit uses the whole roster.
function buildRosters(game) {
  for (const player of game.playerDatabase) {
    state.playersById[player.id] = player;
    if (player.teamId !== null && player.teamId !== undefined) {
      if (!state.rosters[player.teamId]) {
        state.rosters[player.teamId] = [];
      }
      state.rosters[player.teamId].push(player);
    }
  }
}

function start() {
  const game = loadCurrentGame();
  if (!game || !game.playerDatabase || !game.teams) {
    showMessage("No game loaded. Start a new game or load a save from the main menu.");
    return;
  }
  buildRosters(game);
  for (const team of game.teams) {
    addOption(teamSelect, team.id, team.name);
  }
  teamSelect.value = game.teams[0].id;
  matchContent.hidden = false;
  chooseTeam();
}

teamSelect.addEventListener("change", chooseTeam);
setSelect.addEventListener("change", chooseSet);
handlerSelect.addEventListener("change", setSelectedHandler);

optionForm.addEventListener("change", function () {
  chooseButton.disabled = false;
});

optionForm.addEventListener("submit", function (event) {
  event.preventDefault();
  const picked = optionForm.elements["option"].value;
  const handler = state.playersById[state.handlerId];
  const zoneText = zoneLabels[getZoneOf(handler.id)].toLowerCase();

  if (picked === "pass") {
    startPass();
  } else if (picked === "shoot") {
    finishPossession(getName(handler) + " " + getShootVersion().action + " from the " + zoneText + ".");
  } else {
    finishPossession(getName(handler) + " runs " + playtypes[picked].label.toLowerCase() + " from the " + zoneText + ".");
  }
});

targetForm.addEventListener("change", function () {
  targetContinue.disabled = false;
});

targetForm.addEventListener("submit", function (event) {
  event.preventDefault();
  state.passTargetId = Number(targetForm.elements["target"].value);
  const label = getPassDifficultyLabel(getZoneOf(state.handlerId), getZoneOf(state.passTargetId), getDefenders(), state.handlerId);
  const target = state.playersById[state.passTargetId];
  confirmText.textContent = label + " to " + getName(target) + " in the " + zoneLabels[getZoneOf(target.id)].toLowerCase() + ".";
  targetForm.hidden = true;
  confirmPanel.hidden = false;
});

targetBack.addEventListener("click", resetPass);

confirmBack.addEventListener("click", function () {
  confirmPanel.hidden = true;
  targetForm.hidden = false;
});

confirmButton.addEventListener("click", function () {
  const handler = state.playersById[state.handlerId];
  const target = state.playersById[state.passTargetId];
  const label = getPassDifficultyLabel(getZoneOf(handler.id), getZoneOf(target.id), getDefenders(), handler.id);
  addLog(getName(handler) + " passes to " + getName(target) + " (" + label.toLowerCase() + ", " + state.vision.label.toLowerCase() + ").");

  // The possession goes on: the receiver has the ball and the defenders move toward their new spots.
  state.handlerId = target.id;
  state.defenders = advanceDefenders(state.defenders, getCurrentAttackers(), state.handlerId);
  state.possessionIndex++;
  handlerSelect.value = target.id;
  resetPass();
  optionForm.reset();
  chooseButton.disabled = true;
  drawCourt();
  drawSlotList();
  renderCards();
});

start();


// No scrolling (Ola, 24 Dec): the set and the court on the left, the choice and the log as two views on the right (keys 1 and 2).
enableFit();
{
  const side = document.querySelector(".match-side");
  const buttons = [...side.querySelectorAll("button[data-view]")];
  const show = function (view) {
    side.dataset.view = view;
    for (const button of buttons) {
      button.classList.toggle("fit-tabs__tab--on", button.dataset.view === view);
    }
  };
  for (const button of buttons) {
    button.addEventListener("click", function () { show(button.dataset.view); });
  }
  bindKeys({ "1": function () { show("choose"); }, "2": function () { show("log"); } }, "match");
}
