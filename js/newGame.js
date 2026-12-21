import { generatePlayers } from "./playerGenerator.js";
import { PLAYER_COUNT } from "../data/playerConfig.js";
import { saveGame, findEmptySlot, clearAllGames } from "./storage.js";

const newGameButton = document.getElementById("new-game-button");
const menuMessage = document.getElementById("menu-message");


newGameButton.addEventListener("click", function () {
  const slot = findEmptySlot();
  if (slot === null) {
    menuMessage.textContent = "All 3 save slots are in use.";
    return;
  }
  const players = generatePlayers(PLAYER_COUNT);
  saveGame(slot, { playerDatabase: players, createdAt: Date.now() });
  window.location.href = "playerDatabase.html";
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