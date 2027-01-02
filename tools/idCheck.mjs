// Checks that no two people share an id (players, coaches, commentators, referees, journalists, staff, owner pool).
//   node tools/idCheck.mjs file <save.json>      checks a saved game (the localStorage dump or one save)
//   node tools/idCheck.mjs sim [seasons]         plays seasons of a new league and checks after every season (default 2)
// One run per batch of changes: more than one run needs Ola's approval first.
console.log("One run per batch of changes: more than one run needs Ola's approval first.");
import { readFileSync } from "fs";
import { getAllPeople } from "../js/league/ids.js";

globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem: () => {}, removeItem: () => {} };

function findDuplicates(save) {
  const seen = new Map();
  const duplicates = [];
  for (const person of getAllPeople(save)) {
    if (seen.has(person.id)) {
      duplicates.push({ id: person.id, first: seen.get(person.id), second: person.role || (person.teamId === undefined ? "?" : "person") });
    } else {
      seen.set(person.id, person.role || "person");
    }
  }
  return duplicates;
}

const [, , mode = "sim", argument] = process.argv;
if (mode === "file") {
  const raw = JSON.parse(readFileSync(argument, "utf8"));
  const saves = raw.playerDatabase !== undefined ? [["save", raw]] : Object.entries(raw).map(([key, value]) => [key, typeof value === "string" ? JSON.parse(value) : value]).filter(([, value]) => value && value.playerDatabase !== undefined);
  let bad = 0;
  for (const [key, save] of saves) {
    const duplicates = findDuplicates(save);
    bad += duplicates.length;
    console.log(key, "year", save.year, "duplicate ids:", duplicates.length, duplicates.slice(0, 5));
  }
  process.exit(bad === 0 ? 0 : 1);
} else {
  const { generateLeague } = await import("../js/generation/teamGenerator.js");
  const { createSeason } = await import("../js/season/season.js");
  const { makePreseasonRankings } = await import("../js/media/rankings.js");
  const { assignSeasonModes } = await import("../js/league/seasonMode.js");
  const { playCurrentStep } = await import("../js/season/seasonFlow.js");
  const { createBaselineRelations, ensureStaff } = await import("../js/league/command.js");
  const seasons = Number(argument || 2);
  const league = generateLeague();
  const save = { teams: league.teams, playerDatabase: league.players, coaches: league.coaches, commentators: league.commentators, referees: league.referees, papers: league.papers, journalists: league.journalists, seat: { kind: "sandbox", teamIds: [], playerId: null }, year: 1, season: createSeason(1, league.teams.map((t) => t.id)), history: [], retired: [], createdAt: 0 };
  makePreseasonRankings(save);
  assignSeasonModes(save);
  ensureStaff(save);
  createBaselineRelations(save);
  let bad = findDuplicates(save).length;
  console.log("start: duplicate ids", bad);
  for (let s = 0; s < seasons; s++) {
    const year = save.year;
    while (save.year === year) {
      await playCurrentStep(save);
    }
    const duplicates = findDuplicates(save);
    bad += duplicates.length;
    console.log("after season", year, "duplicate ids:", duplicates.length, duplicates.slice(0, 5), "people:", getAllPeople(save).length);
  }
  process.exit(bad === 0 ? 0 : 1);
}
