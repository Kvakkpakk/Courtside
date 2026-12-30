// Checks the court model in Node on seeded games: node tools/courtModelCheck.mjs [games]
// Builds the timeline of each game, samples it every 40 ms and reports: figures faster than a runner, jumps in place (a figure moving more than a step in one sample), the ball far from
// the man who holds it, scenes that overlap or leave gaps, events without a scene, and errors while building.
import { generateLeague } from "../js/generation/teamGenerator.js";
import { simulateGame } from "../js/match/game.js";
import { buildTimeline } from "../js/court/courtBuild.js";
import { sampleCourt } from "../js/court/courtSample.js";
import { COURT_RUN_FEET_PER_SECOND } from "../data/match/courtViewConfig.js";
import { COURT_MIRROR_Y } from "../js/court/courtLayout.js";
import { COURT_CHECK } from "../data/match/courtChecksConfig.js";

const GAMES = Number(process.argv[2] || 10);
function seedRandom(seed) {
  let state = (seed * 2654435761) >>> 0;
  Math.random = function () {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
seedRandom(7);
const league = generateLeague(8);
const teamIds = [...new Set(league.players.map((player) => player.teamId))].filter((id) => id !== undefined && id !== null);
const coachOf = (id) => league.coaches.find((coach) => coach.teamId === id) || league.coaches[id - 1];
const roster = (id) => league.players.filter((player) => player.teamId === id);
const STEP = 40;
const counts = {};
const first = {};
const add = (type, detail) => {
  counts[type] = (counts[type] || 0) + 1;
  if (first[type] === undefined) first[type] = [];
  if (first[type].length < 4) first[type].push(detail);
};
let scenes = 0;
let samples = 0;
for (let game = 0; game < GAMES; game++) {
  const home = teamIds[game % teamIds.length];
  const away = teamIds[(game + 1 + Math.floor(game / teamIds.length)) % teamIds.length];
  if (home === away) continue;
  const seed = 1000 + game;
  seedRandom(seed);
  const result = simulateGame({ home: { name: "H", roster: roster(home), coach: coachOf(home) }, away: { name: "A", roster: roster(away), coach: coachOf(away) } }, { seed });
  const homeIds = new Set(roster(home).map((player) => String(player.id)));
  const rosters = { home: roster(home).map((player) => player.id), away: roster(away).map((player) => player.id) };
  const context = {
    sideOf: (id) => (homeIds.has(String(id)) ? "home" : "away"),
    rosters,
    coaches: { home: { id: "h" }, away: { id: "a" } },
    referees: [{ id: 1 }, { id: 2 }, { id: 3 }],
    kits: { home: {}, away: {} },
    ids: { home: rosters.home.slice(0, 5), away: rosters.away.slice(0, 5) },
  };
  let tl;
  try {
    tl = buildTimeline(result.events, context);
  } catch (error) {
    add("build error", "g" + game + " seed " + seed + ": " + error.stack.split("\n").slice(0, 3).join(" | "));
    continue;
  }
  scenes += tl.scenes.length;
  for (let i = 1; i < tl.scenes.length; i++) {
    if (Math.abs(tl.scenes[i].t0 - tl.scenes[i - 1].t1) > 0.5) add("scene gap", "g" + game + " scene " + i);
  }
  let previous;
  const overlap = new Map();
  for (let time = 0; time <= tl.endT; time += STEP) {
    const sample = sampleCourt(tl, time);
    samples++;
    if (previous !== undefined) {
      for (const [id, at] of sample.figures) {
        let before = previous.figures.get(id);
        if (before === undefined) continue;
        let bx = before.base.x, by = before.base.y;
        if (sample.scene !== previous.scene && sample.scene.turnStarts) { bx = id.startsWith("referee-") ? bx : -bx; by = COURT_MIRROR_Y - by; }
        const feet = Math.hypot(at.base.x - bx, at.base.y - by);
        const speed = feet / (STEP / 1000);
        const bench = id.startsWith("referee-") || id.startsWith("coach-");
        if (speed > COURT_CHECK.personFeetPerSecond) add("speed", "g" + game + " t" + Math.round(time) + " id " + id + " " + speed.toFixed(0) + " ft/s scene " + sample.scene.number + " " + sample.scene.type);
        void bench;
      }
    }
    if (previous !== undefined && sample.ball !== undefined && previous.ball !== undefined) {
      let pbx = previous.ball.x, pby = previous.ball.y; if (sample.scene !== previous.scene && sample.scene.turnStarts) { pbx = -pbx; pby = COURT_MIRROR_Y - pby; }
      const ballSpeed = Math.hypot(sample.ball.x - pbx, sample.ball.y - pby) / (STEP / 1000);
      if (ballSpeed > COURT_CHECK.ballFeetPerSecond) process.env.DBGB && console.log(JSON.stringify({prev: previous.ball, now: sample.ball, ps: previous.scene.type, pe: previous.scene.event && previous.scene.event.type, ns: sample.scene.type, ne: sample.scene.event&&sample.scene.event.type, turn: sample.scene.turnStarts, pb: previous.scene.ballId, nb: sample.scene.ballId, same: previous.scene===sample.scene}));
      if (ballSpeed > COURT_CHECK.ballFeetPerSecond) add("ball speed", "g" + game + " t" + Math.round(time) + " " + ballSpeed.toFixed(0) + " ft/s scene " + sample.scene.number + " " + sample.scene.type);
    }
    {
      const people = [...sample.figures].filter(([id]) => !id.startsWith("referee-") && !id.startsWith("coach-") && sample.scene.roles.get(id) !== undefined && !sample.scene.roles.get(id).bench);
      for (let a = 0; a < people.length; a++) for (let b = a + 1; b < people.length; b++) {
        const gap = Math.hypot(people[a][1].base.x - people[b][1].base.x, people[a][1].base.y - people[b][1].base.y);
        if (gap < COURT_CHECK.minGapFeet) { const k = people[a][0] + "-" + people[b][0]; overlap.set(k, (overlap.get(k) || 0) + STEP); if (overlap.get(k) === COURT_CHECK.minGapMs) add("overlap", "g" + game + " t" + Math.round(time) + " " + k + " scene " + sample.scene.number + " " + sample.scene.type); }
        else overlap.delete(people[a][0] + "-" + people[b][0]);
      }
    }
    if (sample.ball === undefined) add("ball missing", "g" + game + " t" + Math.round(time));
    previous = sample;
  }
  // The ball ends each scene with its holder (when a man has it).
  for (const scene of tl.scenes) {
    if (scene.kind !== "picture") continue;
    const end = sampleCourt(tl, scene.t1 - 1);
    const holder = end.figures.get(scene.ballId);
    if (holder === undefined || end.ball === undefined) continue;
    const feet = Math.hypot(end.ball.x - holder.base.x, end.ball.y - holder.base.y);
    if (process.env.DBG && feet > 6 && scene.number === Number(process.env.DBG)) console.log(JSON.stringify({ev: scene.event, ballId: scene.ballId, ball: end.ball, holder: holder.base, feet}));
    if (feet > 6 && !["shot", "freeThrows"].includes(scene.type) && !(scene.event && scene.event.type === "shot")) add("ball far at end", "g" + game + " scene " + scene.number + " " + scene.type + " " + feet.toFixed(1) + " ft");
  }
  for (let index = 0; index < result.events.length; index++) {
    const event = result.events[index];
    if ((event.frame !== undefined || event.type === "timeout" || event.type === "substitution" || event.type === "tip") && !tl.sceneOfEvent.has(index)) add("event without scene", "g" + game + " event " + index + " " + event.type);
  }
}
console.log("games", GAMES, "scenes", scenes, "samples", samples);
console.log(JSON.stringify(counts));
for (const [type, list] of Object.entries(first)) console.log(type + ":\n  " + list.join("\n  "));
