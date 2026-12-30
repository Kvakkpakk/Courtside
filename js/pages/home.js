import { loadCurrentGame } from "../shared/storage.js";
import { enableFit, bindKeys } from "../shared/fit.js";

// The home page of a loaded game: where new game and load save lead, with a link to every part of the game.
// Without a save the player is sent back to the start page.

const gameSave = loadCurrentGame();

if (gameSave === null || gameSave === undefined || !gameSave.teams || !gameSave.playerDatabase) {
  window.location.href = "index.html";
} else {
  const seat = gameSave.seat;
  const mine = seat && seat.teamIds ? gameSave.teams.filter(function (team) { return seat.teamIds.includes(team.id); }).map(function (team) { return team.name; }).join(", ") : "";
  document.getElementById("home-summary").textContent = (gameSave.leagueName ? gameSave.leagueName + ", year " + gameSave.year + ". " : "") + gameSave.teams.length + " teams, " + gameSave.playerDatabase.length + " players." + (mine ? " Your seat: " + seat.kind + ", " + mine + "." : "");
}

if (gameSave && gameSave.seat && gameSave.seat.kind === "journalist") {
  const link = document.getElementById("my-team-link");
  link.hidden = false;
  link.href = "news.html";
  link.textContent = "The papers";
} else if (gameSave && gameSave.seat && (gameSave.seat.teamIds.length > 0 || (gameSave.seat.kind === "player" && gameSave.seat.playerId))) {
  const link = document.getElementById("my-team-link");
  link.hidden = false;
  link.href = gameSave.seat.kind === "player" && gameSave.seat.playerId ? "player.html?id=" + gameSave.seat.playerId : "team.html?id=" + gameSave.seat.teamIds[0];
  link.textContent = gameSave.seat.kind === "player" ? "My player" : gameSave.seat.teamIds.length > 1 ? "My first team" : "My team";
}

if (gameSave && gameSave.seat && (gameSave.seat.kind === "owner" || gameSave.seat.kind === "sandbox")) {
  const office = document.getElementById("office-link");
  if (office) {
    office.hidden = false;
  }
}

// No scrolling, all from the keyboard (Ola): every link has a letter (shown on it).
enableFit();
const keyMap = {};
for (const link of document.querySelectorAll(".main-menu a[data-key]")) {
  keyMap[link.dataset.key] = function () {
    if (link.hidden) {
      return false;
    }
    location.href = link.href;
  };
}
bindKeys(keyMap);
