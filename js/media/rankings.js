import { RANKING_NOISE_BEST, RANKING_NOISE_WORST } from "../../data/media/paperConfig.js";
import { getTeamStrength } from "../season/season.js";
import { createSeededRandom, hashText } from "../shared/seeded.js";

// Journalist rankings and coach reputation (docs/planned/coaching.md, media.md): before the season every journalist ranks the teams from their strength with a noise that is
// smaller for a more skilled journalist; the reputation-weighted average gives the expected finish. After the season, a team that finished above the expectation lifts its
// coach's reputation and its morale, a team below it lowers them (more for a coach with a low reputation), and journalists whose rankings were closer gain reputation.

const COACH_REPUTATION_STEP = 1.2;
const MORALE_STEP = 2.5;
const JOURNALIST_STEP = 0.9;

export function makePreseasonRankings(save) {
  const league = { teams: save.teams, players: save.playerDatabase, coaches: save.coaches };
  const random = createSeededRandom(hashText("rankings|" + save.year));
  const rankings = {};
  const sums = {};
  let weightTotal = 0;
  for (const journalist of save.journalists) {
    const noise = RANKING_NOISE_WORST - (RANKING_NOISE_WORST - RANKING_NOISE_BEST) * (journalist.skill / 100);
    const order = save.teams.map(function (team) { return { id: team.id, value: getTeamStrength(league, team.id) + (random() + random() + random() - 1.5) * 2 * noise }; }).sort(function (a, b) { return b.value - a.value; }).map(function (entry) { return entry.id; });
    rankings[journalist.id] = order;
    const weight = 0.5 + journalist.reputation / 100;
    weightTotal += weight;
    order.forEach(function (id, index) { sums[id] = (sums[id] || 0) + weight * (index + 1); });
  }
  const average = save.teams.map(function (team) { return { id: team.id, value: sums[team.id] / weightTotal }; }).sort(function (a, b) { return a.value - b.value; });
  const expected = {};
  average.forEach(function (entry, index) { expected[entry.id] = index + 1; });
  save.season.rankings = rankings;
  save.season.expected = expected;
}

// After the Cup: compares the expectation with the final ranking.
export function settleRankings(save) {
  const season = save.season;
  if (!season.expected || !season.ranking) {
    return;
  }
  const actual = {};
  season.ranking.forEach(function (id, index) { actual[id] = index + 1; });
  const changes = { teams: {}, journalists: {} };
  for (const team of save.teams) {
    const coach = save.coaches.find(function (entry) { return entry.id === team.coachId; });
    const delta = season.expected[team.id] - actual[team.id];
    if (coach.reputation === undefined) {
      coach.reputation = 50;
    }
    if (team.morale === undefined) {
      team.morale = 50;
    }
    const lowRep = 1 + Math.max(0, (50 - coach.reputation) / 100);
    const moraleChange = delta >= 0 ? delta * MORALE_STEP : delta * MORALE_STEP * lowRep;
    coach.reputation = Math.max(0, Math.min(100, coach.reputation + delta * COACH_REPUTATION_STEP));
    team.morale = Math.max(0, Math.min(100, team.morale + moraleChange));
    changes.teams[team.id] = { expected: season.expected[team.id], actual: actual[team.id], reputation: coach.reputation, morale: team.morale };
  }
  const errors = save.journalists.map(function (journalist) {
    const order = season.rankings[journalist.id];
    const error = order.reduce(function (sum, id, index) { return sum + Math.abs(index + 1 - actual[id]); }, 0) / order.length;
    return { journalist: journalist, error: error };
  });
  const mean = errors.reduce(function (sum, entry) { return sum + entry.error; }, 0) / errors.length;
  for (const entry of errors) {
    entry.journalist.reputation = Math.max(0, Math.min(100, entry.journalist.reputation + (mean - entry.error) * JOURNALIST_STEP));
    changes.journalists[entry.journalist.id] = { error: entry.error, reputation: entry.journalist.reputation };
  }
  season.accuracy = changes;
}
