import { enableFit, makeTabs } from "../shared/fit.js";
import { loadCurrentGame, saveGame, getCurrentSlot, listSaves } from "../shared/storage.js";
import { loadControls, saveControls, setKey, resetKeys } from "../shared/controls.js";
import { KEY_LABELS, KEY_SECTIONS } from "../../data/match/controlsConfig.js";
import { loadAppearance, saveAppearance, applyAppearance, getDefaultAppearance, getStatColors } from "../shared/appearance.js";
import { THEME_COLORS, STAT_SCHEMES } from "../../data/appearanceConfig.js";
import { STAT_COLOR_BANDS } from "../../data/match/statColorConfig.js";

// The Settings screen: the controls of the game screen (confirm, undo, shot quality in the play by play, and the shortcut key of
// every kind of option). Every change is saved at once; a game open in another tab reads it from the storage event.

const controls = loadControls();
const confirmCheck = document.getElementById("confirm-check");
const undoCheck = document.getElementById("undo-check");
const qualityCheck = document.getElementById("quality-check");
const keysSections = document.getElementById("keys-sections");
const keysMessage = document.getElementById("keys-message");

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

let keysTab = 0;
function drawKeys() {
  keysSections.replaceChildren();
  const keyTabs = [];
  for (const section of KEY_SECTIONS) {
    const group = make("div", "settings__section");
    const grid = make("div", "settings__keys");
    for (const type of section.types) {
      const row = make("label", "settings__key");
      row.append(make("span", "", KEY_LABELS[type]));
      const input = make("input");
      input.type = "text";
      input.maxLength = 1;
      input.value = controls.keys[type];
      input.addEventListener("change", function () {
        const result = setKey(controls, type, input.value);
        keysMessage.textContent = result.ok ? "" : result.message;
        input.value = controls.keys[type];
        saveControls(controls);
      });
      row.append(input);
      grid.append(row);
    }
    group.append(grid);
    keyTabs.push({ label: section.title, element: group });
  }
  keysSections.append(makeTabs(keyTabs, { nested: true, id: "settings-keys", start: keysTab, onOpen: function (index) { keysTab = index; } }));
}

confirmCheck.checked = controls.confirm;
undoCheck.checked = controls.undo;
qualityCheck.checked = controls.showShotQuality;
confirmCheck.addEventListener("change", function () {
  controls.confirm = confirmCheck.checked;
  saveControls(controls);
});
undoCheck.addEventListener("change", function () {
  controls.undo = undoCheck.checked;
  saveControls(controls);
});
qualityCheck.addEventListener("change", function () {
  controls.showShotQuality = qualityCheck.checked;
  saveControls(controls);
});
const courtView = document.getElementById("court-view");
courtView.value = controls.courtView;
courtView.addEventListener("change", function () {
  controls.courtView = courtView.value;
  saveControls(controls);
});
const dockCheck = document.getElementById("dock-check");
dockCheck.checked = controls.dockPanels;
dockCheck.addEventListener("change", function () {
  controls.dockPanels = dockCheck.checked;
  saveControls(controls);
});
const spaceCheck = document.getElementById("space-check");
spaceCheck.checked = controls.showSpaceControl;
spaceCheck.addEventListener("change", function () {
  controls.showSpaceControl = spaceCheck.checked;
  saveControls(controls);
});
const linesPlace = document.getElementById("lines-place");
linesPlace.value = controls.linesPlace;
linesPlace.addEventListener("change", function () {
  controls.linesPlace = linesPlace.value;
  saveControls(controls);
});
const hideColumnCheck = document.getElementById("hide-column-check");
hideColumnCheck.checked = controls.hideSideColumn;
hideColumnCheck.addEventListener("change", function () {
  controls.hideSideColumn = hideColumnCheck.checked;
  saveControls(controls);
});
const courtNames = document.getElementById("court-names");
const courtPositions = document.getElementById("court-positions");
courtNames.value = controls.courtNames;
courtPositions.checked = controls.courtPositions;
courtNames.addEventListener("change", function () {
  controls.courtNames = courtNames.value;
  saveControls(controls);
});
courtPositions.addEventListener("change", function () {
  controls.courtPositions = courtPositions.checked;
  saveControls(controls);
});
document.getElementById("keys-reset").addEventListener("click", function () {
  resetKeys(controls);
  saveControls(controls);
  keysMessage.textContent = "";
  drawKeys();
});
drawKeys();

// Colors: a scheme for the ratings (or a color of your own for each band), and the colors of the game.
const appearance = loadAppearance();
const schemeSelect = document.getElementById("stat-scheme");
const statColorsBox = document.getElementById("stat-colors");
const themeColorsBox = document.getElementById("theme-colors");
const BAND_LABELS = ["Under 40", "40–49", "50–59", "60–69", "70–79", "80 and up"];

function saveColors() {
  saveAppearance(appearance);
  applyAppearance(appearance);
}

function makeColorInput(labelText, value, onChange) {
  const row = make("label", "settings__key");
  row.append(make("span", "", labelText));
  const input = make("input");
  input.type = "color";
  input.value = value;
  input.addEventListener("input", function () {
    onChange(input.value);
  });
  row.append(input);
  return row;
}

function drawColors() {
  schemeSelect.replaceChildren();
  for (const [id, scheme] of Object.entries(STAT_SCHEMES)) {
    const option = make("option", "", scheme.label);
    option.value = id;
    schemeSelect.append(option);
  }
  if (appearance.statColors !== null) {
    const custom = make("option", "", "Own colors");
    custom.value = "custom";
    schemeSelect.append(custom);
  }
  schemeSelect.value = appearance.statColors !== null ? "custom" : appearance.statScheme;

  statColorsBox.replaceChildren();
  const textColor = appearance.theme.text !== undefined ? appearance.theme.text : THEME_COLORS.find(function (entry) {
    return entry.id === "text";
  }).default;
  const colors = getStatColors(appearance);
  STAT_COLOR_BANDS.forEach(function (band, index) {
    statColorsBox.append(makeColorInput(BAND_LABELS[index], colors[index] === null ? textColor : colors[index], function (value) {
      appearance.statColors = getStatColors(appearance).slice();
      appearance.statColors[index] = value;
      saveColors();
      if (schemeSelect.querySelector("option[value=custom]") === null) {
        const custom = make("option", "", "Own colors");
        custom.value = "custom";
        schemeSelect.append(custom);
      }
      schemeSelect.value = "custom";
    }));
  });

  themeColorsBox.replaceChildren();
  for (const entry of THEME_COLORS) {
    themeColorsBox.append(makeColorInput(entry.label, appearance.theme[entry.id] !== undefined ? appearance.theme[entry.id] : entry.default, function (value) {
      appearance.theme[entry.id] = value;
      saveColors();
    }));
  }
}

schemeSelect.addEventListener("change", function () {
  if (schemeSelect.value !== "custom") {
    appearance.statScheme = schemeSelect.value;
    appearance.statColors = null;
    saveColors();
    drawColors();
  }
});
document.getElementById("colors-reset").addEventListener("click", function () {
  const fresh = getDefaultAppearance();
  appearance.theme = fresh.theme;
  appearance.statScheme = fresh.statScheme;
  appearance.statColors = fresh.statColors;
  saveColors();
  drawColors();
});
drawColors();

// The chance of being fired belongs to the open game (save.canBeFired, default on).
const firedCheck = document.getElementById("fired-check");
const openGame = loadCurrentGame();
if (openGame === null || openGame === undefined) {
  firedCheck.disabled = true;
} else {
  firedCheck.checked = openGame.canBeFired !== false;
  firedCheck.addEventListener("change", function () {
    openGame.canBeFired = firedCheck.checked;
    saveGame(getCurrentSlot(), openGame);
  });
}

// Storage: how much room the browser gives this site, how much is used, and how big each save is.
function formatSize(bytes) {
  if (bytes >= 1024 * 1024 * 1024) {
    return (bytes / (1024 * 1024 * 1024)).toFixed(1) + " GB";
  }
  if (bytes >= 1024 * 1024) {
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  }
  return Math.max(1, Math.round(bytes / 1024)) + " KB";
}

async function drawStorage() {
  const summary = document.getElementById("storage-summary");
  const slots = document.getElementById("storage-slots");
  const persistNote = document.getElementById("storage-persist");
  const persistButton = document.getElementById("storage-persist-button");
  slots.replaceChildren();
  for (const entry of listSaves()) {
    const size = JSON.stringify(entry.save).length;
    slots.append(make("li", "", "Slot " + entry.slot + ": " + (entry.save.leagueName || "a game") + ", year " + entry.save.year + ", " + formatSize(size)));
  }
  if (!navigator.storage || !navigator.storage.estimate) {
    summary.textContent = "This browser does not say how much room it gives. Saves are kept in the browser's database.";
    return;
  }
  const estimate = await navigator.storage.estimate();
  summary.textContent = "The browser lets this site use about " + formatSize(estimate.quota) + " in all and " + formatSize(estimate.usage) + " is used (saves, and anything else the site keeps).";
  if (navigator.storage.persisted) {
    const kept = await navigator.storage.persisted();
    persistNote.textContent = kept ? "The browser has promised to keep the saves, even when the disk is nearly full." : "The browser may delete the saves if the disk is nearly full, unless you ask it to keep them.";
    persistButton.hidden = kept || !navigator.storage.persist;
    persistButton.onclick = async function () {
      await navigator.storage.persist();
      drawStorage();
    };
  }
}

drawStorage();

// No scrolling: the sections are tabs.
enableFit();
const sectionLabels = ["Playing a game", "This game", "Colors", "Shortcut keys", "Storage"];
const sectionElements = Array.from(document.querySelectorAll("main > .settings__section"));
sectionElements.forEach(function (element) { element.remove(); });
document.querySelector("main").append(makeTabs(sectionElements.map(function (element, index) { return { label: sectionLabels[index] || "More", element: element }; })));
