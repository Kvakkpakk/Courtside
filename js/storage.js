const SAVE_KEY_PREFIX = "gameSave";
const CURRENT_SLOT_KEY = "currentSlot";
const SLOT_COUNT = 3;

// Save the game
export function saveGame(slot, gameSave) {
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

// Removes all save slots and the current-slot marker.
export function clearAllGames() {
  for (let slot = 1; slot <= SLOT_COUNT; slot++) {
    localStorage.removeItem(SAVE_KEY_PREFIX + slot);
  }
  localStorage.removeItem(CURRENT_SLOT_KEY);
}
