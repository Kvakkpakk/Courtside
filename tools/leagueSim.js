// Multi-season harness (Ola, 24 Dec): plays N seasons of a league with nobody in a seat and writes what forms: the season tags of the teams (and how they move from season to
// season), and the relationships (which degrees of relation, loyalty and grudge, and between whom: owner-GM, owner-coach, GM-coach, coach-player).
// Usage: node tools/leagueSim.js [seasons] [out.json]
import { generateLeague } from "../js/generation/teamGenerator.js";
import { createSeason } from "../js/season/season.js";
import { makePreseasonRankings } from "../js/media/rankings.js";
import { assignSeasonModes } from "../js/league/seasonMode.js";
import { playCurrentStep } from "../js/season/seasonFlow.js";
import { createBaselineRelations, ensureStaff, getChain, getBond, getRelation } from "../js/league/command.js";
import { writeFileSync } from "fs";

globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem: () => {}, removeItem: () => {} };

const seasons = Number(process.argv[2] || 3);
const out = process.argv[3] || "/tmp/leagueSim.json";
const league = generateLeague();
const save = { teams: league.teams, playerDatabase: league.players, coaches: league.coaches, commentators: league.commentators, referees: league.referees, papers: league.papers, journalists: league.journalists, seat: { kind: "sandbox", teamIds: [], playerId: null }, year: 1, season: createSeason(1, league.teams.map((t) => t.id)), history: [], retired: [], createdAt: 0 };
makePreseasonRankings(save);
assignSeasonModes(save);
ensureStaff(save);
createBaselineRelations(save);

const modeLog = [];
const relationLog = [];
const bucket = (value, edges) => edges.findIndex((edge) => value < edge);

function snapshotRelations(year) {
  const pairs = { "owner-gm": [], "owner-coach": [], "gm-coach": [], "coach-player": [] };
  for (const team of save.teams) {
    const chain = getChain(save, team.id);
    const roster = save.playerDatabase.filter((p) => p.teamId === team.id).slice(0, 8);
    const rel = (a, b) => getRelation(save, a.id, b.id);
    pairs["owner-gm"].push([rel(chain.owner, chain.gm), getBond(save, chain.owner.id, chain.gm.id), getBond(save, chain.gm.id, chain.owner.id)]);
    pairs["owner-coach"].push([rel(chain.owner, chain.coach), getBond(save, chain.owner.id, chain.coach.id), getBond(save, chain.coach.id, chain.owner.id)]);
    pairs["gm-coach"].push([rel(chain.gm, chain.coach), getBond(save, chain.gm.id, chain.coach.id), getBond(save, chain.coach.id, chain.gm.id)]);
    for (const p of roster) pairs["coach-player"].push([rel(chain.coach, p), getBond(save, chain.coach.id, p.id), getBond(save, p.id, chain.coach.id)]);
  }
  const summary = {};
  for (const [name, list] of Object.entries(pairs)) {
    summary[name] = {
      n: list.length,
      relationMean: Math.round(list.reduce((s, x) => s + x[0], 0) / list.length),
      relationBuckets: [-100, -50, -20, 20, 50, 101].map((edge, i, a) => list.filter((x) => x[0] >= (a[i - 1] ?? -101) && x[0] < edge).length),
      loyaltyAbove: list.filter((x) => x[1].loyalty >= 35).length + list.filter((x) => x[2].loyalty >= 35).length,
      grudgeAbove: list.filter((x) => x[1].grudge >= 35).length + list.filter((x) => x[2].grudge >= 35).length,
      locked: list.filter((x) => x[1].locked && (x[1].locked.loyalty || x[1].locked.grudge)).length + list.filter((x) => x[2].locked && (x[2].locked.loyalty || x[2].locked.grudge)).length,
    };
  }
  relationLog.push({ year, summary, changes: (save.staffReport || []).length });
}

const t0 = Date.now();
for (let s = 0; s < seasons; s++) {
  const year = save.year;
  modeLog.push({ year, modes: Object.fromEntries(Object.entries(save.season.modes).map(([id, m]) => [id, { mode: m.mode, rank: m.rank }])) });
  while (save.year === year) {
    await playCurrentStep(save);
  }
  snapshotRelations(year);
  console.log("season", year, "done", Math.round((Date.now() - t0) / 1000) + "s");
}
// Tag counts, and where a tag goes next season.
const counts = {};
const moves = {};
modeLog.forEach((entry, i) => {
  for (const [id, m] of Object.entries(entry.modes)) {
    counts[m.mode] = (counts[m.mode] || 0) + 1;
    const next = modeLog[i + 1];
    if (next) {
      moves[m.mode] = moves[m.mode] || {};
      const to = next.modes[id].mode;
      moves[m.mode][to] = (moves[m.mode][to] || 0) + 1;
    }
  }
});
writeFileSync(out, JSON.stringify({ seasons, counts, moves, relationLog, staffChanges: save.staffChanges || [] }, null, 1));
console.log(JSON.stringify({ counts, moves }));
console.log(JSON.stringify(relationLog[relationLog.length - 1].summary));
