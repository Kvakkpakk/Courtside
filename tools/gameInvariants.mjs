// Whole-game invariants over a match3 game log (docs/planned/redo-and-refactor.md section 9: "invariants over the seeded games"). They read the joined log of runGame, so they
// see what the per-possession checks cannot: ids and frame ids after the possessions are joined, the figures across a change of possession, and the running score.
//
// checkGameLog(game, options) -> { problems: { name: [example strings] }, counts: { name: n } }
//   options.topSpeedOf(id): the man's top speed in feet per second (default 22 + slack), used for the record's speed.
// Run `node tools/gameInvariants.mjs [games]` to scan seeded games and print every problem found.
import { createGameRecord } from "../js/court3/gameRecord.js";
import { COURT_MS_PER_SECOND } from "../data/match3/courtReaderConfig.js";

const COURT_LENGTH = 94;
const HALF_WIDTH = 25;
const MIN_APART_FEET = 1.0;
const SPEED_SLACK_FEET_PER_SECOND = 0.5;
const TEN = 10;
const MAX_EXAMPLES = 3;

export function checkGameLog(game, options) {
  const opts = options || {};
  const problems = {};
  const counts = {};
  const note = function (name, text) {
    counts[name] = (counts[name] || 0) + 1;
    if (problems[name] === undefined) {
      problems[name] = [];
    }
    if (problems[name].length < MAX_EXAMPLES) {
      problems[name].push(text);
    }
  };
  const { events, frames } = game.log;

  // 1. Ids and the frames an event points at.
  events.forEach(function (event, index) {
    if (event.id !== index) { note("event ids run in order", "event " + index + " has id " + event.id); }
    if (index > 0 && event.second < events[index - 1].second) { note("events never go back in time", "event " + index + " " + event.type + " at " + event.second + " after " + events[index - 1].second); }
    if (event.frameId !== undefined && event.frameId !== null) {
      const frame = frames[event.frameId];
      if (frame === undefined) { note("frameId points at a frame", "event " + index + " " + event.type); }
      else if (frame.second !== event.second) { note("the frame of an event is of the event's second", "event " + index + " " + event.type + " " + event.second + " frame " + frame.second); }
    }
    if (event.fromFrameId !== undefined) {
      const from = frames[event.fromFrameId];
      if (from === undefined || from.second > event.second || (event.frameId !== undefined && event.frameId !== null && event.fromFrameId > event.frameId)) {
        note("fromFrameId points at an earlier frame of the game", "event " + index + " " + event.type + " from " + event.fromFrameId + " to " + event.frameId);
      }
    }
  });
  frames.forEach(function (frame, index) {
    if (frame.id !== index) { note("frame ids run in order", "frame " + index + " has id " + frame.id); }
    if (index > 0 && frame.second < frames[index - 1].second) { note("frames never go back in time", "frame " + index); }
  });

  // 2. Every frame: ten figures, each once, inside the lines (the inbounder is the one allowed outside), none inside another, the ball in the holder's hands.
  const eventOfFrame = new Map();
  for (const event of events) {
    for (const key of ["frameId", "fromFrameId"]) {
      if (typeof event[key] === "number" && !eventOfFrame.has(event[key])) { eventOfFrame.set(event[key], event.type + "#" + event.id + (key === "fromFrameId" ? "(from)" : "")); }
    }
  }
  frames.forEach(function (frame, index) {
    const ids = frame.players.map(function (p) { return p.id; });
    if (ids.length !== TEN || new Set(ids).size !== TEN) { note("ten different figures in every frame", "frame " + index + " has " + ids.length); }
    const outside = frame.players.filter(function (p) { return p.x < -0.01 || p.x > COURT_LENGTH + 0.01 || Math.abs(p.y) > HALF_WIDTH + 0.01; });
    if (outside.length > 1) { note("at most one figure outside the lines", "frame " + index + " second " + frame.second + ": " + outside.map(function (p) { return p.id; }).join(",")); }
    for (let a = 0; a < frame.players.length; a++) {
      for (let b = a + 1; b < frame.players.length; b++) {
        const gap = Math.hypot(frame.players[a].x - frame.players[b].x, frame.players[a].y - frame.players[b].y);
        if (gap < MIN_APART_FEET - 0.01) { note("no two figures closer than " + MIN_APART_FEET + " ft", "frame " + index + " second " + frame.second + ": " + frame.players[a].id + " and " + frame.players[b].id + " " + gap.toFixed(2) + " ft, " + (eventOfFrame.get(index) || "no event") + " pos " + frame.possession); }
      }
    }
    const ball = frame.ball;
    if (ball === undefined || ball === null) { note("every frame has the ball", "frame " + index); return; }
    if (ball.holderId !== undefined && ball.holderId !== null) {
      const holder = frame.players.find(function (p) { return p.id === ball.holderId; });
      if (holder === undefined) { note("the ball holder is in the frame", "frame " + index + " holder " + ball.holderId); }
      else if (Math.hypot(holder.x - ball.x, holder.y - ball.y) > 0.5) { note("the ball is with its holder", "frame " + index + " holder " + holder.id + " " + Math.hypot(holder.x - ball.x, holder.y - ball.y).toFixed(1) + " ft off"); }
    }
  });

  // 3. The figures between two frames: nobody jumps (also across a change of possession, where the ten stand where they ended), and nobody runs faster than he can in the record.
  const record = createGameRecord(game.log);
  for (let k = 1; k < record.keys.length; k++) {
    const before = record.keys[k - 1];
    const after = record.keys[k];
    const seconds = (after.ms - before.ms) / COURT_MS_PER_SECOND;
    for (const p of after.frame.players) {
      const q = before.frame.players.find(function (x) { return x.id === p.id; });
      if (q === undefined) { continue; }
      const feet = Math.hypot(p.x - q.x, p.y - q.y);
      const top = opts.topSpeedOf === undefined ? 22 : opts.topSpeedOf(p.id);
      if (seconds > 0 && feet - 0.15 > (top + SPEED_SLACK_FEET_PER_SECOND) * seconds) { note("nobody runs faster than his top speed between two frames", "frame " + after.frame.id + " figure " + p.id + " " + feet.toFixed(1) + " ft in " + seconds.toFixed(2) + " s, top " + top.toFixed(1)); }
      if (seconds === 0 && feet > 0.06) { note("a figure does not move between frames of no time", "frame " + after.frame.id + " figure " + p.id + " " + feet.toFixed(1) + " ft"); }
    }
  }

  // 4. The running score is the made shots and free throws, on every event.
  const score = { home: 0, away: 0 };
  events.forEach(function (event, index) {
    if (event.type === "shot" && event.made) { score[event.team] += event.points; }
    if (event.type === "freeThrows") { score[event.team] += event.made; }
    if (event.score === undefined || event.score.home !== score.home || event.score.away !== score.away) { note("the running score is the made shots and free throws", "event " + index + " " + event.type); }
  });
  if (game.score.home !== score.home || game.score.away !== score.away) { note("the final score is the made shots and free throws", JSON.stringify(game.score) + " against " + JSON.stringify(score)); }

  // 5. Whoever acts in an event with a frame stands in that frame (the man who has just left, a substitution, is the one exception).
  events.forEach(function (event, index) {
    if (event.frameId === undefined || event.frameId === null || event.actor === null || event.actor === undefined || event.type === "substitution" || event.type === "foulOut" || event.type === "ejected") { return; }
    if (!frames[event.frameId].players.some(function (p) { return p.id === event.actor; })) { note("the actor of an event stands in its frame", "event " + index + " " + event.type + " actor " + event.actor); }
  });
  return { problems, counts };
}

if (process.argv[1] !== undefined && process.argv[1].endsWith("gameInvariants.mjs")) {
  const { generateLeague } = await import("../js/generation/teamGenerator.js");
  const { createMatchTeam } = await import("../js/match3/team/matchTeam.js");
  const { runGame } = await import("../js/match3/flow/runGame.js");
  const { getProfile } = await import("../js/match3/core/playerProfile.js");
  let state = 12345;
  Math.random = function () { state = (state + 0x6d2b79f5) >>> 0; let t = state; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const league = generateLeague(6);
  const team = function (id) { return createMatchTeam(league.players.filter(function (p) { return p.teamId === id; }).slice(0, 5)); };
  const n = Number(process.argv[2] || 6);
  const total = {};
  for (let i = 0; i < n; i++) {
    const home = team(1 + (i % 6));
    const away = team(1 + ((i + 2) % 6));
    const byId = {};
    for (const p of home.players.concat(away.players)) { byId[p.id] = p; }
    const game = runGame({ seed: 100 + i, teams: { home, away } });
    const result = checkGameLog(game, { topSpeedOf: function (id) { return byId[id] === undefined ? 22 : getProfile(byId[id], undefined).speed.top; } });
    for (const name of Object.keys(result.counts)) {
      total[name] = (total[name] || 0) + result.counts[name];
      console.log("game " + i + ": " + name + " x" + result.counts[name] + "  e.g. " + result.problems[name].join(" | "));
    }
  }
  console.log(n + " games, " + Object.keys(total).length + " kinds of problem" + (Object.keys(total).length === 0 ? " (none)" : ": " + JSON.stringify(total)));
}
