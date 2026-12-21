import { loadCurrentGame } from "../shared/storage.js";
import { playtypes } from "../../data/player/playtypes.js";
import {
  basketballAttributes,
  basketballAttributeNames,
  positions as positionOrder,
} from "../../data/player/playerConfig.js";

// The save the player is currently playing (null if none exists).
const gameSave = loadCurrentGame();
const tableBody = document.getElementById("player-database-table-body");
let selectedIds = [];

// Draws one table row per player in the given list.
function renderTable(playerList) {
  tableBody.innerHTML = "";

  for (const player of playerList) {
    const row = document.createElement("tr");

    const selectCell = document.createElement("td");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.value = player.id;
    checkbox.checked = selectedIds.includes(player.id);
    checkbox.setAttribute(
      "aria-label",
      "Select " + player.firstName + " " + player.lastName,
    );
    selectCell.append(checkbox);

    const firstNameCell = document.createElement("td");
    firstNameCell.textContent = player.firstName;

    const lastNameCell = document.createElement("td");
    lastNameCell.textContent = player.lastName;

    const positionCell = document.createElement("td");
    positionCell.textContent = player.positions.join("/").toUpperCase();

    const ageCell = document.createElement("td");
    ageCell.textContent = player.age;

    row.append(selectCell, firstNameCell, lastNameCell, positionCell, ageCell);

    for (const attributeName of basketballAttributeNames) {
      const attributeCell = document.createElement("td");
      attributeCell.textContent = player[attributeName];
      row.append(attributeCell);
    }

    // The loadout is shown as short playtype tags, e.g. "ISO, SPOT".
    const loadoutCell = document.createElement("td");
    loadoutCell.textContent = player.loadout
      .map(function (playtypeId) {
        return playtypes[playtypeId].abbreviation;
      })
      .join(", ");
    row.append(loadoutCell);

    tableBody.append(row);
  }
}

// Returns the values ("pg", "c", ...) of all ticked position checkboxes.
function getCheckedPositions(positionCheckboxes) {
  const checkedPositions = [];

  for (const checkbox of positionCheckboxes) {
    if (checkbox.checked) {
      checkedPositions.push(checkbox.value);
    }
  }

  return checkedPositions;
}

// Returns true if the player matches both the search text and the positions.
function playerMatchesFilters(player, searchText, checkedPositions) {
  const matchesName =
    player.firstName.toLowerCase().includes(searchText) ||
    player.lastName.toLowerCase().includes(searchText);

  // No ticked positions means every player passes.
  const matchesPosition =
    checkedPositions.length === 0 ||
    player.positions.some(function (position) {
      return checkedPositions.includes(position);
    });

  return matchesName && matchesPosition;
}

// Returns a sorted copy of the player list (numbers and text both work).
function sortPlayers(playerList, column, direction) {
  const sortedPlayers = [...playerList];

  sortedPlayers.sort(function (playerA, playerB) {
    let result;

    if (column === "positions") {
      // Rank players by their first listed position: pg, sg, sf, pf, c.
      result =
        positionOrder.indexOf(playerA.positions[0]) -
        positionOrder.indexOf(playerB.positions[0]);
    } else if (typeof playerA[column] === "number") {
      result = playerA[column] - playerB[column];
    } else {
      result = playerA[column].localeCompare(playerB[column]);
    }

    return direction === "ascending" ? result : -result;
  });

  return sortedPlayers;
}

// Adds one sortable header cell per attribute in the config.
function renderAttributeHeaders() {
  const headerRow = document.getElementById("player-table-header-row");

  for (const attribute of basketballAttributes) {
    const headerCell = document.createElement("th");
    headerCell.scope = "col";

    const button = document.createElement("button");
    button.className = "player-table__sort-button";
    button.type = "button";
    button.dataset.sort = attribute.name;

    const abbreviation = document.createElement("abbr");
    abbreviation.title = attribute.label;
    abbreviation.textContent = attribute.abbreviation;

    button.append(abbreviation);
    headerCell.append(button);
    headerRow.append(headerCell);
  }

  // The loadout column isn't sortable, so it only gets a plain header.
  const loadoutHeader = document.createElement("th");
  loadoutHeader.scope = "col";
  loadoutHeader.textContent = "Loadout";
  headerRow.append(loadoutHeader);
}

// Sets up the page: draws the table and connects search, filter and sorting.
function startPage() {
  const players = gameSave.playerDatabase;

  // The attribute headers must exist before the sort buttons are collected below.
  renderAttributeHeaders();

  const searchInput = document.getElementById("search-input");
  const positionCheckboxes = document.querySelectorAll(".position-checkbox");
  const sortButtons = document.querySelectorAll(".player-table__sort-button");

  // Current sorting: which field, and in which direction.
  let sortColumn = "lastName";
  let sortDirection = "ascending";

  // Clicking a header sorts by that column; clicking it again flips the direction.
  for (const button of sortButtons) {
    button.addEventListener("click", function () {
      const clickedColumn = button.dataset.sort;

      if (clickedColumn === sortColumn) {
        sortDirection =
          sortDirection === "ascending" ? "descending" : "ascending";
      } else {
        sortColumn = clickedColumn;
        sortDirection = "ascending";
      }

      // Show the sort arrow only on the clicked column.
      for (const otherButton of sortButtons) {
        otherButton.parentElement.removeAttribute("aria-sort");
      }
      button.parentElement.setAttribute("aria-sort", sortDirection);

      applyFilters();
    });
  }

  // Redraws the table: filter by search and position, then sort.
  function applyFilters() {
    const searchText = searchInput.value.toLowerCase();
    const checkedPositions = getCheckedPositions(positionCheckboxes);

    const filteredPlayers = players.filter(function (player) {
      return playerMatchesFilters(player, searchText, checkedPositions);
    });

    const sortedPlayers = sortPlayers(
      filteredPlayers,
      sortColumn,
      sortDirection,
    );
    renderTable(sortedPlayers);
  }

  // Run applyFilters whenever the search text or a checkbox changes.
  searchInput.addEventListener("input", applyFilters);
  for (const checkbox of positionCheckboxes) {
    checkbox.addEventListener("change", applyFilters);
  }

  // Draw the table for the first time.
  applyFilters();
}

// Without a save, send the player back to the start page.
if (gameSave === null) {
  window.location.href = "index.html";
} else {
  startPage();
}
