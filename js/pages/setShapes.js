import { enableFit, makePager } from "../shared/fit.js";
import { sets, setIds } from "../../data/match/sets.js";
import { zoneLabels } from "../../data/match/zoneLabels.js";
import { getAllShapes, groupShapesByFamily, getDisplayShape, getShapeKey } from "../sets/shapes.js";
import { createSetDiagram } from "../view/diagram.js";

enableFit();
const filters = document.getElementById("shape-filters");
const families = document.getElementById("shape-families");

const ALL_FAMILIES = "all";

const groups = groupShapesByFamily(getAllShapes());

// The current sets, found by their shape, so the page can mark them.
const currentSetLabels = {};
for (const setId of setIds) {
  currentSetLabels[getShapeKey(sets[setId].slots.map((slot) => slot.zone))] = sets[setId].label;
}

// A number for each shape in the order shown, only for talking about the shapes.
let nextNumber = 1;
for (const group of groups) {
  for (const shape of group.shapes) {
    shape.number = nextNumber;
    nextNumber++;
  }
}

let selectedFamily = ALL_FAMILIES;

function createShapeCard(shape) {
  const card = document.createElement("li");
  const setLabel = currentSetLabels[shape.key];
  card.className = setLabel === undefined ? "shape-card" : "shape-card shape-card--current";
  card.title = shape.zones.map((id) => zoneLabels[id]).join(", ");

  const text = setLabel === undefined ? "#" + shape.number : "#" + shape.number + " " + setLabel;
  card.append(createSetDiagram(getDisplayShape(shape.zones)), text);
  return card;
}

// The shapes in pages that fill the window (no scrolling, Ola): PageUp and PageDown; the family buttons filter, as before.
function drawFamilies() {
  families.replaceChildren();
  const shapes = [];
  for (const group of groups) {
    if (selectedFamily === ALL_FAMILIES || selectedFamily === group.family) {
      shapes.push(...group.shapes);
    }
  }
  const cols = Math.max(1, Math.floor((Math.min(window.innerWidth, 1800) - 32) / 124));
  const rows = Math.ceil(shapes.length / cols);
  families.append(makePager({
    count: () => rows,
    minRows: 1,
    rowHeight: 150,
    renderPage(body, from, to) {
      const grid = document.createElement("ul");
      grid.className = "shape-grid";
      grid.style.gridTemplateColumns = "repeat(" + cols + ", 1fr)";
      grid.append(...shapes.slice(from * cols, to * cols).map(createShapeCard));
      body.append(grid);
    },
  }));
  for (const button of filters.children) {
    button.setAttribute("aria-pressed", String(button.dataset.family === selectedFamily));
  }
}

function addFilterButton(family, text) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "shape-filters__button";
  button.dataset.family = family;
  button.textContent = text;
  button.addEventListener("click", () => {
    selectedFamily = family;
    drawFamilies();
  });
  filters.append(button);
}

const totalShapes = groups.reduce((sum, group) => sum + group.shapes.length, 0);
addFilterButton(ALL_FAMILIES, "All " + totalShapes);
for (const group of groups) {
  addFilterButton(group.family, group.family + " (" + group.shapes.length + ")");
}
drawFamilies();
