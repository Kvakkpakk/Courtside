import { loadCurrentGame } from "../shared/storage.js";

// The home page of a loaded game: where new game and load save lead, with a link to every part of the game.
// Without a save the player is sent back to the start page.

const gameSave = loadCurrentGame();

if (gameSave === null || gameSave === undefined || !gameSave.teams || !gameSave.playerDatabase) {
  window.location.href = "index.html";
} else {
  document.getElementById("home-summary").textContent = gameSave.teams.length + " teams, " + gameSave.playerDatabase.length + " players.";
}
