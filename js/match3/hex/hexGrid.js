import { HEX_WIDTH_FEET, HEX_GAP_BANDS, HEX_WIDE_OPEN_BETWEEN, HEX_ORIGIN } from "../../../data/match3/hexConfig.js";

// The hex grid. Flat-topped hexagons in axial coordinates { q, r }: q runs along x, r down y. The middle of hex (0, 0) is HEX_ORIGIN, the centre of the court, in the court's own coordinates
// (x across, y from the baseline, in feet). A hex is HEX_WIDTH_FEET across its flats, so the middles of two hexes next to each other are HEX_WIDTH_FEET apart.
const SIZE = HEX_WIDTH_FEET / Math.sqrt(3);
const SQRT3 = Math.sqrt(3);
const DIRECTIONS = [{ q: 1, r: 0 }, { q: 1, r: -1 }, { q: 0, r: -1 }, { q: -1, r: 0 }, { q: -1, r: 1 }, { q: 0, r: 1 }];

export function getHexKey(hex) {
  return hex.q + "," + hex.r;
}

export function hexToPoint(hex) {
  return { x: HEX_ORIGIN.x + SIZE * 1.5 * hex.q, y: HEX_ORIGIN.y + SIZE * SQRT3 * (hex.r + hex.q / 2) };
}

// The hex whose middle is nearest the point (cube rounding: round all three coordinates, then fix the one that rounded furthest).
export function pointToHex(point) {
  const x = point.x - HEX_ORIGIN.x;
  const y = point.y - HEX_ORIGIN.y;
  const q = (2 / 3) * x / SIZE;
  const r = (-x / 3 + (SQRT3 / 3) * y) / SIZE;
  const s = -q - r;
  let rq = Math.round(q), rr = Math.round(r);
  const rs = Math.round(s);
  const dq = Math.abs(rq - q), dr = Math.abs(rr - r), ds = Math.abs(rs - s);
  if (dq > dr && dq > ds) {
    rq = -rr - rs;
  } else if (dr > ds) {
    rr = -rq - rs;
  }
  return { q: rq + 0, r: rr + 0 };
}

// The middle of the hex that holds the point: where a man who stands there really stands.
export function snapToHex(point) {
  return hexToPoint(pointToHex(point));
}

// The neighbour of a hex in one of the six directions (0 to 5, the order of getHexNeighbours).
export function getHexNeighbour(hex, direction) {
  return { q: hex.q + DIRECTIONS[direction].q, r: hex.r + DIRECTIONS[direction].r };
}

export function getHexNeighbours(hex) {
  return DIRECTIONS.map(function (d) { return { q: hex.q + d.q, r: hex.r + d.r }; });
}

// Steps between two hexes along the grid (1: next to each other).
export function getHexDistance(a, b) {
  const dq = a.q - b.q, dr = a.r - b.r;
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
}

// Hexes between two men: none when they are next to each other (and none when they are on the same hex, which one figure to a hex does not allow).
export function getHexesBetween(a, b) {
  return Math.max(0, getHexDistance(a, b) - 1);
}

// The feet between two men, edge to edge: hexes between them times the hex width (next to each other: 0 ft).
export function getGapFeet(a, b) {
  return getHexesBetween(a, b) * HEX_WIDTH_FEET;
}

// The defender-distance band of two men (contact, very tight, tight, open, wide open).
export function getGapBand(a, b) {
  return HEX_GAP_BANDS[Math.min(getHexesBetween(a, b), HEX_WIDE_OPEN_BETWEEN)];
}

// The hexes on the straight line from a to b, both ends included (a step at a time, each next to the last).
export function getHexLine(a, b) {
  const steps = getHexDistance(a, b), line = [];
  for (let i = 0; i <= steps; i++) {
    const t = steps === 0 ? 0 : i / steps;
    // A nudge so a line along an edge between two hexes always falls the same way.
    line.push(pointToHex({ x: hexToPoint(a).x + (hexToPoint(b).x - hexToPoint(a).x) * t + 1e-6, y: hexToPoint(a).y + (hexToPoint(b).y - hexToPoint(a).y) * t + 2e-6 }));
  }
  return line;
}

// The hexes exactly `distance` steps from the hex, in a ring (distance 0: the hex itself).
export function getHexRing(hex, distance) {
  if (distance === 0) { return [hex]; }
  const ring = [];
  let at = { q: hex.q + DIRECTIONS[4].q * distance, r: hex.r + DIRECTIONS[4].r * distance };
  for (const direction of DIRECTIONS) {
    for (let i = 0; i < distance; i++) {
      ring.push(at);
      at = { q: at.q + direction.q, r: at.r + direction.r };
    }
  }
  return ring;
}

// The court's hexes: those whose middle lies inside the box (x across, y along the court).
export function getCourtHexes(bounds) {
  const hexes = [];
  const reach = Math.ceil(Math.max(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY) / HEX_WIDTH_FEET) * 2;
  for (let q = -reach; q <= reach; q++) {
    for (let r = -reach; r <= reach; r++) {
      const p = hexToPoint({ q, r });
      if (p.x >= bounds.minX && p.x <= bounds.maxX && p.y >= bounds.minY && p.y <= bounds.maxY) { hexes.push({ q, r }); }
    }
  }
  return hexes;
}

// The gap in feet between two men (or a man and a place) standing anywhere: the hexes between the hexes that hold them, at HEX_WIDTH_FEET each (adjacent men: 0). This is the
// "open" distance of a shot, a pass catch and a contest.
export function getOpenFeet(a, b) {
  return getGapFeet(pointToHex(a), pointToHex(b));
}
