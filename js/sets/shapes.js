// Rules (rule-inventory): SHP-01.
import { zones, zoneIds } from "../../data/match/zones.js";
import { NON_STARTING_ZONES, SHAPE_SIZE } from "../../data/match/setConfig.js";
import { SHOT_TYPE_ORDER } from "../../data/match/diagramConfig.js";

// A shape is a list of 5 different zones. A shape and its left-right mirror are the same shape.

// The zone on the other side of the court: same height, opposite sideways position (the top is its own mirror).
const mirrorOfZone = {};
for (const id of zoneIds) {
  mirrorOfZone[id] = zoneIds.find(
    (other) => zones[other].x === -zones[id].x && zones[other].y === zones[id].y,
  );
}

const startingZoneIds = zoneIds.filter((id) => !NON_STARTING_ZONES.includes(id));

// The zone on the other side of the court (the top and the zones on the middle line are their own mirror).
export function mirrorZone(id) {
  return mirrorOfZone[id];
}

// The shape as seen in a mirror.
export function mirrorShape(shape) {
  return shape.map((id) => mirrorOfZone[id]);
}

// The shape's zones in the order of zones.js, as a list of numbers that can be compared.
function getOrderNumbers(shape) {
  return shape.map((id) => zoneIds.indexOf(id)).sort((a, b) => a - b);
}

function compareOrderNumbers(a, b) {
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) {
      return a[i] - b[i];
    }
  }
  return 0;
}

// Returns the one version of a shape (it or its mirror) that every copy of the shape is stored as.
export function getCanonicalShape(shape) {
  const mirrored = mirrorShape(shape);
  const useMirror = compareOrderNumbers(getOrderNumbers(mirrored), getOrderNumbers(shape)) < 0;
  const chosen = useMirror ? mirrored : shape;
  return [...chosen].sort((a, b) => zoneIds.indexOf(a) - zoneIds.indexOf(b));
}

// A text that is the same for a shape and its mirror, usable as a key.
export function getShapeKey(shape) {
  return getCanonicalShape(shape).join("-");
}

// The number of players in each shot type, as text such as "3-1-1" (three-point, mid-range, inside).
export function getShapeFamily(shape) {
  const counts = SHOT_TYPE_ORDER.map(
    (shotType) => shape.filter((id) => zones[id].shotType === shotType).length,
  );
  return counts.join("-");
}

// All the shapes: every way to pick 5 different starting zones, with mirror images counted once.
export function getAllShapes() {
  const shapes = new Map();
  const picked = [];

  function pick(start) {
    if (picked.length === SHAPE_SIZE) {
      const key = getShapeKey(picked);
      if (!shapes.has(key)) {
        shapes.set(key, { key, zones: getCanonicalShape(picked), family: getShapeFamily(picked) });
      }
      return;
    }
    for (let i = start; i < startingZoneIds.length; i++) {
      picked.push(startingZoneIds[i]);
      pick(i + 1);
      picked.pop();
    }
  }
  pick(0);

  return [...shapes.values()];
}

// Groups shapes by family. The biggest families come first, then the families with more three-point players.
export function groupShapesByFamily(shapes) {
  const groups = {};
  for (const shape of shapes) {
    if (groups[shape.family] === undefined) {
      groups[shape.family] = [];
    }
    groups[shape.family].push(shape);
  }
  return Object.entries(groups)
    .map(([family, familyShapes]) => ({ family, shapes: familyShapes }))
    .sort((a, b) => b.shapes.length - a.shapes.length || (a.family < b.family ? 1 : -1));
}

// The shape in the direction used for drawing: when it has one inside player (a block), he is on the left.
// That way the shapes of a family line up when they are drawn side by side.
export function getDisplayShape(shape) {
  const inside = shape.filter((id) => zones[id].shotType === "inside");
  if (inside.length === 1 && zones[inside[0]].x > 0) {
    return mirrorShape(shape);
  }
  return shape;
}
