import { getHexKey, getHexNeighbour, getHexDistance, hexToPoint } from "./hexGrid.js";
import { HEX_PATH_HORIZON_TICKS, HEX_FIRST_STOP_PATIENCE_TICKS } from "../../../data/match3/hexConfig.js";

// Paths on the hex grid. The figures of one action move
// together, a tick at a time (a tick is the time the fastest possible man takes to cross one hex). There is no search: each tick, in the order of the list (the first has the right of way),
// a man looks at the three hexes toward his goal (the one straight toward it, and the two beside that one, when they get him no farther from it) and steps to the first that is open and free,
// or stays where he is when none is. Nobody steps onto a hex another stands on, so two never share a hex and never swap.
// How fast he steps is his schedule: `stepTicks` say when he may have taken each hex of a run from standing (hexSpeed.js), and the gaps between them are kept after a wait, so he gets no
// burst to catch up. A man who could step and cannot (nothing free) is standing: his run starts again from a standing start. `delay` is his reaction, `facing` the way he faces at the start
// (degrees, or none), and `turnTicks` the ticks of a turn of 180 degrees: a step waits for the turn from his facing to the bearing of his goal, in proportion to the angle.
//   planHexPaths(requests, blockers, isOpen) -> { [id]: [hex at tick 0, hex at tick 1,...] }, each way ending at his last step
//   A request with `follow: { manId, every, retarget(hex) }` aims again every `every` ticks: his goal becomes retarget(the hex the man `manId` stands on then), so a defender trails his man.
//   A request with `first` (a hex) goes there first (a waypoint: which side of a body he runs round), then on to his goal (for a follower: his aim then); he gives it up when the way takes more than three times its length and HEX_FIRST_STOP_PATIENCE_TICKS more.
//   requests: [{ id, from, to, first, stepTicks, ticks, delay, facing, turnTicks, follow }] (stepTicks: a hex every tick when missing; ticks: how long the action lasts, default HEX_PATH_HORIZON_TICKS; delay and
//   turnTicks default 0); blockers: [{ hex }] figures standing still all the time (not in this action); isOpen(hex, id): the hex is open to the man `id` (on the court).

// The bearing from a hex to his goal in degrees, in the court's own frame (the way a man faces who runs straight at it). A run that is not along a hex axis zig-zags between two directions, so the
// turn is charged on the bearing and not on each step: a man who runs at a steady goal turns nothing.
function getBearing(hex, goal) {
  const from = hexToPoint(hex);
  const to = hexToPoint(goal);
  return (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
}

// The ticks a turn from his facing to a new bearing costs: the ticks of a turn of 180 degrees for the angle (no facing yet: free, the start turn is in the schedule).
function getTurnCost(facing, bearing, turnTicks) {
  if (facing === null) { return 0; }
  const apart = Math.abs(((bearing - facing) % 360 + 540) % 360 - 180);
  return Math.round(turnTicks * apart / 180);
}

// The directions he may step in, best first: straight toward the goal (the neighbour nearest it, by hexes and then by feet), then the two beside that one that get him no farther.
// Next to the goal he has only the goal itself (or he would walk round it). (No arrays or sorting here: it runs for every man at every tick.)
function getDirections(hex, goal, goalPoint) {
  const here = getHexDistance(hex, goal);
  let straight = 0;
  let bestSteps = Infinity;
  let bestFeet = Infinity;
  const feet = [0, 0, 0, 0, 0, 0];
  const steps = [0, 0, 0, 0, 0, 0];
  for (let d = 0; d < 6; d++) {
    const to = getHexNeighbour(hex, d);
    const p = hexToPoint(to);
    steps[d] = getHexDistance(to, goal);
    feet[d] = (p.x - goalPoint.x) * (p.x - goalPoint.x) + (p.y - goalPoint.y) * (p.y - goalPoint.y);
    if (steps[d] < bestSteps || (steps[d] === bestSteps && feet[d] < bestFeet)) { straight = d; bestSteps = steps[d]; bestFeet = feet[d]; }
  }
  if (here <= 1) { return [straight]; }
  const left = (straight + 1) % 6;
  const right = (straight + 5) % 6;
  const first = feet[left] <= feet[right] ? left : right;
  const second = first === left ? right : left;
  const out = [straight];
  if (steps[first] <= here) { out.push(first); }
  if (steps[second] <= here) { out.push(second); }
  return out;
}

// The ticks between his step number `rank` and the one before (a run from standing: the first step takes the first entry).
function getGap(man) {
  if (man.rank >= man.schedule.length) { return Infinity; }
  return man.rank === 0 ? man.schedule[0] : man.schedule[man.rank] - man.schedule[man.rank - 1];
}

// One man's turn at a tick: the hex he steps to, or null (he stays). `taken`: the hexes figures stand on now (his own hex too), changed as men step.
function stepMan(man, taken, isOpen) {
  if (getHexDistance(man.hex, man.to) === 0) { return null; }
  // Mid-run (or in his reaction) and the gap of his last step is not over: he cannot step whatever is free, so there is nothing to look at.
  if ((man.rank > 0 || man.since < 0) && man.since + 1 < getGap(man)) { man.since++; return null; }
  const direction = getDirections(man.hex, man.to, man.goalPoint).find(function (d) { const to = getHexNeighbour(man.hex, d); return isOpen(to, man.id) && !taken.has(getHexKey(to)); });
  if (direction === undefined) {
    // He could step and nothing is free. A man mid-run who has waited out the gap of his last step stands (a run starts again from standing); a standing man's clock for his first step runs only
    // while a way is free (his reaction, a negative clock, runs as it is); before that he is only waiting out the gap of his last step.
    if (man.rank > 0 && man.since + 1 >= getGap(man) + man.turnTicks) { man.rank = 0; man.since = 0; } else if (man.rank === 0 && man.since >= 0) { man.since = 0; } else { man.since++; }
    return null;
  }
  // Within two hexes of his goal he is arriving: the bearing swings there only for the size of the hexes, so he turns nothing.
  const arriving = getHexDistance(man.hex, man.to) <= 2;
  const bearing = arriving ? man.facing : getBearing(man.hex, man.to);
  if (man.since + 1 < getGap(man) + getTurnCost(man.facing, bearing, man.turnTicks)) { man.since++; return null; }
  man.rank++;
  man.since = 0;
  man.facing = bearing;
  return getHexNeighbour(man.hex, direction);
}

function makeMan(request) {
  const ticks = request.ticks === undefined ? HEX_PATH_HORIZON_TICKS : request.ticks;
  const schedule = request.stepTicks === undefined ? Array.from({ length: ticks }, function (_, k) { return k + 1; }) : request.stepTicks;
  const delay = request.delay === undefined ? 0 : request.delay;
  const pending = request.first !== undefined;
  return { id: request.id, hex: request.from, first: request.first, pending, firstDeadline: pending ? delay + 3 * getHexDistance(request.from, request.first) + HEX_FIRST_STOP_PATIENCE_TICKS : 0, final: request.to, to: pending ? request.first : request.to, goalPoint: hexToPoint(pending ? request.first : request.to), ticks, schedule, rank: 0, since: -delay, facing: request.facing === undefined ? null : request.facing, turnTicks: request.turnTicks === undefined ? 0 : request.turnTicks, follow: request.follow, way: [request.from] };
}

// Whether the man stood still in the last tick (his way did not change).
function isStanding(man) {
  const way = man.way;
  return way.length >= 2 && getHexKey(way[way.length - 1]) === getHexKey(way[way.length - 2]);
}

export function planHexPaths(requests, blockers, isOpen) {
  const open = isOpen === undefined ? function () { return true; } : isOpen;
  const men = requests.map(makeMan);
  const byId = {};
  for (const man of men) { byId[man.id] = man; }
  const taken = new Set(blockers.map(function (b) { return getHexKey(b.hex); }).concat(men.map(function (man) { return getHexKey(man.hex); })));
  const horizon = Math.max(0, ...men.map(function (man) { return man.ticks; }));
  let idle = 0;
  for (let tick = 0; tick < horizon; tick++) {
    let moved = false;
    for (const man of men) {
      // At his first stop (or too long on the way: the way is shut) he goes on to his goal: a follower aims at his man as he stands then.
      if (man.pending && (getHexDistance(man.hex, man.first) === 0 || tick >= man.firstDeadline)) {
        man.pending = false;
        man.to = man.follow === undefined ? man.final : man.follow.retarget(byId[man.follow.manId].hex);
        man.goalPoint = hexToPoint(man.to);
      }
      // He aims again at the stage ticks, and every tick while his man stands still (arrived, or held up): he settles on his man where he stands.
      if (!man.pending && man.follow !== undefined && tick > 0 && (tick % man.follow.every === 0 || isStanding(byId[man.follow.manId]))) {
        man.to = man.follow.retarget(byId[man.follow.manId].hex);
        man.goalPoint = hexToPoint(man.to);
      }
      const to = tick < man.ticks ? stepMan(man, taken, open) : null;
      if (to !== null) { taken.delete(getHexKey(man.hex)); taken.add(getHexKey(to)); man.hex = to; moved = true; }
      man.way.push(man.hex);
    }
    // Two ticks in which nobody moved and everybody stands on his goal: nobody will move again (a follower has aimed again at a man who stands).
    idle = !moved && men.every(function (man) { return getHexDistance(man.hex, man.to) === 0; }) ? idle + 1 : 0;
    if (idle >= 2) { break; }
  }
  const ways = {};
  for (const man of men) {
    let end = man.way.length - 1;
    while (end > 0 && getHexKey(man.way[end]) === getHexKey(man.way[end - 1])) { end--; }
    ways[man.id] = man.way.slice(0, end + 1);
  }
  return ways;
}
