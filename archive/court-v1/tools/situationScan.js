// Plays many games in Node (no browser) and counts the situations the court view has to draw: node tools/situationScan.js [games]
// Prints, per situation, how many times it came up and the first few places (game seed, event index, possession).
import { generateLeague } from "../js/generation/teamGenerator.js";
import { simulateGame } from "../js/match/game.js";

const GAMES = Number(process.argv[2] || 100);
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
const found = new Map();
let events = 0;
for (let game = 0; game < GAMES; game++) {
  const home = teamIds[game % teamIds.length];
  const away = teamIds[(game + 1 + Math.floor(game / teamIds.length)) % teamIds.length];
  if (home === away) continue;
  const seed = 1000 + game;
  seedRandom(seed);
  const result = simulateGame({ home: { name: "H" + home, roster: roster(home), coach: coachOf(home) }, away: { name: "A" + away, roster: roster(away), coach: coachOf(away) } }, { seed });
  result.events.forEach((event, index) => {
    events += 1;
    const keys = [event.type];
    if (event.type === "turnover") keys.push("turnover:" + event.cause);
    if (event.type === "shot" && event.blocked === true) keys.push("block");
    if (event.type === "shot" && event.blockerId !== null && event.blockerId !== undefined) keys.push("block(blockerId)");
    if (event.type === "timeout") keys.push("timeout:" + event.reason);
    for (const key of keys) {
      if (!found.has(key)) found.set(key, { count: 0, at: [] });
      const entry = found.get(key);
      entry.count += 1;
      if (entry.at.length < 3) entry.at.push("g" + game + " (" + home + "-" + away + ", seed " + seed + ") event " + index + " poss " + event.possession);
    }
  });
}
console.log("games", GAMES, "events", events);
for (const [key, entry] of [...found].sort((a, b) => a[0].localeCompare(b[0]))) {
  console.log(key.padEnd(26), String(entry.count).padStart(6), "  ", entry.at.join(" | "));
}
