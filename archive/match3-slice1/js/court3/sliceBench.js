import { generateLeague } from "../../../../js/generation/teamGenerator.js";
import { createMatchTeam, matchDefenders } from "../../../../js/match/matchTeam.js";
import { runSlicePossession } from "../match3/slice/runSlicePossession.js";
import { createGameRecord } from "./gameRecord.js";
import { COURT_LENGTH_FEET, COURT_WIDTH_FEET, RIM_FROM_BASELINE_FEET } from "../../data/match3/courtGeometryConfig.js";
import { TURN_FREEZE_MS } from "../../data/match3/courtReaderConfig.js";

// A bench page for the vertical slice (not part of the game): runs one seeded possession and plays it from court3's game record. The court is fixed; the view turns 180 degrees
// when the away team has the ball (the decided camera turn; here an instant turn, the eased one and the freeze are court3 work).

let state = 12345;
Math.random = function () {
  state = (state + 0x6d2b79f5) >>> 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const league = generateLeague(6);
const teams = [1, 2, 3, 4, 5, 6].map(function (id) {
  return createMatchTeam(league.players.filter(function (p) { return p.teamId === id; }).slice(0, 5));
});

const svg = document.getElementById("court");
const NS = "http://www.w3.org/2000/svg";
function el(name, attrs, parent) {
  const node = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attrs)) {
    node.setAttribute(key, value);
  }
  (parent || svg).appendChild(node);
  return node;
}

// The court in fixed coordinates: x 0..94 along the court, y -25..25.
const world = el("g", {});
el("rect", { x: 0, y: -COURT_WIDTH_FEET / 2, width: COURT_LENGTH_FEET, height: COURT_WIDTH_FEET, class: "line" }, world);
el("line", { x1: COURT_LENGTH_FEET / 2, y1: -25, x2: COURT_LENGTH_FEET / 2, y2: 25, class: "line" }, world);
el("circle", { cx: COURT_LENGTH_FEET / 2, cy: 0, r: 6, class: "line" }, world);
for (const [rimX, dir] of [[RIM_FROM_BASELINE_FEET, 1], [COURT_LENGTH_FEET - RIM_FROM_BASELINE_FEET, -1]]) {
  el("circle", { cx: rimX, cy: 0, r: 0.75, class: "line" }, world);
  el("rect", { x: dir === 1 ? 0 : COURT_LENGTH_FEET - 19, y: -8, width: 19, height: 16, class: "line" }, world);
  el("path", { d: "M " + (rimX - dir * 0) + " -22 L " + (dir === 1 ? 14 : COURT_LENGTH_FEET - 14) + " -22 A 23.75 23.75 0 0 " + (dir === 1 ? 1 : 0) + " " + (dir === 1 ? 14 : COURT_LENGTH_FEET - 14) + " 22 L " + rimX + " 22", class: "line" }, world);
}
// The engine's bodies are 2 ft apart at the closest, so a disc of this radius touches at contact and never overlaps. (The game's own tokens are bigger and spread by the court layer.)
const BODY_RADIUS_FEET = 1;
const figures = new Map();
const ball = el("circle", { r: 0.9, class: "ball" }, world);

let record = null;
let attackDir = 1;
let timer = null;
let msNow = 0;

function setupFor(index, seed) {
  const side = index % 6;
  const offense = teams[side];
  const defense = teams[(side + 1 + (Math.floor(index / 6) % 5)) % 6];
  const byId = matchDefenders(offense, defense);
  const matchup = {};
  for (const id of Object.keys(byId)) {
    matchup[id] = byId[id].id;
  }
  return { seed, possession: index, team: index % 2 === 0 ? "home" : "away", offense: { players: offense.players, assignment: offense.assignment, zoneOf: offense.zoneOf, setId: offense.setId }, defense: { players: defense.players }, matchup };
}

function draw(ms) {
  msNow = ms;
  const frame = record.sample(ms);
  // The camera: the court is fixed, the view turns 180 degrees when the away team attacks, so the attack always goes the same way on screen.
  world.setAttribute("transform", attackDir === 1 ? "" : "rotate(180 " + COURT_LENGTH_FEET / 2 + " 0)");
  for (const player of frame.players) {
    let figure = figures.get(player.id);
    if (figure === undefined) {
      const group = el("g", {}, world);
      const offense = Object.keys(record.matchup).map(Number).includes(player.id);
      el("circle", { r: BODY_RADIUS_FEET, class: (offense ? "off " : "") + (offense === (attackDir === 1) ? "home" : "away") }, group);
      const label = el("text", { class: "num" }, group);
      label.textContent = String(player.id).slice(-2);
      figure = { group, label };
      figures.set(player.id, figure);
    }
    figure.group.setAttribute("transform", "translate(" + player.x + " " + player.y + ")" + (attackDir === 1 ? "" : " rotate(180)"));
  }
  world.appendChild(ball);
  if (frame.ball !== null) {
    ball.setAttribute("cx", frame.ball.x);
    ball.setAttribute("cy", frame.ball.y);
  }
  document.getElementById("scrub").value = record.duration === 0 ? 0 : Math.round((ms / record.duration) * 1000);
}

function run() {
  stop();
  for (const figure of figures.values()) {
    figure.group.remove();
  }
  figures.clear();
  const index = Number(document.getElementById("index").value);
  const seed = Number(document.getElementById("seed").value);
  const result = runSlicePossession(setupFor(index, seed));
  attackDir = result.log.events[0].team === "home" ? 1 : -1;
  record = createGameRecord(result.log);
  record.matchup = result.log.events[0].matchup;
  document.getElementById("info").textContent = result.end + ", " + result.points + " points, " + result.units + " units, " + record.duration + " ms of court time";
  document.getElementById("log").textContent = result.log.events.map(function (event) {
    const { id, type, second, period, possession, team, actor, frameId, moves, ball, matchup, fromFrameId, ...rest } = event;
    return String(second).padStart(2) + "s " + type + (actor === null ? "" : " #" + actor) + " " + JSON.stringify(rest);
  }).join("\n");
  draw(0);
}

function stop() {
  if (timer !== null) {
    cancelAnimationFrame(timer);
    timer = null;
  }
}

function play() {
  stop();
  const started = performance.now() - (msNow >= record.duration ? 0 : msNow);
  const step = function (now) {
    const ms = now - started;
    draw(Math.min(ms, record.duration));
    timer = ms < record.duration ? requestAnimationFrame(step) : null;
  };
  timer = requestAnimationFrame(step);
}

document.getElementById("run").addEventListener("click", run);
document.getElementById("play").addEventListener("click", play);
document.getElementById("scrub").addEventListener("input", function (event) {
  stop();
  draw((Number(event.target.value) / 1000) * record.duration);
});
document.getElementById("index").addEventListener("change", run);
document.getElementById("seed").addEventListener("change", run);
window.slice3 = { run, play, draw: function (ms) { draw(ms); }, getRecord: function () { return record; }, TURN_FREEZE_MS };
run();
