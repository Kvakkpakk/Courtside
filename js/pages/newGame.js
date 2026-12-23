import { generateLeague } from "../generation/teamGenerator.js";
import { saveGame, findEmptySlot, clearAllGames } from "../shared/storage.js";

const newGameButton = document.getElementById("new-game-button");
const menuMessage = document.getElementById("menu-message");

newGameButton.addEventListener("click", function () {
  const slot = findEmptySlot();
  if (slot === null) {
    menuMessage.textContent = "All 3 save slots are in use.";
    return;
  }
  const league = generateLeague();
  saveGame(slot, {
    teams: league.teams,
    playerDatabase: league.players,
    coaches: league.coaches,
    commentators: league.commentators,
    createdAt: Date.now(),
  });
  window.location.href = "home.html";
});

const loadSaveButton = document.getElementById("load-save-button");

loadSaveButton.addEventListener("click", function () {
  window.location.href = "loadSave.html";
});

const clearSavesButton = document.getElementById("clear-saves-button");

clearSavesButton.addEventListener("click", function () {
  if (window.confirm("Delete all saved games?")) {
    clearAllGames();
    menuMessage.textContent = "All saves deleted.";
  }
});
