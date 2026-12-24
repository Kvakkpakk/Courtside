// What happens naturally in each of the 132 set shapes (Ola, 24 Dec): every shape is played with average players against an average defense, the moves of the
// possessions are counted (pick and roll by where the screener stood, isolation, post-ups, high-post plays, drives by side, cuts, off-ball screens by where the screener
// stood, handoff-like moves) and linked to real plays by signature (data/match/playLibrary.js). Run from the project folder: node tools/setPlays.js [--possessions 400]
// Writes docs/planned/set-plays.md and tools/setPlaysResults.json.
import { writeFileSync } from "node:fs";
import { getAllShapes } from "../js/match/shapes.js";
import { basketballAttributeNames, positions } from "../data/player/playerConfig.js";
import { createLoadout } from "../js/generation/loadoutGenerator.js";
import { simulatePossession } from "../js/match/possession.js";
import { getSeededRandom } from "../js/match/seededRandom.js";
import { PLAYS } from "../data/match/playLibrary.js";

const index = process.argv.indexOf("--possessions");
const POSSESSIONS = index === -1 ? 400 : Number(process.argv[index + 1]);
let nextId = 1;
function makePlayer(position, withLoadout) {
  const player = { id: nextId++, positions: [position] };
  for (const name of basketballAttributeNames) {
    player[name] = 60;
  }
  player.height = 198;
  player.heightRating = 60;
  player.loadout = withLoadout ? createLoadout(player) : [];
  return player;
}
function buildTeam(players, zones) {
  const playersById = {};
  const zoneOf = {};
  players.forEach(function (player, i) {
    playersById[player.id] = player;
    zoneOf[player.id] = zones[i];
  });
  return { players, playersById, setId: "custom", fit: 0, assignment: players.map(function (p) { return p.id; }), zoneOf };
}
const opponent = buildTeam(positions.map(function (p) { return makePlayer(p, false); }), ["top", "wingLeft", "wingRight", "cornerLeft", "blockRight"]);

const shapes = getAllShapes();
const results = {};
const lines = ["# Natural plays in each set shape", "", "Made by `node tools/setPlays.js` (" + POSSESSIONS + " possessions per shape, average players). Counts are per 100 possessions. A play is listed when its signature is met at least " + 3 + " times per 100 possessions.", ""];
for (const entry0 of shapes) {
  const shape = entry0.zones;
  const key = entry0.key;
  const players = positions.map(function (p) { return makePlayer(p, true); });
  const offense = buildTeam(players, shape);
  const tally = {};
  const bump = function (name) { tally[name] = (tally[name] || 0) + 1; };
  for (let i = 0; i < POSSESSIONS; i++) {
    const rng = function () { return getSeededRandom("plays", key, i, rng.n++); };
    rng.n = 0;
    const result = simulatePossession(offense, opponent, rng);
    for (const event of result.events) {
      if (event.type === "pickAndRoll") {
        bump("pickAndRoll");
        bump("pickAndRoll:from:" + event.screenerFrom);
        if (event.role !== undefined) bump("pickAndRoll:" + event.role);
        if (event.switched) bump("pickAndRoll:switched");
      } else if (event.type === "offBall") {
        if (event.kind === "screen") {
          bump("offBallScreen");
          bump("offBallScreen:from:" + event.from);
        } else if (event.kind === "cut") {
          bump("cut");
          bump("cut:from:" + event.from);
        }
      } else if (["isolation", "lowPost", "highPost"].includes(event.type)) {
        bump(event.type);
      } else if (event.type === "drive") {
        bump("drive");
        if (event.side !== undefined) bump("drive:" + event.side);
      } else if (event.type === "shot") {
        bump("shot:" + event.kind);
      }
    }
  }
  const per100 = {};
  for (const [name, count] of Object.entries(tally)) {
    per100[name] = Math.round((count / POSSESSIONS) * 1000) / 10;
  }
  const plays = PLAYS.filter(function (play) { return play.matches(per100, shape); }).map(function (play) { return play.label; });
  results[key] = { shape, family: entry0.family, per100, plays };
}
writeFileSync(new URL("./setPlaysResults.json", import.meta.url), JSON.stringify(results, null, 1));
const byPlay = {};
for (const [key, entry] of Object.entries(results)) {
  for (const label of entry.plays) {
    (byPlay[label] = byPlay[label] || []).push(key);
  }
}
for (const play of PLAYS) {
  lines.push("## " + play.label, "", play.text, "", "Shapes where it happens naturally: " + ((byPlay[play.label] || []).length === 0 ? "none" : (byPlay[play.label] || []).length + " of " + shapes.length), "");
}
lines.push("## Per shape", "");
for (const [key, entry] of Object.entries(results)) {
  lines.push("- " + key + " (" + entry.shape.join(", ") + "): " + (entry.plays.length === 0 ? "no named play" : entry.plays.join(", ")));
}
writeFileSync(new URL("../docs/planned/set-plays.md", import.meta.url), lines.join("\n") + "\n");
console.log("shapes", shapes.length, "plays found", Object.keys(byPlay).map(function (k) { return k + ":" + byPlay[k].length; }).join(" "));
