import { COURT3_SPACING } from "../../data/match3/court3ViewConfig.js";

// The overlap push of the court3 drawing: figures closer than the minimum distance are moved apart in the picture only (the engine's places are the truth and are never changed), each at
// most the maximum shift from his true spot. `points` is [{x, y}] in court feet; returns the drawn places in the same order, new objects.
export function spreadFigures(points) {
  const drawn = points.map(function (p) { return { x: p.x, y: p.y }; });
  const { minDistanceFeet, maxShiftFeet, passes } = COURT3_SPACING;
  for (let pass = 0; pass < passes; pass++) {
    for (let i = 0; i < drawn.length; i++) {
      for (let j = i + 1; j < drawn.length; j++) {
        pushPair(drawn, points, i, j, minDistanceFeet, maxShiftFeet);
      }
    }
  }
  return drawn;
}

function pushPair(drawn, truth, i, j, minDistance, maxShift) {
  const dx = drawn[j].x - drawn[i].x;
  const dy = drawn[j].y - drawn[i].y;
  const distance = Math.hypot(dx, dy);
  if (distance >= minDistance) {
    return;
  }
  // On top of each other: the direction is the way of the true spots, or along the court.
  const ux = distance > 1e-6 ? dx / distance : 1;
  const uy = distance > 1e-6 ? dy / distance : 0;
  const half = (minDistance - distance) / 2;
  move(drawn[i], truth[i], -ux * half, -uy * half, maxShift);
  move(drawn[j], truth[j], ux * half, uy * half, maxShift);
}

function move(drawnPoint, truePoint, dx, dy, maxShift) {
  let x = drawnPoint.x + dx - truePoint.x;
  let y = drawnPoint.y + dy - truePoint.y;
  const shift = Math.hypot(x, y);
  if (shift > maxShift) {
    x *= maxShift / shift;
    y *= maxShift / shift;
  }
  drawnPoint.x = truePoint.x + x;
  drawnPoint.y = truePoint.y + y;
}
