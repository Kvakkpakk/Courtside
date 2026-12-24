// Collects samples for the per-position rating system: random teams are built from the players of a league (each starting slot gets a random player of that position),
// the teams play, and the sample is (the starters' ratings of both teams, the margin). Run: node tools/ratingSamples.js <seed> <games> <outfile>
// Then fit the weights with: node tools/ratingFit.js <samples files...>
import { writeFileSync } from "node:fs";
import { generateLeague } from "../js/generation/teamGenerator.js";
import { simulateGame } from "../js/match/game.js";
import { basketballAttributes, positions } from "../data/player/playerConfig.js";
import { createSeededRandom } from "../js/shared/seeded.js";

const seed = Number(process.argv[2]);
const games = Number(process.argv[3]);
const outFile = process.argv[4];
const random = createSeededRandom(seed * 7919 + 13);
const statNames = basketballAttributes.map(function (attribute) { return attribute.name; });
const samples = [];

function pickTeam(league, usedIds) {
  const roster = [];
  for (const position of positions.concat(["pg", "sg", "sf", "pf", "c", "any", "any"])) {
    const options = league.players.filter(function (player) {
      return !usedIds.has(player.id) && (position === "any" || player.positions[0] === position);
    });
    const player = options[Math.floor(random() * options.length)];
    usedIds.add(player.id);
    roster.push(player);
  }
  return roster;
}

let league = null;
for (let game = 0; game < games; game++) {
  if (game % 20 === 0) {
    Math.random = random;
    league = generateLeague();
  }
  const used = new Set();
  const home = pickTeam(league, used);
  const away = pickTeam(league, used);
  const coachOf = function (index) { return league.coaches[index]; };
  const result = simulateGame(
    { home: { name: "A", roster: home, coach: coachOf(0) }, away: { name: "B", roster: away, coach: coachOf(1) } },
    { seed: seed * 100000 + game },
  );
  const row = function (roster) {
    return roster.slice(0, 5).map(function (player) {
      return statNames.map(function (name) { return player[name]; });
    });
  };
  samples.push({ home: row(home), away: row(away), margin: result.score.home - result.score.away });
  if (game % 50 === 49) {
    writeFileSync(outFile, JSON.stringify(samples));
  }
}
writeFileSync(outFile, JSON.stringify(samples));
