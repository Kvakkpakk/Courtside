import * as config from "../../data/league/commandConfig.js";
import * as moraleConfig from "../../data/match/moraleConfig.js";
import { ensureTraits, drawWealth, getWealth } from "./personality.js";
import { getCoachLikes } from "./seasonMode.js";
import * as personalityConfig from "../../data/league/personalityConfig.js";
import { getPlayerValue } from "./value.js";
import { createName } from "../generation/nameGenerator.js";
import { createCoach } from "../generation/coachGenerator.js";
import { clamp } from "../shared/utils.js";
import { createSeededRandom, hashText } from "../shared/seeded.js";

// The chain of command (Ola, 24 Dec; docs/planned/league.md): owner → GM → coach → players. Every level is in charge of the one below.
// Everyone has the same traits (personality.js), a morale (0 to 100), and a relationship to everyone else (-100 to 100, made when it first changes).
// An owner can direct his GM (the trade block and the wanted block); an order against the GM's own level costs the GM morale and the relationship, unless he is
// persuaded to carry it out anyway or the owner backs down. Promises can be made by anyone to anyone and are kept or broken by loyalty.

export function nextId(save) {
  let max = 0;
  for (const list of [save.playerDatabase, save.coaches, save.commentators || [], save.referees || [], save.journalists || [], save.staff || [], save.ownerPool || []]) {
    for (const person of list) {
      max = Math.max(max, person.id);
    }
  }
  return max + 1;
}

// The GM and the owner of every team: people made the first time they are needed (ids from the shared counter).
export function ensureStaff(save) {
  if (save.staff === undefined) {
    save.staff = [];
  }
  for (const team of save.teams) {
    for (const role of ["owner", "gm"]) {
      if (!save.staff.some(function (person) { return person.role === role && person.teamId === team.id; })) {
        const names = createName();
        save.staff.push({ wealth: role === "owner" ? drawWealth() : undefined, id: nextId(save), role: role, teamId: team.id, firstName: names.firstName, lastName: names.lastName, region: names.region, age: 38 + Math.floor(Math.random() * 28), morale: 55 });
      }
    }
  }
  if (save.relations === undefined) {
    save.relations = {};
  }
  if (save.promises === undefined) {
    save.promises = [];
  }
  return save.staff;
}

// The three above the players: { owner, gm, coach } of a team, each with a kind ("owner", "gm", "coach").
export function getChain(save, teamId) {
  ensureStaff(save);
  const team = save.teams.find(function (entry) { return entry.id === teamId; });
  return {
    owner: save.staff.find(function (person) { return person.role === "owner" && person.teamId === teamId; }),
    gm: save.staff.find(function (person) { return person.role === "gm" && person.teamId === teamId; }),
    coach: save.coaches.find(function (person) { return person.id === team.coachId; }),
  };
}

export function findPerson(save, id) {
  ensureStaff(save);
  const player = save.playerDatabase.find(function (entry) { return entry.id === id; });
  if (player !== undefined) {
    return { person: player, kind: "player" };
  }
  const staff = save.staff.find(function (entry) { return entry.id === id; });
  if (staff !== undefined) {
    return { person: staff, kind: staff.role };
  }
  const coach = save.coaches.find(function (entry) { return entry.id === id; });
  if (coach !== undefined) {
    return { person: coach, kind: "coach" };
  }
  return null;
}

export function getMorale(person) {
  return person.morale === undefined ? 50 : person.morale;
}

// What a person cares about now: the trait moved by his stage (young, prime, top of the league, past prime). Not saved; read at the moment of a hit.
export function getEffectiveTrait(save, person, kind, id) {
  const base = ensureTraits(person, kind)[id];
  if (kind !== "player" || person.age === undefined) {
    return base;
  }
  let multiplier = 1;
  const stages = [];
  if (person.age < person.peakAge - personalityConfig.STAGE.YOUNG_YEARS) {
    stages.push("young");
  } else if (person.age > person.peakAge + personalityConfig.STAGE.PAST_YEARS) {
    stages.push("past");
  } else {
    stages.push("prime");
  }
  const values = save.playerDatabase.map(getPlayerValue).sort(function (a, b) { return b - a; });
  if (getPlayerValue(person) >= values[Math.floor(values.length * personalityConfig.STAGE.TOP_SHARE)]) {
    stages.push("top");
  }
  for (const stage of stages) {
    const table = personalityConfig.STAGE_MULTIPLIER[stage];
    if (table[id] !== undefined) {
      multiplier *= table[id];
    }
  }
  return clamp(Math.round(base * multiplier), 0, 100);
}

// How hard a hit on one trait lands on a person (about 0.3 to 1.8): a player who does not care about minutes feels a benching little.
export function getCareScale(save, person, kind, id) {
  const value = getEffectiveTrait(save, person, kind, id);
  const c = personalityConfig.CARE;
  return value >= c.NEUTRAL ? 1 + (c.MAX - 1) * (value - c.NEUTRAL) / (100 - c.NEUTRAL) : c.MIN + (1 - c.MIN) * value / c.NEUTRAL;
}

export function changeMorale(person, amount) {
  person.morale = Math.round(clamp(getMorale(person) + amount, 0, 100));
}

function relationKey(a, b) {
  return a < b ? a + "|" + b : b + "|" + a;
}

export function getRelation(save, a, b) {
  ensureStaff(save);
  const value = save.relations[relationKey(a, b)];
  return value === undefined ? 0 : value;
}

export function changeRelation(save, a, b, amount) {
  ensureStaff(save);
  const key = relationKey(a, b);
  save.relations[key] = Math.round(clamp((save.relations[key] || 0) + amount, -100, 100));
}

// How willing a GM is to trade a player, as a level of WILLINGNESS: the better the player ranks on his team the less willing (a young star is "never"),
// a rebuilding team sells its old players, a contending one its young reserves.
export function getTradeWillingness(save, team, player) {
  const roster = save.playerDatabase.filter(function (entry) { return entry.teamId === team.id; }).sort(function (a, b) { return getPlayerValue(b) - getPlayerValue(a); });
  const rank = roster.findIndex(function (entry) { return entry.id === player.id; });
  let level = rank <= 0 ? 4 : rank <= 2 ? 3 : rank <= 5 ? 2 : rank <= 8 ? 1 : 0;
  if (player.age <= 23 && rank <= 5) {
    level = Math.min(4, level + 1);
  }
  if (player.age >= 31 && level > 0) {
    level -= 1;
  }
  return level;
}

// How willing a GM is to go and get a player from another team: his value against the team's own players, and the team's cap room is not counted here.
export function getAcquireWillingness(save, team, player) {
  const roster = save.playerDatabase.filter(function (entry) { return entry.teamId === team.id; }).map(getPlayerValue).sort(function (a, b) { return b - a; });
  const value = getPlayerValue(player);
  const better = roster.filter(function (entry) { return entry < value; }).length;
  // He would "always" go for a player better than most of his own, "never" for one at the bottom of the roster.
  return 4 - Math.min(4, Math.floor((better / Math.max(1, roster.length)) * 5));
}

export function describeLevel(level) {
  return config.WILLINGNESS[clamp(level, 0, 4)];
}

// The owner wants something the GM would not do. kind: "block" (trade a player of the team) or "want" (go and get a player of another team).
// Returns the dialogue: { levelsAway, willingness, gmLine, persuaded, hit } and does nothing yet; carryOutOrder does it.
export function startOrder(save, teamId, playerId, kind) {
  const chain = getChain(save, teamId);
  const team = save.teams.find(function (entry) { return entry.id === teamId; });
  const player = save.playerDatabase.find(function (entry) { return entry.id === playerId; });
  const willingness = kind === "block" ? getTradeWillingness(save, team, player) : getAcquireWillingness(save, team, player);
  // The order is a push towards "always": the further the GM's own level is from it, the further away the order.
  const levelsAway = willingness;
  const gmTraits = ensureTraits(chain.gm, "gm");
  const ownerTraits = ensureTraits(chain.owner, "owner");
  const relation = getRelation(save, chain.gm.id, chain.owner.id);
  const random = createSeededRandom(hashText("order|" + save.year + "|" + teamId + "|" + playerId + "|" + kind));
  const chance = clamp(config.ARGUE_BASE + config.ARGUE_PER_LEVEL * levelsAway + (gmTraits.negotiation - ownerTraits.negotiation) / 200 + relation / 400, 0.05, 0.95);
  const gmArgues = levelsAway > 0;
  const hit = Math.round(config.HIT_PER_LEVEL * levelsAway * (1 - config.COACHABLE_RELIEF * (gmTraits.coachability / 100)));
  return { teamId, playerId, kind, levelsAway, willingness, gmArgues, argueChance: chance, hit, relationHit: config.RELATION_HIT_PER_LEVEL * levelsAway, persuaded: gmArgues && random() < chance * 0.6 };
}

// What the owner does after the GM has spoken. choice: "insist" (the GM does it and pays, unless he persuades) or "backDown" (nobody pays).
// An insisted order goes on the block (tradeBlock / wantedBlock of the team) for the GM to carry out in the next trade window.
export function carryOutOrder(save, order, choice) {
  const chain = getChain(save, order.teamId);
  const team = save.teams.find(function (entry) { return entry.id === order.teamId; });
  const list = order.kind === "block" ? "tradeBlock" : "wantedBlock";
  if (team[list] === undefined) {
    team[list] = [];
  }
  if (choice === "backDown") {
    team[list] = team[list].filter(function (id) { return id !== order.playerId; });
    return { done: false, text: "You back down. The GM keeps to his own plan." };
  }
  if (!team[list].includes(order.playerId)) {
    team[list].push(order.playerId);
  }
  if (order.levelsAway > 0) {
    changeMorale(chain.gm, -order.hit);
    changeRelation(save, chain.gm.id, chain.owner.id, -order.relationHit);
    changeBar(save, chain.gm.id, chain.owner.id, "grudge", config.GRUDGE_DRIVERS.orderPerLevel * order.levelsAway);
  }
  return { done: true, text: order.levelsAway === 0 ? "The GM was already willing." : "The GM will do it, and he does not like it (morale -" + order.hit + ")." };
}

export function removeFromBlock(save, teamId, playerId) {
  const team = save.teams.find(function (entry) { return entry.id === teamId; });
  for (const list of ["tradeBlock", "wantedBlock"]) {
    if (team[list] !== undefined) {
      team[list] = team[list].filter(function (id) { return id !== playerId; });
    }
  }
}

// Promises. Anyone can promise anything to anyone. terms is free text for the display (e.g. "30 minutes a game") plus optional numbers for the check.
export function makePromise(save, fromId, toId, kind, terms, extra) {
  ensureStaff(save);
  const promise = Object.assign({ id: save.promises.length === 0 ? 1 : Math.max(...save.promises.map(function (entry) { return entry.id; })) + 1, fromId, toId, kind, terms, year: save.year, state: "open" }, extra || {});
  save.promises.push(promise);
  return promise;
}

// How set a person is to keep a promise (0 to 1): his loyalty, the relationship with whoever asked, and his coachability if the asker is above him.
// asker: the person who asked him to keep it (an owner who made a promise to a player and wants the coach to keep it), or null.
export function getKeepStrength(save, promiserId, asker) {
  const found = findPerson(save, promiserId);
  const traits = ensureTraits(found.person, found.kind);
  let strength = config.KEEP_LOYALTY_WEIGHT * traits.loyalty / 100;
  if (asker !== null && asker !== undefined) {
    strength += config.KEEP_RELATION_WEIGHT * (getRelation(save, promiserId, asker.id) + 100) / 200;
    strength += config.KEEP_COACHABILITY_WEIGHT * traits.coachability / 100;
  } else {
    strength += (config.KEEP_RELATION_WEIGHT + config.KEEP_COACHABILITY_WEIGHT) * 0.5;
  }
  if (asker !== null && asker !== undefined) {
    strength += config.BOND_KEEP_WEIGHT * getBond(save, promiserId, asker.id).loyalty / 100;
  }
  return clamp(strength, 0, 1);
}

// The promiser breaks a promise: a big morale hit for him and the one promised, a big relationship hit, and everyone below who tried to fulfil it is freed.
export function breakPromise(save, promise) {
  const from = findPerson(save, promise.fromId);
  const to = findPerson(save, promise.toId);
  promise.state = "broken";
  changeMorale(from.person, -config.BREAK_MORALE_HIT);
  changeMorale(to.person, -config.BREAK_MORALE_HIT * 1.5);
  changeRelation(save, promise.fromId, promise.toId, -config.BREAK_RELATION_HIT);
  changeBar(save, promise.toId, promise.fromId, "grudge", config.GRUDGE_DRIVERS.brokenPromise);
  changeBar(save, promise.toId, promise.fromId, "loyalty", -config.BOND_DECAY);
}

export function keepPromise(save, promise) {
  promise.state = "kept";
  changeRelation(save, promise.fromId, promise.toId, config.KEPT_RELATION_GAIN);
}

// Does a person go across the order line? A player whose relationship to his coach is bad, or who was promised something that was broken, takes it to the GM
// (or the owner when the GM is the problem). Returns "gm", "owner" or null.
export function getGoAround(save, player) {
  const chain = getChain(save, player.teamId);
  if (chain.coach === undefined) {
    return null;
  }
  const broken = save.promises.some(function (entry) { return entry.toId === player.id && entry.state === "broken"; });
  const toCoach = getRelation(save, player.id, chain.coach.id);
  const toGm = getRelation(save, player.id, chain.gm.id);
  if (toGm <= config.GO_AROUND_RELATION || (broken && toGm < toCoach)) {
    return "owner";
  }
  if (toCoach <= config.GO_AROUND_RELATION || broken) {
    return "gm";
  }
  return null;
}

// The minutes the coaches try to give: { playerId: points } for every open minutes promise, by how set the player's coach is to keep it (the one who made it asking).
export function getMinuteBoosts(save) {
  ensureStaff(save);
  const boosts = {};
  for (const promise of save.promises) {
    if (promise.state !== "open" || promise.kind !== "minutes") {
      continue;
    }
    const player = save.playerDatabase.find(function (entry) { return entry.id === promise.toId; });
    if (player === undefined || player.teamId === null) {
      continue;
    }
    const chain = getChain(save, player.teamId);
    const promiser = findPerson(save, promise.fromId);
    const asker = promiser !== null && promiser.person.id !== chain.coach.id ? promiser.person : null;
    boosts[player.id] = Math.max(boosts[player.id] || 0, getKeepStrength(save, chain.coach.id, asker) * config.MINUTE_BOOST_POINTS);
  }
  return boosts;
}

function getSeasonMinutes(save, playerId) {
  const entry = save.season.stats[playerId];
  if (entry === undefined) {
    return 0;
  }
  let minutes = 0;
  let games = 0;
  for (const part of [entry.winners, entry.consolation]) {
    if (part !== undefined) {
      minutes += part.minutes;
      games += part.games;
    }
  }
  return games === 0 ? 0 : minutes / games;
}

// The end of a season: every open promise is kept, broken, or carried on.
//  - minutes: kept if the player got them. If not, and the player underperformed for the minutes he had, the promiser may break it (the less loyal, the likelier),
//    which frees the coach from trying; if he did not underperform it stays open and the relationship takes a small hit.
//  - everything else: kept or broken on the promiser's loyalty (how set he is to keep it).
// Returns the list of what happened for the season summary: [{ promise, result: "kept" | "broken" | "open", text }].
export function settlePromises(save) {
  ensureStaff(save);
  const done = [];
  for (const promise of save.promises) {
    if (promise.state !== "open") {
      continue;
    }
    const random = createSeededRandom(hashText("promise|" + save.year + "|" + promise.id));
    const promiser = findPerson(save, promise.fromId);
    const promised = findPerson(save, promise.toId);
    if (promiser === null || promised === null) {
      promise.state = "kept";
      continue;
    }
    const strength = getKeepStrength(save, promise.fromId, null);
    let result = "open";
    let text = "";
    if (promise.kind === "minutes") {
      const average = getSeasonMinutes(save, promise.toId);
      const wanted = promise.minutes === undefined ? 0 : promise.minutes;
      const team = save.teams.find(function (entry) { return entry.id === promised.person.teamId; });
      const rank = team === undefined ? 1 : save.playerDatabase.filter(function (entry) { return entry.teamId === team.id; }).sort(function (a, b) { return getPlayerValue(b) - getPlayerValue(a); }).findIndex(function (entry) { return entry.id === promise.toId; }) + 1;
      if (average >= wanted - config.MINUTES_SLACK) {
        result = "kept";
        text = "got " + average.toFixed(0) + " minutes a game";
      } else if (rank >= config.UNDERPERFORM_RANK && random() > strength) {
        result = "broken";
        text = "got " + average.toFixed(0) + " of the " + wanted + " minutes and did not earn more";
      } else {
        text = "got " + average.toFixed(0) + " of the " + wanted + " minutes";
      }
    } else {
      result = random() < 0.35 + 0.6 * strength ? "kept" : "broken";
    }
    if (result === "open" && save.year - promise.year >= config.PROMISE_LIFETIME_YEARS) {
      result = "broken";
      text += " (too long)";
    }
    if (result === "kept") {
      keepPromise(save, promise);
    } else if (result === "broken") {
      breakPromise(save, promise);
    } else {
      changeRelation(save, promise.fromId, promise.toId, -config.UNKEPT_RELATION_HIT);
    }
    done.push({ promise, result, text });
  }
  return done;
}

// ---- Bonds: loyalty bars and grudges (data/league/commandConfig.js) ----

function bondKey(fromId, toId) {
  return fromId + ">" + toId;
}

export function getBond(save, fromId, toId) {
  ensureStaff(save);
  if (save.bonds === undefined) {
    save.bonds = {};
  }
  return save.bonds[bondKey(fromId, toId)] || { loyalty: 0, grudge: 0, locked: { loyalty: false, grudge: false } };
}

function labelOf(table, fill) {
  let label = table[0][1];
  for (const [from, name] of table) {
    if (fill >= from) {
      label = name;
    }
  }
  return label;
}

export function describeLoyalty(fill) {
  return labelOf(config.LOYALTY_LABELS, fill);
}

export function describeGrudge(fill) {
  return labelOf(config.GRUDGE_LABELS, fill);
}

// How full a bar can get: the person's own loyalty trait for loyalty, the opposite for a grudge.
function getBarLimit(person, kind, bar) {
  const loyalty = ensureTraits(person, kind).loyalty;
  return bar === "loyalty" ? loyalty : 100 - loyalty;
}

function getSlots(person, kind, bar) {
  return Math.min(config.MAX_DYNAMIC_SLOTS, config.BASE_SLOTS + Math.floor(getBarLimit(person, kind, bar) / config.SLOT_STEP));
}

function getBondEntry(save, fromId, toId) {
  if (save.bonds === undefined) {
    save.bonds = {};
  }
  const key = bondKey(fromId, toId);
  if (save.bonds[key] === undefined) {
    save.bonds[key] = { loyalty: 0, grudge: 0, locked: { loyalty: false, grudge: false }, seasonsAtMax: { loyalty: 0, grudge: 0 }, raised: { loyalty: false, grudge: false } };
  }
  const entry = save.bonds[key];
  if (entry.locked === undefined) {
    entry.locked = { loyalty: false, grudge: false };
    entry.seasonsAtMax = { loyalty: 0, grudge: 0 };
    entry.raised = { loyalty: false, grudge: false };
  }
  return entry;
}

function ownBonds(save, fromId, bar) {
  return Object.keys(save.bonds || {}).filter(function (k) { return k.startsWith(fromId + ">"); }).map(function (k) { return save.bonds[k]; }).filter(function (entry) { return entry[bar] > 0; });
}

// Bars move with what happens. A locked bar stays (it does not move and does not use a dynamic slot). A bar that reaches LOCK_FILL locks, if the person has fewer than
// MAX_LOCKS locks of that kind; a sworn enemy (grudge) locks for good, and so does a bound friend. Dynamic bars are limited by the person's slots; the weakest is pushed out.
export function changeBar(save, fromId, toId, bar, amount) {
  const found = findPerson(save, fromId);
  if (found === null) {
    return;
  }
  const entry = getBondEntry(save, fromId, toId);
  if (entry.locked[bar]) {
    return;
  }
  const limit = entry.raised[bar] ? config.LOCK_FILL : getBarLimit(found.person, found.kind, bar);
  entry[bar] = Math.round(clamp(entry[bar] + amount, 0, limit));
  if (entry[bar] >= config.LOCK_FILL) {
    const locks = ownBonds(save, fromId, bar).filter(function (other) { return other.locked[bar]; }).length;
    if (locks < config.MAX_LOCKS) {
      entry.locked[bar] = true;
      return;
    }
  }
  const dynamic = ownBonds(save, fromId, bar).filter(function (other) { return !other.locked[bar]; });
  const slots = getSlots(found.person, found.kind, bar);
  if (dynamic.length > slots) {
    dynamic.sort(function (a, b) { return a[bar] - b[bar]; });
    for (const weak of dynamic.slice(0, dynamic.length - slots)) {
      weak[bar] = 0;
    }
  }
}

// A person with a low limit who stays at his limit for several seasons locks one level up: it takes 3 seasons at a limit of LOCK_FAST_FROM or more, 4 from LOCK_MID_FROM,
// 5 below; only MAX_CAP_LOCKS of these per person and kind. Called once a season.
export function tickBondSeasons(save) {
  for (const key of Object.keys(save.bonds || {})) {
    const fromId = Number(key.split(">")[0]);
    const found = findPerson(save, fromId);
    if (found === null) {
      continue;
    }
    const entry = getBondEntry(save, fromId, Number(key.split(">")[1]));
    for (const bar of ["loyalty", "grudge"]) {
      const limit = getBarLimit(found.person, found.kind, bar);
      if (entry.locked[bar] || limit >= config.LOCK_FILL) {
        continue;
      }
      if (entry[bar] >= limit && limit > 0) {
        entry.seasonsAtMax[bar]++;
      } else {
        entry.seasonsAtMax[bar] = 0;
      }
      const need = limit >= config.LOCK_FAST_FROM ? 3 : limit >= config.LOCK_MID_FROM ? 4 : 5;
      if (entry.seasonsAtMax[bar] >= need) {
        const capLocks = Object.keys(save.bonds).filter(function (k) { return k.startsWith(fromId + ">") && save.bonds[k].raised !== undefined && save.bonds[k].raised[bar] && save.bonds[k].locked[bar]; }).length;
        if (capLocks < config.MAX_CAP_LOCKS) {
          const labels = bar === "loyalty" ? config.LOYALTY_LABELS : config.GRUDGE_LABELS;
          const next = labels.find(function (label) { return label[0] > limit; });
          entry.raised[bar] = true;
          entry[bar] = next === undefined ? config.LOCK_FILL : next[0];
          entry.locked[bar] = true;
        }
      }
    }
  }
}

// The bond a person has with another, as labels: { loyalty, grudge } (for the screens).
export function getBondLabels(save, fromId, toId) {
  const bond = getBond(save, fromId, toId);
  const locked = bond.locked || {};
  return { loyalty: describeLoyalty(bond.loyalty) + (locked.loyalty ? " (locked)" : ""), grudge: describeGrudge(bond.grudge) + (locked.grudge ? " (locked)" : "") };
}

// The end of a season for a team's people: relationships move with what happened, and bars fill (people who get on and stay together) or drain.
// Pairs: owner-GM, owner-coach, GM-coach and the coach with his eight best players (both ways for the bars).
// The grudges of the games (data/match/moraleConfig.js), settled after every tournament and the Cup: a player who cares about winning keeps a grudge against whoever made him
// lose or go cold, teammates and opponents alike, weighted by the importance of the matches. The sums are cleared after they are used.
export function applyGrievances(save) {
  const fill = moraleConfig.GRIEVANCE_FILL;
  for (const [pair, weight] of Object.entries(save.season.grievances || {})) {
    const [victimId, sourceId] = pair.split(">").map(Number);
    const victim = findPerson(save, victimId);
    if (victim === null || weight < fill.minWeight) {
      continue;
    }
    const amount = Math.min(fill.max, weight * fill.perWeight * getCareScale(save, victim.person, victim.kind, "winning"));
    changeBar(save, victimId, sourceId, "grudge", amount);
    changeBar(save, victimId, sourceId, "loyalty", -amount / 2);
  }
  delete save.season.grievances;
}

export function runSeasonRelations(save) {
  ensureStaff(save);
  const points = save.season.points;
  const order = Object.keys(points).map(Number).sort(function (a, b) { return points[b] - points[a]; });
  const changes = [];
  for (const team of save.teams) {
    const chain = getChain(save, team.id);
    const rank = order.indexOf(team.id) + 1;
    const expected = save.season.expected === undefined ? rank : save.season.expected[team.id] === undefined ? rank : save.season.expected[team.id];
    const drift = rank < expected ? config.RELATION_DRIFT.success : rank > expected ? config.RELATION_DRIFT.failure : 0;
    const roster = save.playerDatabase.filter(function (player) { return player.teamId === team.id; }).sort(function (a, b) { return getPlayerValue(b) - getPlayerValue(a); }).slice(0, 8);
    const pairs = [[chain.owner, chain.gm, drift], [chain.owner, chain.coach, drift], [chain.gm, chain.coach, Math.round(drift / 2)]];
    for (const player of roster) {
      const minutes = getSeasonMinutes(save, player.id);
      const wanted = getEffectiveTrait(save, player, "player", "playingTime") / 100 * 28 + 8;
      pairs.push([chain.coach, player, minutes >= wanted ? config.RELATION_DRIFT.minutesOk : config.RELATION_DRIFT.minutesShort]);
      if (minutes < wanted) {
        changeBar(save, player.id, chain.coach.id, "grudge", config.GRUDGE_DRIVERS.benched);
      }
    }
    // The general morale (data/match/moraleConfig.js): everyone settles a little towards the middle, and moves with minutes and with the team's results.
    for (const player of save.playerDatabase.filter(function (entry) { return entry.teamId === team.id; })) {
      const minutes = getSeasonMinutes(save, player.id);
      const wanted = getEffectiveTrait(save, player, "player", "playingTime") / 100 * 28 + 8;
      let move = (50 - getMorale(player)) * moraleConfig.SEASON_MORALE.driftToMiddle;
      move += roster.includes(player) ? (minutes >= wanted ? moraleConfig.SEASON_MORALE.minutesOk : moraleConfig.SEASON_MORALE.minutesShort) * getCareScale(save, player, "player", "playingTime") : 0;
      move += (drift > 0 ? moraleConfig.SEASON_MORALE.teamSuccess : drift < 0 ? moraleConfig.SEASON_MORALE.teamFailure : 0) * getCareScale(save, player, "player", "winning");
      changeMorale(player, move);
    }
    for (const person of [chain.owner, chain.gm, chain.coach]) {
      changeMorale(person, (50 - getMorale(person)) * moraleConfig.SEASON_MORALE.driftToMiddle + (drift > 0 ? moraleConfig.SEASON_MORALE.teamSuccess : drift < 0 ? moraleConfig.SEASON_MORALE.teamFailure : 0));
    }
    for (const [a, b, amount] of pairs) {
      changeRelation(save, a.id, b.id, amount);
      const relation = getRelation(save, a.id, b.id);
      for (const [from, to] of [[a, b], [b, a]]) {
        if (relation > 10) {
          changeBar(save, from.id, to.id, "loyalty", config.LOYALTY_FILL_PER_SEASON);
          changeBar(save, from.id, to.id, "grudge", -config.BOND_DECAY);
        } else if (relation < -20) {
          changeBar(save, from.id, to.id, "grudge", config.GRUDGE_FILL_PER_SEASON);
          changeBar(save, from.id, to.id, "loyalty", -config.BOND_DECAY);
        }
      }
    }
    // The ones above judge the ones below: a bad relationship can end with a firing or a resignation, unless the team is winning for people who care about that.
    const good = rank <= config.GOOD_FINISH_RANK;
    const bad = rank >= config.BAD_FINISH_RANK;
    for (const [boss, person, kind] of [[chain.owner, chain.gm, "gm"], [chain.owner, chain.coach, "coach"], [chain.gm, chain.coach, "coach"]]) {
      const relation = getRelation(save, boss.id, person.id);
      if (relation >= 0) {
        continue;
      }
      const random = createSeededRandom(hashText("staff|" + save.year + "|" + team.id + "|" + boss.id + "|" + person.id));
      const decides = [["fires", boss, person], ["resigns", person, boss]];
      for (const [verb, who, other] of decides) {
        const found = findPerson(save, who.id);
        const traits = ensureTraits(who, found.kind);
        const bondOther = getBond(save, who.id, other.id).loyalty / 100;
        let pressure = -relation / 100 - config.BOND_KEEP_WEIGHT * bondOther;
        pressure -= good ? traits.winning / 100 * 0.6 : 0;
        // A rich owner can wait: his wealth is patience with a bad finish (data/league/wealthConfig.js).
        pressure -= found.kind === "owner" ? getWealth(who).patienceBonus / 100 : 0;
        pressure += bad ? traits.winning / 100 * 0.3 : 0;
        const chance = Math.max(0, pressure) * config.PRESSURE_SCALE;
        if (chance > config.PRESSURE_FLOOR && random() < chance) {
          changes.push({ teamId: team.id, verb, who: who.id, other: other.id, role: kind });
          if (verb === "fires") {
            changeBar(save, other.id, who.id, "grudge", config.GRUDGE_DRIVERS.fired);
          }
        }
      }
    }
  }
  tickBondSeasons(save);
  return applyHumanSeat(save, changes);
}

// The seat of the player (Ola, 24 Dec): a coach or GM seat is not hired away or resigned by the AI, and can be fired unless the game turns that off (save.canBeFired === false).
// A firing that stands is marked human: the market (runStaffMarket) sends him to look for a job.
function applyHumanSeat(save, changes) {
  const seat = save.seat;
  if (seat === undefined || (seat.kind !== "coach" && seat.kind !== "gm") || seat.teamIds.length === 0) {
    return changes;
  }
  const role = seat.kind;
  return changes.filter(function (change) {
    if (change.role !== role || !seat.teamIds.includes(change.teamId)) {
      return true;
    }
    if (change.verb !== "fires" || save.canBeFired === false) {
      return false;
    }
    change.human = true;
    return true;
  });
}

// Carries out the firings and resignations of runSeasonRelations. A coach who leaves stays in the league without a team (the pool for hiring); the team takes the
// best unemployed coach by reputation, or a new one. A GM is replaced by a new person. Returns what was done: [{ teamId, verb, role, leftId, cameId }].
export function applyStaffChanges(save, changes) {
  const done = [];
  const handled = new Set();
  for (const change of changes) {
    const leaving = change.verb === "fires" ? change.other : change.who;
    if (handled.has(leaving)) {
      continue;
    }
    handled.add(leaving);
    const team = save.teams.find(function (entry) { return entry.id === change.teamId; });
    if (change.role === "coach") {
      const old = save.coaches.find(function (entry) { return entry.id === leaving; });
      old.teamId = null;
      const pool = save.coaches.filter(function (entry) { return entry.teamId === null && entry.id !== old.id; }).map(function (entry) { return { coach: entry, fit: getHiringFit(save, team, entry) }; }).sort(function (a, b) { return b.fit - a.fit; });
      let next = pool.length > 0 ? pool[0].coach : undefined;
      if (next === undefined) {
        next = createCoach(nextId(save), team.id);
        save.coaches.push(next);
      }
      next.teamId = team.id;
      team.coachId = next.id;
      done.push({ teamId: team.id, verb: change.verb, role: "coach", leftId: old.id, cameId: next.id, year: save.year });
    } else {
      const old = save.staff.find(function (entry) { return entry.id === leaving; });
      const names = createName();
      const next = { id: nextId(save), role: "gm", teamId: team.id, firstName: names.firstName, lastName: names.lastName, region: names.region, age: 38 + Math.floor(Math.random() * 28), morale: 55 };
      save.staff.splice(save.staff.indexOf(old), 1, next);
      done.push({ teamId: team.id, verb: change.verb, role: "gm", leftId: old.id, cameId: next.id, year: save.year, leftName: getFullNameOf(old) });
    }
  }
  save.staffChanges = (save.staffChanges || []).concat(done);
  return done;
}

// How well a coach fits a team in the eyes of its GM (Ola, 24 Dec): not the best reputation, but the best fit. Four parts, each 0 to 1, with weights in commandConfig.HIRING:
// the team's type (the coach ranks the team's season tag among his likes), the owner's wishes (his traits against the coach's, weighted by the owner-GM relationship),
// the GM's own wishes for this kind of team (his traits against the coach's stats), and the GM's own relationship to the coach (relation and loyalty bar, minus grudge).
export function getHiringFit(save, team, coach) {
  const chain = getChain(save, team.id);
  const tag = save.season.modes === undefined ? undefined : save.season.modes[team.id];
  const mode = tag === undefined ? "middle" : (tag.current === undefined ? tag.mode : tag.current);
  const likes = getCoachLikes(coach);
  const place = likes.findIndex(function (entry) { return entry.mode === mode; });
  const typeFit = 1 - place / 3;
  const owner = ensureTraits(chain.owner, "owner");
  const gm = ensureTraits(chain.gm, "gm");
  const reputation = (coach.reputation === undefined ? 50 : coach.reputation) / 100;
  const stat = function (name) { return (coach[name] === undefined ? 55 : coach[name]) / 100; };
  const ownerWants = (owner.winning / 100 * reputation + owner.development / 100 * stat("development") + owner.financial / 100 * (1 - reputation)) / Math.max(0.1, owner.winning / 100 + owner.development / 100 + owner.financial / 100);
  const ownerWeight = (getRelation(save, chain.owner.id, chain.gm.id) + 100) / 200;
  const contender = mode === "contender";
  const gmWants = contender ? (stat("tactics") + stat("defense") + stat("offense")) / 3 * (0.5 + gm.winning / 100) / 1.5 + reputation * 0.2 : (stat("development") * (0.5 + gm.development / 100) + stat("fatigueManagement") * 0.3) / 1.8;
  const bond = getBond(save, chain.gm.id, coach.id);
  const knows = clamp((getRelation(save, chain.gm.id, coach.id) + 100) / 200 + bond.loyalty / 200 - bond.grudge / 200, 0, 1);
  const w = config.HIRING;
  return w.type * typeFit + w.owner * ownerWants * (0.5 + ownerWeight) / 1.5 + w.gm * clamp(gmWants, 0, 1) + w.relationship * knows;
}

function getFullNameOf(person) {
  return person.firstName + " " + person.lastName;
}

// The relationships a new league starts with (data/league/commandConfig.js BASELINE): owner-GM, owner-coach, GM-coach, coach-player and the teammates of every team.
export function createBaselineRelations(save) {
  ensureStaff(save);
  const random = createSeededRandom(hashText("baseline|" + save.year));
  const normal = function () { return Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random()); };
  const base = config.BASELINE;
  const similar = function (a, aKind, b, bKind) {
    const ta = ensureTraits(a, aKind);
    const tb = ensureTraits(b, bKind);
    const close = 1 - (Math.abs(ta.winning - tb.winning) + Math.abs(ta.loyalty - tb.loyalty)) / 100;
    return (close - 0.5) * 2 * base.TRAIT_SWING;
  };
  const put = function (a, aKind, b, bKind, spec, extra) {
    const value = Math.round(clamp(spec.mean + normal() * spec.sd + similar(a, aKind, b, bKind) + (extra || 0), -100, 100));
    if (Math.abs(value) < base.MIN_STORED) {
      return;
    }
    save.relations[relationKey(a.id, b.id)] = value;
    if (value >= base.BAR_UP) {
      for (const [from, to] of [[a, b], [b, a]]) {
        changeBar(save, from.id, to.id, "loyalty", base.BAR_START);
      }
    } else if (value <= -base.BAR_UP) {
      for (const [from, to] of [[a, b], [b, a]]) {
        changeBar(save, from.id, to.id, "grudge", base.BAR_START);
      }
    }
  };
  for (const team of save.teams) {
    const chain = getChain(save, team.id);
    put(chain.owner, "owner", chain.gm, "gm", base.ownerGm);
    put(chain.owner, "owner", chain.coach, "coach", base.ownerCoach);
    put(chain.gm, "gm", chain.coach, "coach", base.gmCoach);
    const roster = save.playerDatabase.filter(function (player) { return player.teamId === team.id; }).sort(function (a, b) { return getPlayerValue(b) - getPlayerValue(a); });
    roster.forEach(function (player, index) {
      // A player who lives for minutes feels his place on the roster strongly, one who does not hardly at all (Ola, 24 Dec).
      put(chain.coach, "coach", player, "player", base.coachPlayer, (0.5 - index / Math.max(1, roster.length - 1)) * 2 * base.coachPlayer.rankSwing * getCareScale(save, player, "player", "playingTime"));
    });
    for (let i = 0; i < roster.length; i++) {
      for (let j = i + 1; j < roster.length; j++) {
        put(roster[i], "player", roster[j], "player", base.teammates);
      }
    }
  }
}
