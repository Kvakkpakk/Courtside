// Checks of the hex grid (js/match3/hex): built cases, no game played. Run with: node tools/hexGridCheck.mjs
// One run per batch of changes: more than one run needs Ola's approval first.
console.log("One run per batch of changes: more than one run needs Ola's approval first.");
import { hexToPoint, pointToHex, getHexNeighbours, getHexDistance, getHexesBetween, getGapFeet, getGapBand, getHexLine, getHexRing, getCourtHexes, getHexKey, snapToHex } from "../js/match3/hex/hexGrid.js";
import { flipFrame } from "../js/match3/movers/geometry.js";
import { createOccupancy } from "../js/match3/hex/hexOccupancy.js";
import { HEX_WIDTH_FEET } from "../data/match3/hexConfig.js";
import { COURT_WIDTH_FEET } from "../data/match3/courtGeometryConfig.js";

let failures = 0;
function check(name, pass) { console.log((pass ? "ok   " : "FAIL ") + name); if (!pass) { failures++; } }
let state = 7;
const random = function () { state = (state + 0x6d2b79f5) >>> 0; let t = state; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const hexes = [];
for (let q = -12; q <= 12; q++) { for (let r = -12; r <= 12; r++) { hexes.push({ q, r }); } }
const apart = function (a, b) { return Math.hypot(a.x - b.x, a.y - b.y); };

check("a hex's middle maps back to the same hex (" + hexes.length + " hexes)", hexes.every(function (h) { const back = pointToHex(hexToPoint(h)); return back.q === h.q && back.r === h.r; }));
check("all six neighbours of a hex are exactly one hex width from it, and are six different hexes", hexes.every(function (h) {
  const around = getHexNeighbours(h);
  return around.length === 6 && new Set(around.map(getHexKey)).size === 6 && around.every(function (n) { return Math.abs(apart(hexToPoint(h), hexToPoint(n)) - HEX_WIDTH_FEET) < 1e-9 && getHexDistance(h, n) === 1; });
}));
check("a point belongs to the hex whose middle is nearest it (3,000 random points against the nearest of the hex and its neighbours)", (function () {
  for (let i = 0; i < 3000; i++) {
    const p = { x: (random() - 0.5) * 40, y: (random() - 0.5) * 40 };
    const h = pointToHex(p);
    const best = getHexNeighbours(h).concat([h]).reduce(function (m, n) { return apart(hexToPoint(n), p) < apart(hexToPoint(m), p) ? n : m; });
    if (best.q !== h.q || best.r !== h.r) { return false; }
  }
  return true;
})());
check("the hex distance is the number of steps: it matches a walk outwards ring by ring, is symmetric, and has the triangle inequality", (function () {
  const origin = { q: 0, r: 0 };
  for (let d = 1; d <= 6; d++) {
    const ring = getHexRing(origin, d);
    if (ring.length !== 6 * d || new Set(ring.map(getHexKey)).size !== 6 * d || !ring.every(function (h) { return getHexDistance(origin, h) === d; })) { return false; }
  }
  for (let i = 0; i < 500; i++) {
    const a = hexes[Math.floor(random() * hexes.length)], b = hexes[Math.floor(random() * hexes.length)], c = hexes[Math.floor(random() * hexes.length)];
    if (getHexDistance(a, b) !== getHexDistance(b, a) || getHexDistance(a, c) > getHexDistance(a, b) + getHexDistance(b, c)) { return false; }
  }
  return true;
})());
check("two men on hexes next to each other have 0 ft between them (Ola); one hex between is 1.5 ft, two 3 ft, three 4.5 ft, four 6 ft", (function () {
  const a = { q: 0, r: 0 };
  return [0, 1, 2, 3, 4].every(function (between) { const b = { q: between + 1, r: 0 }; return getHexesBetween(a, b) === between && Math.abs(getGapFeet(a, b) - between * 1.5) < 1e-9; });
})());
check("the gap band is the NBA defender distance: contact, very tight (0-2 ft), tight (2-4), open (4-6), wide open (6 and more)", (function () {
  const a = { q: 0, r: 0 };
  return ["contact", "veryTight", "tight", "open", "wideOpen", "wideOpen", "wideOpen"].every(function (band, between) { return getGapBand(a, { q: between + 1, r: 0 }) === band; });
})());
check("a line of hexes from one to another has distance + 1 hexes, starts and ends on them, and each hex is next to the last (400 lines)", (function () {
  for (let i = 0; i < 400; i++) {
    const a = hexes[Math.floor(random() * hexes.length)], b = hexes[Math.floor(random() * hexes.length)];
    const line = getHexLine(a, b);
    if (line.length !== getHexDistance(a, b) + 1 || getHexKey(line[0]) !== getHexKey(a) || getHexKey(line[line.length - 1]) !== getHexKey(b)) { return false; }
    for (let k = 1; k < line.length; k++) { if (getHexDistance(line[k - 1], line[k]) !== 1) { return false; } }
  }
  return true;
})());
const half = getCourtHexes({ minX: -COURT_WIDTH_FEET / 2, maxX: COURT_WIDTH_FEET / 2, minY: 0, maxY: 47 });
check("a half court holds about 1,200 hexes (" + half.length + ") and every one has its middle inside it", half.length > 1000 && half.length < 1400 && half.every(function (h) { const p = hexToPoint(h); return Math.abs(p.x) <= 25 && p.y >= 0 && p.y <= 47; }));
check("one figure to a hex: a taken hex refuses a second figure and nothing changes; a move frees the hex he left", (function () {
  const grid = createOccupancy();
  const a = { q: 0, r: 0 }, b = { q: 1, r: 0 }, c = { q: 2, r: 0 };
  const placed = grid.place(1, a) && grid.place(2, b);
  const refused = grid.place(3, a) === false && grid.idAt(a) === 1 && grid.hexOf(3) === null;
  const moved = grid.place(1, c) && grid.idAt(a) === null && grid.idAt(c) === 1 && grid.hexOf(1).q === 2 && grid.size() === 2;
  const stay = grid.place(2, b) && grid.idAt(b) === 2;
  grid.remove(2);
  return placed && refused && moved && stay && grid.isFree(b) && grid.size() === 1;
})());
check("the nearest free hex is the hex itself when free, else one at the least distance in a full neighbourhood (300 built cases)", (function () {
  for (let i = 0; i < 300; i++) {
    const grid = createOccupancy();
    const centre = { q: Math.floor(random() * 6), r: Math.floor(random() * 6) };
    const fill = Math.floor(random() * 3) + 1;
    let id = 1;
    for (let d = 0; d < fill; d++) { for (const h of getHexRing(centre, d)) { grid.place(id++, h); } }
    const found = grid.nearestFree(centre, 5);
    if (found === null || getHexDistance(centre, found) !== fill || !grid.isFree(found)) { return false; }
  }
  return createOccupancy().nearestFree({ q: 3, r: 3 }, 2).q === 3;
})());
check("a hex off the court (the open test says no) is refused, and nearestFree keeps to the court", (function () {
  const grid = createOccupancy(function (h) { return h.q >= 0 && h.q <= 3; });
  return grid.place(1, { q: -1, r: 0 }) === false && grid.place(1, { q: 0, r: 0 }) === true && grid.nearestFree({ q: 0, r: 0 }, 3).q >= 0;
})());
check("turning the floor to the other basket (flipFrame) maps every hex middle onto a hex middle, and snapToHex is the middle of the hex that holds the point", (function () {
  const all = getCourtHexes({ minX: -25, maxX: 25, minY: 0, maxY: 94 });
  const flipsOnto = all.every(function (h) { const p = hexToPoint(h); const f = flipFrame(p); const s = snapToHex(f); return Math.hypot(s.x - f.x, s.y - f.y) < 1e-9; });
  const snapped = snapToHex({ x: 3.3, y: 40.1 });
  const again = snapToHex(snapped);
  return all.length > 2000 && flipsOnto && Math.hypot(snapped.x - 3.3, snapped.y - 40.1) <= HEX_WIDTH_FEET / Math.sqrt(3) + 1e-9 && Math.hypot(again.x - snapped.x, again.y - snapped.y) < 1e-9;
})());
console.log(failures === 0 ? "All hex grid checks passed." : failures + " hex grid check(s) failed.");
process.exit(failures === 0 ? 0 : 1);
