import { distanceBetween } from "./geometry.js";
import { SPACE_HEX_RADIUS_FEET } from "../../../data/match3/spaceConfig.js";

// The space layer: who controls which part of the floor. Read only, a pure function of where the figures stand:
// it moves nobody and decides nothing until a rule reads it. The floor is cut into flat-topped hexagons; a cell goes to the group (a side) of the figure nearest to its middle, and
// its `margin` is how many feet nearer he is than the nearest figure of any other group (0: the cell is contested).
//   const cells = getSpaceControl(figures, { minX, maxX, minY, maxY });   // figures: [{ id, group, x, y }]
//   getSpaceShares(cells)                                                   // { [group]: share of the cells, 0 to 1 }

const centresCache = new Map();

// The middles of the hexagons that cover the box, row by row (columns 1.5 radii apart, every other column half a cell down).
export function getHexCentres(bounds, radius = SPACE_HEX_RADIUS_FEET) {
  const key = [bounds.minX, bounds.maxX, bounds.minY, bounds.maxY, radius].join(",");
  let centres = centresCache.get(key);
  if (centres === undefined) {
    centres = [];
    const height = Math.sqrt(3) * radius;
    for (let column = 0; bounds.minX + column * 1.5 * radius <= bounds.maxX; column++) {
      const x = bounds.minX + column * 1.5 * radius;
      const shift = column % 2 === 0 ? 0 : height / 2;
      for (let y = bounds.minY + shift; y <= bounds.maxY; y += height) {
        centres.push({ x, y });
      }
    }
    centresCache.set(key, centres);
  }
  return centres;
}

// The corners of the hexagon round a middle (flat top), for drawing.
export function getHexCorners(centre, radius = SPACE_HEX_RADIUS_FEET) {
  const corners = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i;
    corners.push({ x: centre.x + radius * Math.cos(angle), y: centre.y + radius * Math.sin(angle) });
  }
  return corners;
}

export function getSpaceControl(figures, bounds, radius = SPACE_HEX_RADIUS_FEET) {
  const centres = getHexCentres(bounds, radius);
  const cells = [];
  for (const centre of centres) {
    let nearest = null;
    let nearestDistance = Infinity;
    for (const figure of figures) {
      const distance = distanceBetween(centre, figure);
      // On an exact tie the lower id keeps the cell, so the same floor always gives the same cells.
      if (distance < nearestDistance || (distance === nearestDistance && nearest !== null && figure.id < nearest.id)) {
        nearest = figure;
        nearestDistance = distance;
      }
    }
    let other = Infinity;
    for (const figure of figures) {
      if (nearest !== null && figure.group !== nearest.group) {
        other = Math.min(other, distanceBetween(centre, figure));
      }
    }
    cells.push({ x: centre.x, y: centre.y, group: nearest === null ? null : nearest.group, nearestId: nearest === null ? null : nearest.id, margin: other === Infinity ? Infinity : other - nearestDistance });
  }
  return cells;
}

export function getSpaceShares(cells) {
  const counts = {};
  for (const cell of cells) {
    if (cell.group !== null) { counts[cell.group] = (counts[cell.group] || 0) + 1; }
  }
  const shares = {};
  for (const group of Object.keys(counts)) { shares[group] = counts[group] / cells.length; }
  return shares;
}
