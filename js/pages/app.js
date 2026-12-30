import { loadCurrentGame } from "../shared/storage.js";
import { enableFit, makePager, bindKeys } from "../shared/fit.js";
import { playtypes } from "../../data/player/playtypes.js";
import { BEHAVIOR_LEVELS, COACHABILITY_TYPES } from "../../data/player/behaviorConfig.js";
import { formatHeight, formatWeight } from "../shared/units.js";
import {
  basketballAttributes,
  basketballAttributeNames,
  positions as positionOrder,
} from "../../data/player/playerConfig.js";

enableFit();

// The save the player is currently playing (null if none exists).
const gameSave = loadCurrentGame();
const tableBody = document.getElementById("player-database-table-body");
let selectedIds = [];

// The columns after the stats. Each has a sort value (a number) and the text shown.
const levelColumns = [
  {
    name: "drift",
    label: "Drift",
    getText: function (player) {
      return player.drift === undefined ? "–" : BEHAVIOR_LEVELS[player.drift];
    },
  },
  {
    name: "screening",
    label: "Screening",
    getText: function (player) {
      return player.screening === undefined ? "–" : BEHAVIOR_LEVELS[player.screening];
    },
  },
  {
    name: "coachability",
    label: "Coachability",
    getText: function (player) {
      const type = COACHABILITY_TYPES.find(function (candidate) {
        return candidate.id === player.coachability;
      });
      return type === undefined ? "–" : type.label;
    },
  },
];

// Draws one table row per player in the given list.
function renderTable(playerList, from = 0, to = playerList.length) {
  tableBody.innerHTML = "";

  for (const player of playerList.slice(from, to)) {
    const row = document.createElement("tr");
    row.dataset.row = "";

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
    // The last name opens the player's card.
    const cardLink = document.createElement("a");
    cardLink.href = "player.html?id=" + player.id;
    cardLink.textContent = player.lastName;
    lastNameCell.append(cardLink);

    const positionCell = document.createElement("td");
    positionCell.textContent = player.positions.join("/").toUpperCase();

    const ageCell = document.createElement("td");
    ageCell.textContent = player.age;

    row.append(selectCell, firstNameCell, lastNameCell, positionCell, ageCell);

    // Saves from before the new stats were added have no value for them, so they show a dash.
    for (const attributeName of basketballAttributeNames) {
      const attributeCell = document.createElement("td");
      attributeCell.textContent = player[attributeName] === undefined ? "–" : player[attributeName];
      row.append(attributeCell);
    }

    const heightCell = document.createElement("td");
    heightCell.textContent = formatHeight(player.height);
    row.append(heightCell);

    const wingspanCell = document.createElement("td");
    wingspanCell.textContent = player.wingspan === undefined ? "–" : formatHeight(player.wingspan);
    row.append(wingspanCell);

    const weightCell = document.createElement("td");
    weightCell.textContent = formatWeight(player.weight);
    row.append(weightCell);

    for (const column of levelColumns) {
      const levelCell = document.createElement("td");
      levelCell.textContent = column.getText(player);
      row.append(levelCell);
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
// A search ignores case and accents: "ostergaard" finds "Østergaard" and "dorđević" finds "Đorđević".
function simplify(text) {
  return text
    .toLowerCase()
    .replace(/ø/g, "o").replace(/æ/g, "ae").replace(/đ/g, "d").replace(/ð/g, "d").replace(/þ/g, "th").replace(/ł/g, "l").replace(/ß/g, "ss").replace(/ı/g, "i")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function playerMatchesFilters(player, searchText, checkedPositions) {
  const matchesName =
    simplify(player.firstName).includes(searchText) ||
    simplify(player.lastName).includes(searchText) ||
    simplify(player.firstName + " " + player.lastName).includes(searchText) ||
    (player.nickname !== undefined && simplify(player.nickname.text).includes(searchText));

  // No ticked positions means every player passes.
  const matchesPosition =
    checkedPositions.length === 0 ||
    player.positions.some(function (position) {
      return checkedPositions.includes(position);
    });

  return matchesName && matchesPosition;
}

function getCoachabilityOrder(player) {
  const index = COACHABILITY_TYPES.findIndex(function (type) {
    return type.id === player.coachability;
  });
  return index === -1 ? COACHABILITY_TYPES.length : index;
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
    } else if (column === "coachability") {
      // Order by how far the coach can push: immovable first, coachable last.
      result = getCoachabilityOrder(playerA) - getCoachabilityOrder(playerB);
    } else if (playerA[column] === undefined || playerB[column] === undefined) {
      // A player from an old save has no value: those go last when ascending.
      result = (playerA[column] === undefined ? 1 : 0) - (playerB[column] === undefined ? 1 : 0);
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

  // Height and the per-player levels sort like the stats.
  const extraColumns = [{ name: "height", label: "Height", abbreviation: "HGT" }, { name: "wingspan", label: "Wingspan", abbreviation: "WSP" }, { name: "weight", label: "Weight", abbreviation: "WGT" }, ...levelColumns];
  for (const column of extraColumns) {
    const headerCell = document.createElement("th");
    headerCell.scope = "col";
    const button = document.createElement("button");
    button.className = "player-table__sort-button";
    button.type = "button";
    button.dataset.sort = column.name;
    const abbreviation = document.createElement("abbr");
    abbreviation.title = column.label;
    abbreviation.textContent = column.abbreviation === undefined ? column.label : column.abbreviation;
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

  // No scrolling (Ola): the table is shown in pages that fill the window (PageUp / PageDown, Home / End); "/" goes to the search.
  let shown = [];
  const wrapper = document.querySelector(".player-table-wrapper");
  const pager = makePager({
    count: function () { return shown.length; },
    renderPage: function (body, from, to) {
      if (wrapper.parentElement !== body) {
        body.append(wrapper);
      }
      renderTable(shown, from, to);
    },
    headerHeight: function () { return wrapper.querySelector("thead").getBoundingClientRect().height; },
  });
  document.querySelector("main").append(pager);
  bindKeys({ "/": function () { searchInput.focus(); } });

  // Redraws the table: filter by search and position, then sort.
  function applyFilters() {
    const searchText = simplify(searchInput.value.trim());
    const checkedPositions = getCheckedPositions(positionCheckboxes);

    const filteredPlayers = players.filter(function (player) {
      return playerMatchesFilters(player, searchText, checkedPositions);
    });

    const sortedPlayers = sortPlayers(
      filteredPlayers,
      sortColumn,
      sortDirection,
    );
    shown = sortedPlayers;
    pager.refresh();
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
