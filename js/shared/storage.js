// The saves live in IndexedDB (a browser database with room for far more than the roughly 5 MB of localStorage, which three growing saves would fill; Ola, 24 Dec).
// The rest of the game keeps using the same synchronous functions: every save is read into memory once when this module loads (top-level await, so a page
// starts when the saves are ready), reads come from memory, and a save is written to memory at once and to the database right behind it.
// The number of the slot being played (a few bytes) stays in localStorage. A save left in localStorage by an earlier version is moved into the database
// the first time, and wins over an older copy of the same slot there.

const SAVE_KEY_PREFIX = "gameSave";
const CURRENT_SLOT_KEY = "currentSlot";
// How many saves there can be (Ola, 24 Dec: 10; it was 3 while the saves had to fit in localStorage).
const SLOT_COUNT = 10;
const DATABASE_NAME = "courtside";
const STORE_NAME = "saves";

// Bump this when the save format changes, so old saves can be told apart.
const CURRENT_SAVE_VERSION = 1;

const cache = {};
let database = null;
let pending = Promise.resolve();
let saveCounter = 0;
const stamps = {};

function requestDone(request) {
  return new Promise(function (resolve, reject) {
    request.onsuccess = function () { resolve(request.result); };
    request.onerror = function () { reject(request.error); };
  });
}

function transactionDone(transaction) {
  return new Promise(function (resolve, reject) {
    transaction.oncomplete = function () { resolve(); };
    transaction.onerror = function () { reject(transaction.error); };
    transaction.onabort = function () { reject(transaction.error); };
  });
}

function openDatabase() {
  return new Promise(function (resolve, reject) {
    const request = indexedDB.open(DATABASE_NAME, 1);
    request.onupgradeneeded = function () { request.result.createObjectStore(STORE_NAME); };
    request.onsuccess = function () { resolve(request.result); };
    request.onerror = function () { reject(request.error); };
  });
}

async function startUp() {
  try {
    database = await openDatabase();
    const store = database.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME);
    for (let slot = 1; slot <= SLOT_COUNT; slot++) {
      const found = await requestDone(store.get(slot));
      if (found !== undefined) {
        cache[slot] = found;
      }
    }
  } catch (error) {
    // No database (some private modes): the saves stay in localStorage as before.
    database = null;
    console.warn("IndexedDB is not available, saves stay in localStorage.", error);
  }
  for (let slot = 1; slot <= SLOT_COUNT; slot++) {
    const old = localStorage.getItem(SAVE_KEY_PREFIX + slot);
    if (old === null) {
      continue;
    }
    if (database === null) {
      cache[slot] = JSON.parse(old);
      continue;
    }
    cache[slot] = JSON.parse(old);
    try {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).put(cache[slot], slot);
      await transactionDone(transaction);
      localStorage.removeItem(SAVE_KEY_PREFIX + slot);
    } catch (error) {
      console.error("The old save of slot " + slot + " could not be moved to the database.", error);
    }
  }
}

await startUp();

// A write starts at once, inside the call that saves (a page that saves and then navigates away still gets the write started); the database runs writes to the same
// store in the order they were started, so a slow earlier write never lands after a newer one.
function startWrite(work) {
  const written = (function () {
    try {
      return work();
    } catch (error) {
      return Promise.reject(error);
    }
  })().catch(function (error) {
    console.error("The save could not be written to the database.", error);
  });
  pending = Promise.all([pending, written]);
}

// Resolves when everything saved so far is in the database (for code that wants to be sure before it leaves the page).
export function waitForSaves() {
  return pending;
}

// Save the game
export function saveGame(slot, gameSave) {
  gameSave.saveVersion = CURRENT_SAVE_VERSION;
  cache[slot] = structuredClone(gameSave);
  if (database === null) {
    localStorage.setItem(SAVE_KEY_PREFIX + slot, JSON.stringify(gameSave));
  } else {
    const copy = cache[slot];
    // A page that saves and then leaves may be gone before the database has committed. So the save is also put in localStorage for the moment (the next page
    // moves it into the database as it starts) and taken out again once the database has it. A save too big for localStorage just skips this.
    const stamp = ++saveCounter;
    stamps[slot] = stamp;
    try {
      localStorage.setItem(SAVE_KEY_PREFIX + slot, JSON.stringify(gameSave));
    } catch (error) {
      // Too big for localStorage: only the database has it.
    }
    startWrite(function () {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).put(copy, slot);
      return transactionDone(transaction).then(function () {
        if (stamps[slot] === stamp) {
          localStorage.removeItem(SAVE_KEY_PREFIX + slot);
        }
      });
    });
  }
  localStorage.setItem(CURRENT_SLOT_KEY, slot);
}

// Load the game (a copy, so that changing it does not change the save until it is saved)
export function loadGame(slot) {
  const saved = cache[slot];
  if (saved === undefined) {
    return null;
  }
  return structuredClone(saved);
}

// Load the game into different pages
export function loadCurrentGame() {
  return loadGame(localStorage.getItem(CURRENT_SLOT_KEY));
}

// Find an available save slot
export function findEmptySlot() {
  for (let slot = 1; slot <= SLOT_COUNT; slot++) {
    if (cache[slot] === undefined) {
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

function removeSlot(slot) {
  delete cache[slot];
  stamps[slot] = ++saveCounter;
  localStorage.removeItem(SAVE_KEY_PREFIX + slot);
  if (database !== null) {
    startWrite(function () {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).delete(slot);
      return transactionDone(transaction);
    });
  }
}

// Deletes one save, and forgets the current-slot marker if it pointed to it
export function deleteGame(slot) {
  removeSlot(slot);
  if (getCurrentSlot() === slot) {
    localStorage.removeItem(CURRENT_SLOT_KEY);
  }
}

// Removes all save slots and the current-slot marker.
export function clearAllGames() {
  for (let slot = 1; slot <= SLOT_COUNT; slot++) {
    removeSlot(slot);
  }
  localStorage.removeItem(CURRENT_SLOT_KEY);
}
