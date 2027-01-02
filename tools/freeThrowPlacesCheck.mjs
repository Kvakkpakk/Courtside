// The free throw places: the lane men stand outside the lane line in the spaces, two defenders nearest the baseline, two mates next, one
// defender in a third space, and everyone else behind the three-point arc above the free throw line. Run with: node tools/freeThrowPlacesCheck.mjs
// One run per batch of changes: more than one run needs Ola's approval first.
console.log("One run per batch of changes: more than one run needs Ola's approval first.");
import { generateLeague } from "../js/generation/teamGenerator.js";
import { getFreeThrowPlaces } from "../js/match3/fouls/freeThrows.js";
import { FREE_THROW_FOOT_HALF_FEET } from "../data/match3/shootingFoulConfig.js";
import { KEY_WIDTH_FEET, KEY_LENGTH_FEET, THREE_POINT_RADIUS_FEET } from "../data/match/diagramConfig.js";
import { FREE_THROW_SHOOTER_SPOT } from "../data/match3/shootingFoulConfig.js";

let failures = 0;
function check(name, pass) { console.log((pass ? "ok   " : "FAIL ") + name); if (!pass) { failures++; } }
const league = generateLeague(6);
const team = function (id) { return league.players.filter(function (p) { return p.teamId === id; }).slice(0, 5); };
let built = 0, outside = 0, counts = 0, arc = 0, shooters = 0, apart = 0;
for (const [home, away] of [[1, 3], [2, 4], [3, 5], [4, 6]]) {
  const offense = team(home), defense = team(away);
  const places = getFreeThrowPlaces({ ratingContext: {}, offense: { players: offense }, defense: { players: defense } }, offense[0].id);
  built++;
  const at = function (id) { return places[id]; };
  const inLane = Object.keys(places).filter(function (id) { return Math.abs(places[id].x) - FREE_THROW_FOOT_HALF_FEET < KEY_WIDTH_FEET / 2 + 0.2 && places[id].y < KEY_LENGTH_FEET && Number(id) !== offense[0].id; });
  if (inLane.length === 0) { outside++; }
  const lane = Object.keys(places).filter(function (id) { return places[id].y < KEY_LENGTH_FEET; });
  const lowOpp = lane.filter(function (id) { return defense.some(function (p) { return p.id === Number(id); }) && places[id].y < 9; }).length;
  const mates = lane.filter(function (id) { return offense.some(function (p) { return p.id === Number(id); }); }).length;
  const third = lane.filter(function (id) { return defense.some(function (p) { return p.id === Number(id); }) && places[id].y >= 9; }).length;
  if (lowOpp === 2 && mates === 2 && third === 1) { counts++; }
  const rest = Object.keys(places).filter(function (id) { return !lane.includes(id) && Number(id) !== offense[0].id; });
  if (rest.length === 4 && rest.every(function (id) { return Math.hypot(places[id].x, places[id].y - 5.25) >= THREE_POINT_RADIUS_FEET + 0.5; })) { arc++; }
  const shooter = at(offense[0].id);
  if (shooter.x === FREE_THROW_SHOOTER_SPOT.x && shooter.y > KEY_LENGTH_FEET) { shooters++; }
  const ids = Object.keys(places);
  let closest = Infinity;
  for (let i = 0; i < ids.length; i++) { for (let j = i + 1; j < ids.length; j++) { closest = Math.min(closest, Math.hypot(places[ids[i]].x - places[ids[j]].x, places[ids[i]].y - places[ids[j]].y)); } }
  if (ids.length === 10 && closest >= 3) { apart++; }
}
check("nobody but the shooter's place is inside the lane (" + outside + " of " + built + ")", outside === built);
check("two opponents on the low spaces, two mates above them and one opponent in a third space (" + counts + " of " + built + ")", counts === built);
check("the other four stand behind the three-point arc (" + arc + " of " + built + ")", arc === built);
check("the shooter stands behind the free throw line and the ten are 3 ft apart (" + shooters + " and " + apart + " of " + built + ")", shooters === built && apart === built);
if (failures > 0) { console.log(failures + " free throw places check(s) failed."); process.exit(1); }
console.log("All free throw places checks passed.");
