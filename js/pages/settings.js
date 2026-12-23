import { loadControls, saveControls, setKey, resetKeys } from "../shared/controls.js";
import { KEY_LABELS, KEY_SECTIONS } from "../../data/match/controlsConfig.js";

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

function drawKeys() {
  keysSections.replaceChildren();
  for (const section of KEY_SECTIONS) {
    const group = make("div", "settings__section");
    group.append(make("h3", "", section.title));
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
    keysSections.append(group);
  }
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
document.getElementById("keys-reset").addEventListener("click", function () {
  resetKeys(controls);
  saveControls(controls);
  keysMessage.textContent = "";
  drawKeys();
});
drawKeys();
