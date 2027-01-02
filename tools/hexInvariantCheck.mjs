// The hex layer's own guarantees on real games. Plays whole games and checks every plan the game makes (the hex layer is the only mover planner):
//   1. nobody shares a hex at any tick, and nobody swaps (the men of the plan, and the men standing on the court);
//   2. nobody is quicker than his schedule (his k-th hex not before the tick his race numbers give, plus his reaction);
//   3. everybody on the court stands on a hex middle when a plan is made, and every end is the middle of a hex;
//   4. nearly everybody who wanted a spot ends within two hexes of it: a man who has no way round a crowd (the men under the rim) stays short, and that may happen to at most FAR_SHARE of the moves
//      (the layer has no way round a line of men, decided);
//   5. a defender who follows his man ends between him and the rim (no further from the rim than his man, a hex allowed), unless he is still running when the step ends (he is late) or his man ends within two hexes of the rim (he stands in front of him).
// Run with: node tools/hexInvariantCheck.mjs [games] (default 1, about 4 seconds; 4 games and more in a long run).
// One run per batch of changes: more than one run needs Ola's approval first.
console.log("One run per batch of changes: more than one run needs Ola's approval first.");
import { generateLeague } from "../js/generation/teamGenerator.js";
import { createMatchTeam } from "../js/match3/team/matchTeam.js";
import { runGame } from "../js/match3/flow/runGame.js";
import { HEX_HOOK, HEX_WIDTH_FEET } from "../data/match3/hexConfig.js";
import { keepInBounds, distanceToRim } from "../js/match3/movers/geometry.js";
import { COURT_KEEP_IN_FEET } from "../data/match3/courtGeometryConfig.js";
import { pointToHex, getHexKey, snapToHex } from "../js/match3/hex/hexGrid.js";
import { getStepTicks, HEX_TICK_SECONDS } from "../js/match3/hex/hexSpeed.js";
import { getRunStart } from "../js/match3/movers/moverModel.js";

const GAMES = Number(process.argv[2] || 1);
const FAR_SHARE = 0.0005;
// The league is made from a seeded generator, so one run always gives the same games and the same answer.
let randomState = 20270101;
Math.random = function () { randomState = (randomState + 0x6d2b79f5) >>> 0; let t = randomState; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const league = generateLeague(6);
const roster = function (id) { return league.players.filter(function (p) { return p.teamId === id; }); };
const found = { plans: 0, shared: 0, swaps: 0, tooFast: 0, offGrid: 0, offEnd: 0, far: 0, moves: 0, followers: 0, behind: 0 };

function isOnCourt(point) { const kept = keepInBounds(point, COURT_KEEP_IN_FEET); return Math.hypot(kept.x - point.x, kept.y - point.y) < 1e-9; }

// Rules 1: at each tick the hexes of the men of the plan and of the men who stand are all different; nobody swaps with another.
function checkWays(context, plan) {
  const ids = plan.moves.map(function (move) { return move.id; });
  const standing = context.floor.movers.filter(function (m) { return !ids.includes(m.id) && isOnCourt(m); }).map(function (m) { return getHexKey(pointToHex(m)); });
  const longest = Math.max(...ids.map(function (id) { return plan.ways[id].length; }));
  const at = function (id, t) { const way = plan.ways[id]; return way[Math.min(t, way.length - 1)]; };
  for (let t = 0; t < longest; t++) {
    const seen = new Set(standing);
    for (const id of ids) {
      const key = getHexKey(at(id, t));
      if (seen.has(key)) { found.shared++; }
      seen.add(key);
      if (t > 0) {
        for (const other of ids) {
          if (other !== id && getHexKey(at(id, t)) === getHexKey(at(other, t - 1)) && getHexKey(at(other, t)) === getHexKey(at(id, t - 1)) && getHexKey(at(id, t)) !== getHexKey(at(id, t - 1))) { found.swaps++; }
        }
      }
    }
  }
}

// Rules 2: the k-th hex of a way is reached at a tick not before the k-th of the schedule, plus his reaction.
function checkSpeed(context, plan) {
  for (const move of plan.moves) {
    const way = plan.ways[move.id];
    const player = context.offense.byId[move.id] || context.defense.byId[move.id];
    const mover = context.floor.byId[move.id];
    const schedule = getStepTicks(player, context.ratingContext, way.length, false, getRunStart(mover, move.intention.to), context.floor.ball.holder === move.id);
    const delay = Math.ceil((move.intention.delay || 0) / HEX_TICK_SECONDS - 1e-9);
    let steps = 0;
    for (let t = 1; t < way.length; t++) {
      if (getHexKey(way[t]) !== getHexKey(way[t - 1])) {
        steps++;
        if (t < schedule[steps - 1] + delay) { found.tooFast++; }
      }
    }
  }
}

HEX_HOOK.watch = function (context, wanted, plan) {
  found.plans++;
  checkWays(context, plan);
  checkSpeed(context, plan);
  for (const m of context.floor.movers) {
    if (isOnCourt(m)) { const s = snapToHex(m); if (Math.hypot(s.x - m.x, s.y - m.y) > 1e-6) { found.offGrid++; } }
  }
  for (const move of plan.moves) {
    found.moves++;
    const s = snapToHex(move.to);
    if (Math.hypot(s.x - move.to.x, s.y - move.to.y) > 1e-6 && plan.ways[move.id].length > 1) { found.offEnd++; }
    // A defender who follows his man wishes for the stance against the place the man is going to (his `to` is only where he first aims).
    // The man he follows may not get to his place in this plan (a runner of the break whose plan ends first): then the wish is the stance against where the man ends.
    const follow = move.intention.follow;
    const followed = follow === undefined ? undefined : plan.moves.find(function (other) { return other.id === follow.manId; });
    const wish = keepInBounds(follow === undefined ? move.intention.to : follow.aim(followed === undefined ? follow.manTo : followed.to), COURT_KEEP_IN_FEET);
    // A follower who is still running when the action ends is late (his man got there first); only one who stopped short counts.
    const stillRunning = follow !== undefined && move.delay + move.seconds >= plan.seconds - 1.5 * HEX_TICK_SECONDS;
    if (follow !== undefined && !stillRunning) {
      found.followers++;
      const man = plan.moves.find(function (other) { return other.id === follow.manId; });
      const manEnd = man === undefined ? context.floor.byId[follow.manId] : man.to;
      // A man who ends within two hexes of the rim (a cut to the basket) has no "between him and the rim": his defender stands in front of him, so those are not counted.
      if (distanceToRim(manEnd) > 2 * HEX_WIDTH_FEET && distanceToRim(move.to) > distanceToRim(manEnd) + HEX_WIDTH_FEET) { found.behind++; }
    }
    if (Math.hypot(move.to.x - wish.x, move.to.y - wish.y) > 2 * HEX_WIDTH_FEET && !stillRunning) { found.far++;  }
  }
};
// Rules 5: the ball comes down where the man who takes the rebound stands (the boardRun's landing and his place in the rebound's frame, both in the
// fixed picture's feet), and the offence's share of the boards is neither none nor most. A board foul ends the possession with no landing.
const rebounds = { boards: 0, offLanding: 0, offensive: 0 };
function readRebounds(events, frames) {
  for (let i = 0; i < events.length; i++) {
    if (events[i].type !== "boardRun" || events[i].landing === undefined) { continue; }
    const taken = events.slice(i + 1, i + 4).find(function (e) { return e.type === "rebound"; });
    if (taken === undefined) { continue; }
    rebounds.boards++;
    const man = frames[taken.frameId].players.find(function (q) { return q.id === taken.actor; });
    if (man === undefined || Math.hypot(man.x - events[i].landing.x, man.y - events[i].landing.y) > 0.11) { rebounds.offLanding++; }
    if (taken.offensive) { rebounds.offensive++; }
  }
}
const start = Date.now();
for (let g = 0; g < GAMES; g++) {
  const result = runGame({ seed: 600 + g, teams: { home: createMatchTeam(roster(1).slice(0, 5)), away: createMatchTeam(roster(4).slice(0, 5)) }, benches: { home: roster(1).slice(5, 10), away: roster(4).slice(5, 10) } });
  readRebounds(result.log.events, result.log.frames);
}
HEX_HOOK.watch = null;

let failures = 0;
function check(name, count) { console.log((count === 0 ? "ok   " : "FAIL ") + name + " (" + count + " of " + found.plans + " plans / " + found.moves + " moves)"); if (count !== 0) { failures++; } }
check("nobody shares a hex at any tick", found.shared);
check("nobody swaps", found.swaps);
check("nobody is quicker than his schedule", found.tooFast);
check("every end is the middle of a hex", found.offEnd);
check("everybody on the court stands on a hex middle when a plan is made", found.offGrid);
check("a defender who follows his man ends between him and the rim (" + found.followers + " followers who had arrived)", found.behind);
check("nearly everybody who wanted a spot ends within two hexes of it (at most " + FAR_SHARE * 100 + "% of the moves do not)", found.far > found.moves * FAR_SHARE ? found.far : 0);
check("the ball comes down where the man who takes it stands", rebounds.offLanding);
const share = rebounds.offensive / Math.max(1, rebounds.boards);
check("the offence takes between 5% and 40% of the boards (" + (share * 100).toFixed(1) + "% of " + rebounds.boards + ")", rebounds.boards >= 50 && share > 0.05 && share < 0.4 ? 0 : 1);
console.log((Date.now() - start) / 1000 + " s for " + GAMES + " games");
console.log(failures === 0 ? "All hex invariants hold." : failures + " hex invariant(s) broken.");
process.exit(failures === 0 ? 0 : 1);
