// Checks of the court3 reader of a game (js/court3/gameRecord.js): nobody jumps between samples (substitutions walk on and off), and every event type the engine writes
// is one the reader knows. Run with: node tools/court3ReaderCheck.mjs
import { generateLeague } from "../js/generation/teamGenerator.js";
import { createMatchTeam } from "../js/match3/team/matchTeam.js";
import { runGame } from "../js/match3/flow/runGame.js";
import { createGameRecord } from "../js/court3/gameRecord.js";
import { getViewSpans, isInOneHalf, getHalfAngle } from "../js/court3/viewSpans3.js";
import { COURT3_VIEW_MIN_MS, COURT3_HALF_VIEW } from "../data/match3/court3ViewConfig.js";
import { COURT_MS_PER_UNIT } from "../data/match3/courtReaderConfig.js";
import { getProfile } from "../js/match3/core/playerProfile.js";
import { COURT_EVENT_READERS } from "../data/match3/courtEventReaders.js";

let failures = 0;
function check(name, pass) {
  console.log((pass ? "ok   " : "FAIL ") + name);
  if (!pass) { failures++; }
}
let state = 4242;
Math.random = function () { state = (state + 0x6d2b79f5) >>> 0; let t = state; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const league = generateLeague(6);
const roster = function (id) { return league.players.filter(function (p) { return p.teamId === id; }); };
const STEP_MS = 100;
const SLACK = 1;
const byId = {};
for (const p of league.players) { byId[p.id] = p; }
const topOf = function (id) { return byId[id] === undefined ? 22 : getProfile(byId[id], undefined).speed.top; };
for (let i = 0; i < 3; i++) {
  const result = runGame({ seed: 300 + i, teams: { home: createMatchTeam(roster(1 + i).slice(0, 5)), away: createMatchTeam(roster(4 + i).slice(0, 5)) }, benches: { home: roster(1 + i).slice(5, 10), away: roster(4 + i).slice(5, 10) } });
  const subs = result.log.events.filter(function (e) { return e.type === "substitution"; }).length;
  const record = createGameRecord(result.log);
  let worst = -99;
  let worstAt = 0;
  let previous = record.sample(0);
  let prevById = new Map(previous.players.concat(previous.leaving || []).map(function (p) { return [p.id, p]; }));
  let sawLeaving = false;
  let offCourt = false;
  for (let ms = STEP_MS; ms <= record.duration; ms += STEP_MS) {
    const sample = record.sample(ms);
    const here = sample.players.concat(sample.leaving || []);
    if ((sample.leaving || []).length > 0) { sawLeaving = true; }
    if (here.some(function (p) { return Math.abs(p.y) > 25.01; })) { offCourt = true; }
    for (const p of here) {
      const was = prevById.get(p.id);
      if (was !== undefined) {
        const speed = Math.hypot(p.x - was.x, p.y - was.y) / (STEP_MS / COURT_MS_PER_UNIT) - topOf(p.id);
        if (speed > worst) { worst = speed; worstAt = ms; }
      }
    }
    prevById = new Map(here.map(function (p) { return [p.id, p]; }));
  }
  check("game " + i + ": nobody moves faster than his top speed (+" + SLACK + " ft/s) between samples (" + subs + " substitutions, worst margin " + worst.toFixed(1) + " ft/s at " + worstAt + " ms)", worst <= SLACK);
  check("game " + i + ": substitutes are seen walking (and the bench men are the only ones outside the sideline)", subs === 0 || (sawLeaving && offCourt));
  const marks = record.getMarks();
  check("game " + i + ": every event has a court time, none goes back, the last is inside the record (" + marks.length + " marks)", marks.length === result.log.events.length && marks.every(function (m, k) { return k === 0 || m.ms >= marks[k - 1].ms; }) && marks[marks.length - 1].ms <= record.duration);
  const unknown = [...new Set(result.log.events.map(function (e) { return e.type; }))].filter(function (type) { return COURT_EVENT_READERS[type] === undefined; });
  check("game " + i + ": every event type has a court reader entry" + (unknown.length > 0 ? " (missing: " + unknown.join(", ") + ")" : ""), unknown.length === 0);
  const spans = getViewSpans(record);
  const joined = spans.every(function (span, k) { return k === 0 ? span.from === 0 : span.from === spans[k - 1].to && span.view !== spans[k - 1].view; });
  check("game " + i + ": the views cover the record without gaps, alternate, and no half-court stretch is shorter than the minimum (" + spans.length + " spans)", joined && spans[spans.length - 1].to === record.duration && spans.every(function (span) { return span.view === "full" || span.to - span.from >= COURT3_VIEW_MIN_MS; }) && spans.some(function (s) { return s.view === "half"; }) && spans.some(function (s) { return s.view === "full"; }));
  // Nobody leaves the picture of the half court while it is shown: at every 100 ms inside a half-court span, all ten and the ball are on one side of the middle line.
  // (A substitute walking on comes in from his bench, which is outside the half court's picture: those stretches are left out; the bench and the walk are drawn in the half view in piece 4.)
  const walks = record.keys.map(function (key, k) { return key.swaps === undefined ? null : [record.keys[k - 1].ms, key.ms]; }).filter(function (walk) { return walk !== null; });
  let outside = 0, looked = 0;
  for (const span of spans) {
    if (span.view !== "half") { continue; }
    for (let ms = span.from; ms < span.to; ms += 100) {
      if (walks.some(function (walk) { return ms >= walk[0] && ms <= walk[1]; })) { continue; }
      looked += 1;
      const shown = record.sample(ms);
      const end = getHalfAngle(shown);
      const atEnd = shown.players.every(function (player) { return end === 0 ? player.x >= 94 - COURT3_HALF_VIEW.shownFeet : player.x <= COURT3_HALF_VIEW.shownFeet; });
      if (!atEnd) { outside += 1; continue; }
      if (!isInOneHalf([record.sample(ms)], COURT3_HALF_VIEW.shownFeet)) { outside += 1; }
    }
  }
  check("game " + i + ": everyone is in the picture of the half court, at the end of the floor it shows, while it is shown (" + outside + " of " + looked + " samples out)", looked > 0 && outside === 0);
}
// Built cases for the view of a moment: each stretch is a key ending in the event named; a long inbound, a timeout and the tip-off are full court, a shot and free throws are half court,
// a substitution walk keeps the view before it, and a stretch shorter than the minimum does not change the view.
{
  const stretch = COURT3_VIEW_MIN_MS * 2;
  const makeRecord = function (list) {
    const events = list.map(function (item, k) { return { id: k, type: item.type, frameId: k, moves: item.moves }; });
    const keys = list.map(function (item, k) { return { ms: k * (item.ms || stretch), frame: { id: k, players: [], ball: null }, swaps: item.swaps }; });
    let at = 0;
    for (let k = 0; k < list.length; k++) { at += k === 0 ? 0 : list[k].ms || stretch; keys[k].ms = at; }
    return { getEvents: function () { return events; }, keys };
  };
  const far = [{ from: { x: 0, y: 0 }, to: { x: 60, y: 0 } }];
  const near = [{ from: { x: 0, y: 0 }, to: { x: 5, y: 0 } }];
  const viewAt = function (list, k) { return getViewSpans(makeRecord(list)).find(function (span) { return span.to > keysAt(list, k); }).view; };
  const keysAt = function (list, k) { return makeRecord(list).keys[k - 1].ms; };
  const list = [{ type: "periodStart" }, { type: "tip" }, { type: "inbound", moves: far }, { type: "pass" }, { type: "shot" }, { type: "freeThrows" }, { type: "timeout" }, { type: "inbound", moves: near }, { type: "pass" }];
  check("view: tip-off and a long inbound are full court", viewAt(list, 1) === "full" && viewAt(list, 2) === "full");
  check("view: a pass, a shot and free throws are half court", viewAt(list, 3) === "half" && viewAt(list, 4) === "half" && viewAt(list, 5) === "half");
  check("view: a timeout is full court", viewAt(list, 6) === "full");
  check("view: a short inbound is half court", viewAt(list, 7) === "half");
  const swapped = [{ type: "pass" }, { type: "timeout" }, { type: "pass", swaps: [{}] }, { type: "pass" }];
  check("view: a substitution walk keeps the view before it", viewAt(swapped, 2) === "full" && viewAt(swapped, 3) === "half");
  const across = makeRecord([{ type: "pass" }, { type: "pass" }]);
  across.keys[0].frame = { id: 0, players: [{ id: 1, x: 70 }, { id: 2, x: 80 }], ball: { x: 75, y: 0 } };
  across.keys[1].frame = { id: 1, players: [{ id: 1, x: 70 }, { id: 2, x: 20 }], ball: { x: 75, y: 0 } };
  const staying = makeRecord([{ type: "pass" }, { type: "pass" }]);
  staying.keys[0].frame = across.keys[0].frame;
  staying.keys[1].frame = { id: 1, players: [{ id: 1, x: 60 }, { id: 2, x: 90 }], ball: { x: 75, y: 0 } };
  check("view: a stretch with a man out of the half court's picture is full court, whatever the phase", getViewSpans(across)[0].view === "full" && getViewSpans(staying)[0].view === "half");
  const quick = [{ type: "pass" }, { type: "pass" }, { type: "advance", ms: 100 }, { type: "pass" }];
  check("view: a stretch shorter than the minimum does not change the view", getViewSpans(makeRecord(quick)).length === 1);
}
// The bench players sit (31 Dec, Ola): the men off the court sit in seats of their own; a substitution walks from the seat of the man coming on to the spot, and the man going out walks to that seat.
{
  const { COURT3_BENCH, COURT3_BENCH_X } = await import("../data/match3/court3ViewConfig.js");
  let walks = 0;
  let wrong = 0;
  let sat = 0;
  let samples = 0;
  let broken = 0;
  for (let i = 0; i < 3; i++) {
    const home = roster(1 + i);
    const away = roster(4 + i);
    const ids = { home: home.map(function (p) { return p.id; }), away: away.map(function (p) { return p.id; }) };
    const result = runGame({ seed: 300 + i, teams: { home: createMatchTeam(home.slice(0, 5)), away: createMatchTeam(away.slice(0, 5)) }, benches: { home: home.slice(5, 10), away: away.slice(5, 10) } });
    const record = createGameRecord(result.log, ids);
    const everybody = new Set(ids.home.concat(ids.away));
    for (let ms = 0; ms <= record.duration; ms += 700) {
      const sample = record.sample(ms);
      const seated = sample.seated.map(function (entry) { return entry.id; });
      const court = sample.players.map(function (p) { return p.id; }).concat((sample.leaving || []).map(function (p) { return p.id; }));
      const all = seated.concat(court);
      samples += 1;
      const spots = new Set(sample.seated.map(function (entry) { return entry.x.toFixed(2) + "," + entry.y; }));
      const onBench = sample.seated.every(function (entry) { const side = ids.home.includes(entry.id) ? "home" : "away"; return Math.abs(entry.x - COURT3_BENCH_X[side]) <= COURT3_BENCH.length / 2 && entry.y >= COURT3_BENCH.y && entry.y <= COURT3_BENCH.y + COURT3_BENCH.depth + 1; });
      // Everybody of the rosters is seated or on the court (a man coming on is walking, so he is on the court), nobody twice, and no two on one seat.
      if (new Set(all).size !== all.length || all.some(function (id) { return !everybody.has(id); }) || spots.size !== seated.length || !onBench || court.length < 10) { broken += 1; }
    }
    record.keys.forEach(function (key, index) {
      for (const swap of key.swaps || []) {
        walks += 1;
        const here = record.sample(key.ms + (index + 1 < record.keys.length ? 0 : 0));
        const mine = here.seated.find(function (entry) { return entry.id === swap.outId; });
        if (mine === undefined || Math.hypot(mine.x - swap.bench.x, mine.y - swap.bench.y) > 0.01) { wrong += 1; } else { sat += 1; }
        const coming = record.sample(record.keys[index - 1].ms).players.find(function (p) { return p.id === swap.inId; });
        if (coming === undefined || Math.hypot(coming.x - swap.bench.x, coming.y - swap.bench.y) > 0.2) { wrong += 1; }
      }
    });
  }
  check("bench seats: in " + samples + " samples every man of the rosters is seated or on the court, once, each seated man in a seat of his own on his team's bench (" + broken + " broken)", samples > 0 && broken === 0);
  check("bench seats: " + walks + " substitutions: the man coming on starts from a seat and the man going out sits in it afterwards (" + sat + " sit there, " + wrong + " wrong)", walks > 0 && wrong === 0 && sat === walks);
}
console.log(failures === 0 ? "\nAll court3 reader checks passed." : "\n" + failures + " check(s) FAILED.");
process.exit(failures === 0 ? 0 : 1);
