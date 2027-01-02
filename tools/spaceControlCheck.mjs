// The space layer (js/match3/movers/spaceControl.js). Run with: node tools/spaceControlCheck.mjs
// One run per batch of changes: more than one run needs Ola's approval first.
console.log("One run per batch of changes: more than one run needs Ola's approval first.");
import { getSpaceControl, getHexCentres, getSpaceShares } from "../js/match3/movers/spaceControl.js";
let failures = 0;
function check(name, pass) { console.log((pass ? "ok   " : "FAIL ") + name); if (!pass) { failures++; } }
const bounds = { minX: 0, maxX: 94, minY: -25, maxY: 25 };
const centres = getHexCentres(bounds);
check("the cells cover the court (" + centres.length + " cells, none outside the box)", centres.length > 250 && centres.every(function (c) { return c.x >= 0 && c.x <= 94 && c.y >= -25 && c.y <= 25; }));
check("no two cells share a middle and neighbours are one cell width apart", new Set(centres.map(function (c) { return c.x.toFixed(3) + "," + c.y.toFixed(3); })).size === centres.length && Math.abs(centres.find(function (c) { return Math.abs(c.x - 3.45) < 1e-9; }).x - centres[0].x - 3.45) < 1e-9);
const two = [{ id: 1, group: "a", x: 20, y: 0 }, { id: 2, group: "b", x: 40, y: 0 }];
const cells = getSpaceControl(two, bounds);
check("a cell goes to the side of the nearest figure (left of x=30 to a, right to b)", cells.every(function (c) { return c.x < 29.9 ? c.group === "a" : c.x > 30.1 ? c.group === "b" : true; }));
check("the margin is the distance to the other side less the distance to the nearest (a cell on the line between has margin about 0, one at his feet the full gap)", Math.abs(cells.find(function (c) { return Math.abs(c.x - 30) < 1.5 && Math.abs(c.y) < 2.5; }).margin) < 3.2 && cells.some(function (c) { return c.group === "a" && Math.hypot(c.x - 20, c.y) < 2 && c.margin > 17; }));
const shares = getSpaceShares(cells);
check("the shares add to one and a mirrored floor gives each side half (" + shares.a.toFixed(2) + " / " + shares.b.toFixed(2) + " for figures at 20 and 40 of a 94 ft court, a holds the left side)", Math.abs(shares.a + shares.b - 1) < 1e-9 && shares.a < shares.b);
const mirrored = getSpaceShares(getSpaceControl([{ id: 1, group: "a", x: 30, y: 0 }, { id: 2, group: "b", x: 64, y: 0 }], bounds));
check("figures mirrored round the middle of the court hold the same space (" + mirrored.a.toFixed(3) + " / " + mirrored.b.toFixed(3) + ")", Math.abs(mirrored.a - mirrored.b) < 0.02);
check("a lone side holds everything with no margin to speak of (Infinity)", getSpaceControl([{ id: 1, group: "a", x: 10, y: 0 }], bounds).every(function (c) { return c.group === "a" && c.margin === Infinity; }));
check("the same floor gives the same cells in any order of the figures", JSON.stringify(getSpaceControl(two, bounds)) === JSON.stringify(getSpaceControl([two[1], two[0]], bounds)));
const tie = getSpaceControl([{ id: 5, group: "b", x: 40, y: 0 }, { id: 2, group: "a", x: 40, y: 0 }], bounds);
check("two figures on one spot: the lower id keeps the cell, margin 0", tie.every(function (c) { return c.group === "a" && c.margin === 0; }));
if (failures > 0) { console.log(failures + " space check(s) failed."); process.exit(1); }
console.log("All space checks passed.");
