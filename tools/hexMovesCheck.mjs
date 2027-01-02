// Checks of the hex moves (js/match3/hex/hexMoves.js): built floors, no game played. Run with: node tools/hexMovesCheck.mjs
// One run per batch of changes: more than one run needs Ola's approval first.
console.log("One run per batch of changes: more than one run needs Ola's approval first.");
import { planHexMoves } from "../js/match3/hex/hexMoves.js";
import { pointToHex, getHexDistance, getHexKey, hexToPoint } from "../js/match3/hex/hexGrid.js";
import { HEX_WIDTH_FEET } from "../data/match3/hexConfig.js";
import { getSecondsToRun } from "../js/match3/movers/moverSpeed.js";

let failures = 0;
function check(name, pass) { console.log((pass ? "ok   " : "FAIL ") + name); if (!pass) { failures++; } }

const player = { speed: 60, lateralQuickness: 60 };
// A floor of movers at points; the first ones are attackers (offense), the rest defenders.
function makeContext(attackers, defenders) {
  const movers = [];
  const offense = { byId: {} };
  const defense = { byId: {} };
  for (const a of attackers) { movers.push({ id: a.id, x: a.x, y: a.y }); offense.byId[a.id] = player; }
  for (const d of defenders) { movers.push({ id: d.id, x: d.x, y: d.y }); defense.byId[d.id] = player; }
  const byId = {};
  for (const m of movers) { byId[m.id] = m; }
  return { floor: { movers, byId, ball: { holder: null } }, offense, defense, ratingContext: {} };
}

check("a free run: he ends on the middle of a hex within a hex of his wish, and the time is about the race time", (function () {
  const context = makeContext([{ id: "a", x: 0, y: 10 }], []);
  const plan = planHexMoves(context, [{ id: "a", kind: "relocate", to: { x: 0, y: 30 } }], []);
  const move = plan.moves[0];
  const end = hexToPoint(pointToHex(move.to));
  const race = getSecondsToRun(player, 20, false);
  return Math.hypot(end.x - move.to.x, end.y - move.to.y) < 1e-9 && Math.hypot(move.to.x - 0, move.to.y - 30) <= HEX_WIDTH_FEET && Math.abs(move.seconds - race) < race * 0.2;
})());
check("his wish is a man's hex: he ends next to it, never on it", (function () {
  const context = makeContext([{ id: "a", x: 0, y: 10 }], [{ id: "d", x: 0, y: 30 }]);
  const plan = planHexMoves(context, [{ id: "a", kind: "relocate", to: { x: 0, y: 30 } }], []);
  const end = pointToHex(plan.moves[0].to);
  return getHexDistance(end, pointToHex({ x: 0, y: 30 })) === 1;
})());
check("two men to the same wish: they end on different hexes, next to each other, and the attacker has the wish itself", (function () {
  const context = makeContext([{ id: "a", x: -6, y: 10 }], [{ id: "d", x: 6, y: 10 }]);
  const plan = planHexMoves(context, [{ id: "d", kind: "relocate", to: { x: 0, y: 25 } }, { id: "a", kind: "relocate", to: { x: 0, y: 25 } }], []);
  const byId = {};
  for (const m of plan.moves) { byId[m.id] = pointToHex(m.to); }
  return getHexKey(byId.a) !== getHexKey(byId.d) && getHexKey(byId.a) === getHexKey(pointToHex({ x: 0, y: 25 })) && getHexDistance(byId.a, byId.d) === 1;
})());
check("a minimum time is kept: a short move with minSeconds 2 lasts 2 seconds, and a move with a delay carries it", (function () {
  const context = makeContext([{ id: "a", x: 0, y: 10 }], []);
  const plan = planHexMoves(context, [{ id: "a", kind: "relocate", to: { x: 0, y: 14 }, minSeconds: 2, delay: 0.5 }], []);
  return plan.moves[0].seconds >= 2 && plan.moves[0].delay === 0.5 && plan.seconds >= 2.5;
})());
check("a man standing in the way (not in the action) is never stood on, and the run still ends beyond him", (function () {
  const context = makeContext([{ id: "a", x: 0, y: 10 }], [{ id: "d", x: 0, y: 16 }]);
  const plan = planHexMoves(context, [{ id: "a", kind: "relocate", to: { x: 0, y: 24 } }], []);
  const blocked = pointToHex({ x: 0, y: 16 });
  return plan.ways.a.every(function (hex) { return getHexKey(hex) !== getHexKey(blocked); }) && plan.moves[0].to.y > 20;
})());
console.log(failures === 0 ? "All hex move checks passed." : failures + " hex move check(s) failed.");
process.exit(failures === 0 ? 0 : 1);
