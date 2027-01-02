// Checks of the match3 play-by-play (js/log3/): every event type the engine writes has a row in the line table (a function or an explicit null), no line holds a missing name or a
// broken value, the lines are the same on a second run, and a game gets lines for its shots, fouls and substitutions. Run with: node tools/logTableCheck.mjs
// One run per batch of changes: more than one run needs Ola's approval first.
console.log("One run per batch of changes: more than one run needs Ola's approval first.");
import { generateLeague } from "../js/generation/teamGenerator.js";
import { createMatchTeam } from "../js/match3/team/matchTeam.js";
import { runGame } from "../js/match3/flow/runGame.js";
import { describeLog } from "../js/log3/describeLog.js";
import { CAUSES } from "../data/match3/causes.js";
import { CAUSE_WORDS } from "../js/log3/causeWords.js";
import { getLateLines } from "../js/log3/lateLine.js";
import { getAndOneBanner } from "../js/pages/gamePanels3.js";
import { LINE_TABLE } from "../js/log3/lineTable.js";

let failures = 0;
function check(name, pass) {
  console.log((pass ? "ok   " : "FAIL ") + name);
  if (!pass) { failures++; }
}
let state = 99;
Math.random = function () { state = (state + 0x6d2b79f5) >>> 0; let t = state; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const league = generateLeague(6);
const players = function (id) { return league.players.filter(function (p) { return p.teamId === id; }); };
const make = function (id) { return createMatchTeam(players(id).slice(0, 5)); };

const missing = new Set();
let bad = [];
let shots = 0;
let shotLines = 0;
let subs = 0;
let subLines = 0;
for (let i = 0; i < 4; i++) {
  const home = 1 + i;
  const away = 3 + i;
  const result = runGame({ seed: 200 + i, teams: { home: make(home), away: make(away) }, benches: { home: players(home).slice(5, 10), away: players(away).slice(5, 10) } });
  const sides = { home: { name: "Home", players: players(home) }, away: { name: "Away", players: players(away) } };
  for (const event of result.log.events) {
    if (!(event.type in LINE_TABLE)) { missing.add(event.type); }
    shots += event.type === "shot" ? 1 : 0;
    subs += event.type === "substitution" ? 1 : 0;
  }
  const lines = describeLog(result, sides, { showQuality: true });
  const again = describeLog(result, sides, { showQuality: true });
  check("game " + i + ": same lines on a second run", JSON.stringify(lines) === JSON.stringify(again));
  for (const line of lines) {
    if (/Someone|undefined|NaN|null|\{|\}/.test(line.text)) { bad.push(line.text); }
    shotLines += /(scores|misses) (a three-pointer|a mid-range jumper|at the rim|from the post)/.test(line.text) || / is blocked by /.test(line.text) || / dunks on /.test(line.text) ? 1 : 0;
    subLines += / comes in for /.test(line.text) ? 1 : 0;
  }
}
check("every event type has a row in the line table (missing: " + [...missing].join(", ") + ")", missing.size === 0);
check("no line with a missing name or a broken value" + (bad.length > 0 ? " (e.g. " + bad[0] + ")" : ""), bad.length === 0);
const nameOf = function (id) { return "P" + id; };
const shotEvent = { type: "shot", actor: 7, defenderId: 3, made: true, fouled: true };
check("and one: a made shot that is fouled gets the caption with both names", getAndOneBanner(shotEvent, nameOf) === "And one! P7 scores and is fouled by P3.");
check("and one: no caption for a miss that is fouled, a make that is not fouled, or another event", getAndOneBanner({ ...shotEvent, made: false }, nameOf) === "" && getAndOneBanner({ ...shotEvent, fouled: false }, nameOf) === "" && getAndOneBanner({ type: "foul" }, nameOf) === "");
// The late-defender line: built frames (away attack the rim at x = 5.25; man 1 at 8, 8; his defender 2 at 21, 3, or close).
const lateLog = function (defenderX, rimMan) {
  const man = rimMan === undefined ? { id: 1, x: 8, y: 8 } : rimMan;
  const frame = { id: 5, players: [man, { id: 2, x: defenderX, y: 3 }] };
  const second = { id: 6, players: [man, { id: 2, x: 30, y: 3 }] };
  return { frames: [frame, second], events: [{ type: "possessionStart", team: "away", matchup: { 1: 2 } }, { type: "advance", how: "bringUp", frameId: 5 }, { type: "advance", how: "bringUp", frameId: 6 }] };
};
check("late line: a man at the rim with his defender 13 ft away gets the line once, at the first advance", JSON.stringify(getLateLines(lateLog(21), { name: nameOf })) === JSON.stringify([{ index: 1, text: "P2 is still getting back to P1." }]));
check("late line: none when the defender is close, or the man is far from the rim", getLateLines(lateLog(12), { name: nameOf }).length === 0 && getLateLines(lateLog(21, { id: 1, x: 30, y: 8 }), { name: nameOf }).length === 0);
check("causes: every cause in the registry has a wording row and every wording row a cause (" + Object.keys(CAUSES).join(", ") + ")", Object.keys(CAUSES).sort().join() === Object.keys(CAUSE_WORDS).sort().join());
{
  const withCause = function (cause) { const log = lateLog(21); log.events[1].because = [{ cause, manId: 1, defenderId: 2, zone: "blockLeft" }]; return getLateLines(log, { name: nameOf })[0].text; };
  check("late line: the wording follows the engine's cause (pace credits the man, surprise blames the defender, start and no cause are neutral)",
    /^P1 outruns P2 to the /.test(withCause("pace")) && /^P2 is caught napping after the steal, and P1 gets to the /.test(withCause("surprise")) && withCause("start") === "P2 is still getting back to P1." && getLateLines(lateLog(21), { name: nameOf })[0].text === "P2 is still getting back to P1.");
}
check("every shot has a line", shotLines === shots);
check("every substitution has a line", subLines === subs);
console.log(failures === 0 ? "All log table checks passed." : failures + " log table check(s) failed.");
process.exit(failures === 0 ? 0 : 1);
