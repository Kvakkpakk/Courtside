import { MEETING_RULES, MEETING, VOTE } from "../../data/league/ruleConfig.js";
import { CRISIS_FRACTION } from "../../data/media/fanConfig.js";
import { getChain } from "./command.js";
import { getTrait } from "./personality.js";
import { FAN_VALUES } from "../../data/media/fanConfig.js";
import { ensureFans } from "../media/fans.js";
import { createSeededRandom, hashText } from "../shared/seeded.js";
import { getPlayerValue } from "./value.js";

import { QUOTES } from "../../data/league/meetingQuotes.js";
import { getFullName } from "../shared/names.js";

// The league meeting (Ola, 24 Dec): once a season, after the fans have been counted, the owners vote on changing a rule to give the fans what they want. Only rules marked built in
// data/league/ruleConfig.js change anything yet. In a fan crisis (save.leagueCrisis) the pressure is larger and more rules are on the agenda (MEETING.crisis).
// Every meeting can move a rule either way: when the fans' direction is closed (the end of the steps, or a step only a crisis opens) the rule is proposed the other way.

export function ensureRules(save) {
  if (save.rules === undefined) {
    save.rules = { foulFloor: 0, log: [] };
  }
  return save.rules;
}

// Returns the votes held [{ rule, from, to, value, yes, total, failed, speaker }] and keeps them in save.rules.log (and save.meetingReport for the news).
export function runLeagueMeeting(save, scores) {
  const rules = ensureRules(save);
  const fans = ensureFans(save);
  const crisis = save.leagueCrisis !== null && save.leagueCrisis !== undefined && save.leagueCrisis.year === save.year;
  const open = crisis ? MEETING.crisis : MEETING.normal;
  const random = createSeededRandom(hashText("meeting|" + save.year));
  // What the fans lack, most first: the weight of the value times how badly the season scored on it.
  const lacks = FAN_VALUES.filter(function (value) { return scores[value.id] !== undefined; }).map(function (value) {
    return { id: value.id, lack: fans.values[value.id] * (1 - scores[value.id]) };
  }).sort(function (a, b) { return b.lack - a.lack; });
  const depth = fans.startSize === undefined ? 0 : Math.max(0, Math.min(1, (1 - fans.size / fans.startSize) / (1 - CRISIS_FRACTION)));
  // The agenda: the built rules that serve the values the fans lack most, one each, up to rulesLooked.
  const agenda = [];
  for (const want of lacks) {
    const rule = MEETING_RULES.find(function (entry) { return entry.built && entry.moves[want.id] !== undefined && !agenda.some(function (item) { return item.rule === entry; }); });
    if (rule !== undefined) {
      agenda.push({ rule: rule, want: want });
    }
    if (agenda.length >= open.rulesLooked) {
      break;
    }
  }
  const changes = [];
  for (const item of agenda) {
    const rule = item.rule;
    const current = rules[rule.key] === undefined ? rule.start : rules[rule.key];
    const index = rule.steps.indexOf(current);
    const reachable = function (direction) {
      const next = index + direction;
      return next >= 0 && next < rule.steps.length && !(rule.crisisOnlyFrom !== undefined && !crisis && rule.steps[next] >= rule.crisisOnlyFrom);
    };
    let direction = Math.sign(rule.moves[item.want.id]);
    let reversed = false;
    // The fans' pressure: in a crisis the whole fall of the pool, otherwise only how little the season gave them of this value. Against the proposal if it goes the other way.
    let pressure = Math.min(1.5, (crisis ? depth + 0.3 : item.want.lack / Math.max(1, fans.values[item.want.id])) * open.pressureScale);
    if (!reachable(direction)) {
      direction = -direction;
      pressure = -pressure;
      reversed = true;
      if (!reachable(direction)) {
        continue;
      }
    }
    const next = index + direction;
    const vote = holdVote(save, rule, direction, pressure, random);
    const passed = vote.yes >= VOTE.PASS_VOTES;
    const speaker = pickSpeaker(save, vote, passed, item.want.id, rule, random);
    const entry = { year: save.year, rule: rule.id, label: rule.label, from: current, to: rule.steps[next], value: item.want.id, crisis: crisis, yes: vote.yes, total: vote.total, against: vote.against, failed: !passed, reversed: reversed, speaker: speaker };
    if (passed) {
      rules[rule.key] = rule.steps[next];
    }
    rules.log.push(entry);
    changes.push(entry);
  }
  save.meetingReport = { year: save.year, crisis: crisis, changes: changes };
  return changes;
}

// The owner who speaks for the side that won: the one on that side with the strongest reason. Returns { teamId, team, name, line }.
function pickSpeaker(save, vote, passed, valueId, rule, random) {
  const side = vote.owners.filter(function (entry) { return entry.yes === passed; });
  const strongest = side.sort(function (a, b) { return b.strength - a.strength; })[0];
  if (strongest === undefined) {
    return null;
  }
  const team = save.teams.find(function (entry) { return entry.id === strongest.teamId; });
  const value = FAN_VALUES.find(function (entry) { return entry.id === valueId; });
  const lines = QUOTES[passed ? "passed" : "failed"][strongest.driver];
  const line = lines[Math.floor(random() * lines.length)].replace("{value}", value.label.toLowerCase()).replace("{rule}", rule.label.toLowerCase()).replace("{team}", team.nickname);
  return { teamId: team.id, team: team.nickname, name: getFullName(getChain(save, team.id).owner), driver: strongest.driver, line: line };
}

// What a change says in the news: "the lowest foul called is now hard", "the minutes cap in tournament 3 is now 34".
export function getChangeText(entry) {
  if (entry.failed) {
    return "the owners voted down a rule change, " + entry.yes + " for and " + (entry.total - entry.yes) + " against: " + getChangeText({ ...entry, failed: false });
  }
  if (entry.rule === "foulFloor") {
    return entry.to === 0 ? "every foul is called again" : entry.to === 1 ? "incidental contact is play on now: reach-ins and hand checks are not called" : entry.to === 2 ? "only hard and flagrant fouls are called now, an ordinary foul is play on" : "only flagrant fouls are called now";
  }
  if (entry.rule === "minutesCap") {
    return entry.to === null ? "the minutes cap of the Rotation Test is gone" : "the minutes cap of the Rotation Test is now " + entry.to;
  }
  return entry.label + " changed";
}

// What a step of a rule does to a team, -1 (hurts) to 1 (helps), from its roster against the league's: the foul floor helps rough teams and hurts teams that draw fouls; a lower
// minutes cap hurts a team that leans on its top players. direction +1 = the step up in `steps`, -1 = down.
export function getTeamEffect(save, rule, direction, teamId) {
  const mean = function (list) { return list.reduce(function (sum, value) { return sum + value; }, 0) / Math.max(1, list.length); };
  const rosterOf = function (id) {
    return save.playerDatabase.filter(function (player) { return player.teamId === id; }).sort(function (a, b) { return getPlayerValue(b) - getPlayerValue(a); });
  };
  const measure = function (roster) {
    if (rule.id === "foulFloor") {
      const top = roster.slice(0, 8);
      return mean(top.map(function (player) { return (player.roughness === undefined ? 50 : player.roughness) - (player.foulDrawing === undefined ? 50 : player.foulDrawing); }));
    }
    const top = mean(roster.slice(0, 3).map(getPlayerValue));
    const bench = mean(roster.slice(5, 9).map(getPlayerValue));
    return top - bench;
  };
  const all = save.teams.map(function (team) { return measure(rosterOf(team.id)); });
  const average = mean(all);
  const spread = Math.sqrt(mean(all.map(function (value) { return (value - average) * (value - average); }))) || 1;
  const z = Math.max(-1, Math.min(1, (measure(rosterOf(teamId)) - average) / (spread * 1.5)));
  // Both rules read the same way: a step up helps the teams with a high measure (rough teams, top-heavy teams), a step down helps the others.
  return z * direction;
}

// The vote of the 16 owners on moving a rule one step. Returns { yes, total, against: [team ids of the owners against, those on top first] }.
export function holdVote(save, rule, direction, pressure, random) {
  const ranking = save.season && Array.isArray(save.season.ranking) ? save.season.ranking : save.teams.map(function (team) { return team.id; });
  let yes = 0;
  const against = [];
  const owners = [];
  for (const team of save.teams) {
    const owner = getChain(save, team.id).owner;
    const financial = getTrait(owner, "owner", "financial") / 50;
    const winning = getTrait(owner, "owner", "winning") / 50;
    const patience = getTrait(owner, "owner", "patience") / 50;
    const position = ranking.indexOf(team.id);
    const standing = position < 0 ? 0.5 : 1 - position / Math.max(1, ranking.length - 1);
    const fansTerm = VOTE.FANS_WEIGHT * pressure * financial;
    const selfTerm = VOTE.SELF_WEIGHT * getTeamEffect(save, rule, direction, team.id) * winning;
    const standingTerm = VOTE.STATUS_WEIGHT * standing * patience;
    const score = fansTerm + selfTerm - standingTerm + (random() - 0.5) * 2 * VOTE.NOISE;
    const isYes = score > 0;
    if (isYes) {
      yes += 1;
    } else {
      against.push(team.id);
    }
    // The strongest reason on his side of the vote: the fans (the money, when he is the one who cares most about it), his team, or the table.
    const reasons = isYes
      ? [{ driver: financial > 1.2 ? "money" : "fans", strength: fansTerm }, { driver: "team", strength: selfTerm }, { driver: "standing", strength: (1 - standing) * 0.5 }]
      : [{ driver: "standing", strength: standingTerm }, { driver: "team", strength: -selfTerm }, { driver: financial > 1.2 ? "money" : "fans", strength: -fansTerm }];
    const best = reasons.sort(function (a, b) { return b.strength - a.strength; })[0];
    owners.push({ teamId: team.id, yes: isYes, driver: best.driver, strength: best.strength });
  }
  return { yes: yes, total: save.teams.length, against: against, owners: owners };
}
