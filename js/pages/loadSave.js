import {
  listSaves,
  getCurrentSlot,
  setCurrentSlot,
  deleteGame,
} from "../shared/storage.js";

const saveList = document.getElementById("save-list");
const loadSaveMessage = document.getElementById("load-save-message");

// Returns the text for when a save was created ("" for older saves without a date).
function formatCreatedAt(createdAt) {
  if (createdAt === undefined) {
    return "";
  }
  return new Date(createdAt).toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

// Returns the description line for a save, e.g. "30 players · Created 20 Dec 2026, 17:31".
function createSaveDetails(save) {
  const details = [];

  if (save.playerDatabase !== undefined) {
    details.push(save.playerDatabase.length + " players");
  }

  const createdAt = formatCreatedAt(save.createdAt);
  if (createdAt !== "") {
    details.push("Created " + createdAt);
  }

  return details.join(" · ");
}

// Opens a save in the player database.
function loadSelectedSave(slot) {
  setCurrentSlot(slot);
  window.location.href = "playerDatabase.html";
}

// Deletes one save after confirming, then redraws the list.
function deleteSelectedSave(slot) {
  if (!window.confirm("Delete save " + slot + "?")) {
    return;
  }
  deleteGame(slot);
  renderSaves();
  loadSaveMessage.textContent = "Save " + slot + " deleted.";
}

// Returns one list item with the info and buttons for a save slot.
function createSaveItem(slot, save) {
  const item = document.createElement("li");
  item.className = "save-list__item";

  const info = document.createElement("div");
  info.className = "save-list__info";

  const title = document.createElement("h2");
  title.className = "save-list__title";
  title.textContent = "Save " + slot;
  if (getCurrentSlot() === slot) {
    title.textContent += " (current)";
  }

  const details = document.createElement("p");
  details.className = "save-list__details";
  details.textContent = createSaveDetails(save);

  info.append(title, details);

  const actions = document.createElement("div");
  actions.className = "save-list__actions";

  const loadButton = document.createElement("button");
  loadButton.type = "button";
  loadButton.className = "save-list__button";
  loadButton.textContent = "Load";
  loadButton.setAttribute("aria-label", "Load save " + slot);
  loadButton.addEventListener("click", function () {
    loadSelectedSave(slot);
  });

  const deleteButton = document.createElement("button");
  deleteButton.type = "button";
  deleteButton.className = "save-list__button save-list__button--delete";
  deleteButton.textContent = "Delete";
  deleteButton.setAttribute("aria-label", "Delete save " + slot);
  deleteButton.addEventListener("click", function () {
    deleteSelectedSave(slot);
  });

  actions.append(loadButton, deleteButton);
  item.append(info, actions);

  return item;
}

// Draws one item per used save slot, or an empty-state message when there are none.
function renderSaves() {
  saveList.innerHTML = "";

  const saves = listSaves();

  if (saves.length === 0) {
    const emptyItem = document.createElement("li");
    emptyItem.className = "save-list__empty";
    emptyItem.textContent =
      "No saved games yet. Start a new game from the main menu.";
    saveList.append(emptyItem);
    return;
  }

  for (const entry of saves) {
    saveList.append(createSaveItem(entry.slot, entry.save));
  }
}

renderSaves();
