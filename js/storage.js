const SAVE_KEY_PREFIX = "gameSave";
const CURRENT_SLOT_KEY = "currentSlot";
const SLOT_COUNT = 3;

// Bump this when the save format changes, so old saves can be told apart.
const CURRENT_SAVE_VERSION = 1;

// Save the game
export function saveGame(slot, gameSave) {
  gameSave.saveVersion = CURRENT_SAVE_VERSION;
  localStorage.setItem(SAVE_KEY_PREFIX + slot, JSON.stringify(gameSave));
  localStorage.setItem(CURRENT_SLOT_KEY, slot);
}

// Load the game
export function loadGame(slot) {
  const saved = localStorage.getItem(SAVE_KEY_PREFIX + slot);
  if (saved === null) {
    return null;
  }
  return JSON.parse(saved);
}

// Load the game into different pages
export function loadCurrentGame() {
  return loadGame(localStorage.getItem(CURRENT_SLOT_KEY));
}

// Find an available save slot
export function findEmptySlot() {
  for (let slot = 1; slot <= SLOT_COUNT; slot++) {
    if (loadGame(slot) === null) {
      return slot;
    }
  }
  return null;
}

// Returns the number of the slot being played, or null if there is none
export function getCurrentSlot() {
  const slot = localStorage.getItem(CURRENT_SLOT_KEY);
  if (slot === null) {
    return null;
  }
  return Number(slot);
}

// Makes a slot the one the other pages load from
export function setCurrentSlot(slot) {
  localStorage.setItem(CURRENT_SLOT_KEY, slot);
}

// Returns a list with one entry ({ slot, save }) for each used slot
export function listSaves() {
  const saves = [];
  for (let slot = 1; slot <= SLOT_COUNT; slot++) {
    const save = loadGame(slot);
    if (save !== null) {
      saves.push({ slot: slot, save: save });
    }
  }
  return saves;
}

// Deletes one save, and forgets the current-slot marker if it pointed to it
export function deleteGame(slot) {
  localStorage.removeItem(SAVE_KEY_PREFIX + slot);
  if (getCurrentSlot() === slot) {
    localStorage.removeItem(CURRENT_SLOT_KEY);
  }
}

// Removes all save slots and the current-slot marker.
export function clearAllGames() {
  for (let slot = 1; slot <= SLOT_COUNT; slot++) {
    localStorage.removeItem(SAVE_KEY_PREFIX + slot);
  }
  localStorage.removeItem(CURRENT_SLOT_KEY);
}
