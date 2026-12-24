import * as config from "../../data/league/marketConfig.js";
import * as contract from "../../data/league/contractConfig.js";
import { ROSTER_SIZE } from "../../data/league/teamConfig.js";
import { getPlayerValue, getPlayerPotential } from "./value.js";
import { getAskedSalary, getContractYears, getPayroll } from "./contracts.js";
import { ensureTraits, drawWealth, getWealth } from "./personality.js";
import { ensureStaff, getChain, getRelation, getBond, getEffectiveTrait, getCareScale, getHiringFit, getMorale, nextId, makePromise, changeRelation, changeMorale } from "./command.js";
import { getCoachLikes } from "./seasonMode.js";
import { createName } from "../generation/nameGenerator.js";
import { createCoach } from "../generation/coachGenerator.js";
import { clamp } from "../shared/utils.js";
import * as config_modes from "../../data/league/modeConfig.js";

// The markets of the offseason (data/league/marketConfig.js, docs/planned/league.md): owners, staff and players, each in rounds with a limit of offers per team per round.

export function rosterOf(players, teamId) {
  return players.filter(function (player) { return player.teamId === teamId; });
}

export function sign(player, team, salary, years) {
  player.teamId = team.id;
  player.contract = { salary: salary, years: years };
}

// Minutes a game for a place on the roster (0 is the best player).
export function getRankMinutes(index) {
  return config.MINUTES_BY_RANK[Math.min(index, config.MINUTES_BY_RANK.length - 1)];
}

function getRosterPlace(save, player) {
  return rosterOf(save.playerDatabase, player.teamId).filter(function (other) { return getPlayerValue(other) > getPlayerValue(player); }).length;
}

// The open contract promise of a player, if he has one.
function findContractPromise(save, playerId) {
  return save.promises.find(function (entry) { return entry.state === "open" && entry.kind === "minutes" && entry.contract === true && entry.toId === playerId; });
}

function setMinutesTerm(save, player, minutes) {
  player.contract.minutes = minutes;
  const open = findContractPromise(save, player.id);
  const chain = getChain(save, player.teamId);
  const text = minutes + " minutes a game (contract)";
  if (open !== undefined) {
    open.minutes = minutes;
    open.terms = text;
  } else if (chain.gm !== undefined && minutes >= config.CONTRACT_PROMISE_FROM && getEffectiveTrait(save, player, "player", "playingTime") >= config.CONTRACT_MINUTES_CARE) {
    // The contract is the GM's: he promises the minutes and the coach, who gives them, is the one asked to keep it (getMinuteBoosts).
    makePromise(save, chain.gm.id, player.id, "minutes", text, { minutes: minutes, contract: true });
  }
}

// Sets the minutes term of everyone who has none (new signings, draftees, a new league) and renegotiates the rest after free agency: where his place now gives much more or less
// than the term, the term is rewritten to what the place gives. A player who cares takes a cut hard.
export function settleContractMinutes(save, report) {
  ensureStaff(save);
  report.renegotiated = report.renegotiated || [];
  for (const team of save.teams) {
    const chain = getChain(save, team.id);
    for (const player of rosterOf(save.playerDatabase, team.id)) {
      if (player.contract === undefined) {
        continue;
      }
      const place = getRosterPlace(save, player);
      const now = getRankMinutes(place);
      const term = player.contract.minutes;
      if (term === undefined) {
        setMinutesTerm(save, player, now);
        continue;
      }
      const diff = now - term;
      if (Math.abs(diff) < config.RENEGOTIATE_SLACK) {
        continue;
      }
      const care = getCareScale(save, player, "player", "playingTime");
      // The GM renegotiates (he brought in the competition); the coach, who gives the minutes, takes part of it.
      if (chain.gm !== undefined && chain.coach !== undefined) {
        if (diff < 0) {
          const hit = Math.round(config.RENEGOTIATE_RELATION_HIT * care * -diff / 10);
          changeRelation(save, player.id, chain.gm.id, -hit);
          changeRelation(save, player.id, chain.coach.id, -Math.round(hit * config.RENEGOTIATE_COACH_SHARE));
          changeMorale(player, -Math.round(config.RENEGOTIATE_MORALE_HIT * care * -diff / 10));
        } else {
          changeRelation(save, player.id, chain.gm.id, Math.round(config.RENEGOTIATE_RELATION_GAIN * care));
        }
      }
      report.renegotiated.push({ playerId: player.id, teamId: team.id, from: term, to: now });
      setMinutesTerm(save, player, now);
    }
  }
}

// What a team wants a player for: his value, a bonus for a position it is short of, and age by the team's lean (veteran teams like older players).
// How a player fits the style of the team in the eyes of whoever recruits (Ola, 24 Dec): the GM wants what his team type needs (the young for a team that builds, veterans for one that
// retools, the best for one that contends) and the coach pushes his own wish the same way the owner pushes the GM: weighted by the relationship between the two. Used by
// the draft, free agency and (through wish) the offers of the markets. Returns points on the value scale.
export function getRecruitBonus(save, team, player) {
  if (save === undefined || save.season === undefined || save.season.modes === undefined || save.season.modes[team.id] === undefined) {
    return 0;
  }
  const tag = save.season.modes[team.id];
  const chain = getChain(save, team.id);
  const gmStyle = config_modes.MODES.find(function (mode) { return mode.id === (tag.current === undefined ? tag.mode : tag.current); }).favours;
  const coachStyle = config_modes.MODES.find(function (mode) { return mode.id === getCoachLikes(chain.coach)[0].mode; }).favours;
  const weight = (getRelation(save, chain.gm.id, chain.coach.id) + 100) / 200;
  const fits = function (favours) {
    if (favours === "young") {
      return clamp((player.peakAge - player.age) / 4, -1, 1) * 3 + (getPlayerPotential(player) - getPlayerValue(player)) * 0.1;
    }
    if (favours === "vets") {
      return clamp((player.age - player.peakAge) / 4, -1, 1) * 3;
    }
    if (favours === "top") {
      return (getPlayerValue(player) - 60) * 0.15;
    }
    return 0;
  };
  return config.RECRUIT_OWN_WEIGHT * fits(gmStyle) + config.RECRUIT_COACH_WEIGHT * weight * fits(coachStyle);
}

export function wish(team, player, roster, save) {
  const count = roster.filter(function (other) { return other.positions[0] === player.positions[0]; }).length;
  const need = count < 2 ? contract.POSITION_NEED_BONUS : count > 3 ? -contract.POSITION_NEED_BONUS : 0;
  const lean = team.startDials === undefined ? 0 : team.startDials.ageLean;
  return getPlayerValue(player) + need + contract.AGE_LEAN_WEIGHT * lean * (player.age - 26) + getRecruitBonus(save, team, player);
}

function rankOf(save, teamId) {
  const order = save.teams.map(function (team) { return team.id; }).sort(function (a, b) { return save.season.points[b] - save.season.points[a]; });
  return order.indexOf(teamId) + 1;
}

function newPerson(save, role) {
  const names = createName();
  return { wealth: role === "owner" ? drawWealth() : undefined, id: nextId(save), role: role, teamId: null, firstName: names.firstName, lastName: names.lastName, region: names.region, age: 38 + Math.floor(Math.random() * 28), morale: 55 };
}

// ---- Owners' reverse free agency ----------------------------------------------------------------------------------------------------------------------------------

function getSellChance(save, team, owner) {
  const traits = ensureTraits(owner, "owner");
  const rank = rankOf(save, team.id);
  let chance = config.SELL_BASE + config.SELL_LOW_MORALE * Math.max(0, 50 - getMorale(owner)) / 50 + config.SELL_FINANCIAL * traits.financial / 100 + config.SELL_IMPATIENT * (1 - traits.patience / 100);
  chance += rank >= config.BAD_FINISH_RANK ? config.SELL_BAD_FINISH : 0;
  return clamp(chance * getWealth(owner).sellMult, 0, 0.6);
}

function getBuyerScore(save, owner, team, random) {
  const traits = ensureTraits(owner, "owner");
  const rank = rankOf(save, team.id);
  const young = save.playerDatabase.filter(function (player) { return player.teamId === team.id && player.age < player.peakAge - 2; }).length;
  return traits.winning / 100 * (17 - rank) / 16 + traits.development / 100 * Math.min(1, young / 4) + traits.financial / 100 * (rank / 16) * 0.5 + getWealth(owner).buyBonus * (17 - rank) / 16 + random() * 0.2;
}

export function runOwnerMarket(save, report, random) {
  ensureStaff(save);
  if (save.ownerPool === undefined) {
    save.ownerPool = [];
  }
  while (save.ownerPool.length < config.OWNER_POOL_SIZE) {
    save.ownerPool.push(newPerson(save, "owner"));
  }
  report.ownerSales = [];
  const forSale = new Set();
  for (const team of save.teams) {
    const owner = getChain(save, team.id).owner;
    const seed = random();
    if (seed < getSellChance(save, team, owner)) {
      forSale.add(team.id);
    }
  }
  for (let round = 1; round <= config.OWNER_ROUNDS && forSale.size > 0; round++) {
    // Each free owner makes one offer per round (the best fit among the teams for sale); a team takes the best offer it got, one per team per round.
    const offers = new Map();
    for (const buyer of save.ownerPool) {
      let best = null;
      for (const teamId of forSale) {
        const score = getBuyerScore(save, buyer, save.teams.find(function (team) { return team.id === teamId; }), random);
        if (best === null || score > best.score) {
          best = { teamId: teamId, score: score };
        }
      }
      if (best !== null && (!offers.has(best.teamId) || offers.get(best.teamId).score < best.score)) {
        offers.set(best.teamId, { buyer: buyer, score: best.score });
      }
    }
    for (const [teamId, offer] of offers) {
      const seller = getChain(save, teamId).owner;
      save.staff.splice(save.staff.indexOf(seller), 1);
      seller.teamId = null;
      save.ownerPool.splice(save.ownerPool.indexOf(offer.buyer), 1);
      offer.buyer.teamId = teamId;
      save.staff.push(offer.buyer);
      save.ownerPool.push(seller);
      forSale.delete(teamId);
      report.ownerSales.push({ round: round, teamId: teamId, soldId: seller.id, boughtId: offer.buyer.id });
    }
  }
}

// ---- Staffing free agency ------------------------------------------------------------------------------------------------------------------------------------------

// How a GM fits a team in the eyes of its owner: the traits the owner values, weighted by the relationship he has to the candidate.
function getGmFit(save, team, gm) {
  const owner = getChain(save, team.id).owner;
  const o = ensureTraits(owner, "owner");
  const g = ensureTraits(gm, "gm");
  const wants = (o.winning * g.winning + o.financial * g.negotiation + o.development * g.development + o.patience * g.patience) / (100 * (o.winning + o.financial + o.development + o.patience) / 100) / 100;
  const knows = (getRelation(save, owner.id, gm.id) + 100) / 200;
  return 0.7 * clamp(wants, 0, 1) + 0.3 * knows;
}

// How a candidate sees a team that offers: the team's finish against what he cares about, and what he thinks of the one who hires him.
function getCandidateScore(save, candidate, kind, team, hirer, random) {
  const traits = ensureTraits(candidate, kind);
  const rank = rankOf(save, team.id);
  const bond = getBond(save, candidate.id, hirer.id);
  return traits.winning / 100 * (17 - rank) / 16 + (getRelation(save, candidate.id, hirer.id) + 100) / 200 * 0.3 + bond.loyalty / 400 - bond.grudge / 200 + random() * 0.2;
}

function makeSeat(save, role, teamId) {
  const person = newPerson(save, role);
  person.teamId = teamId;
  save.staff.push(person);
  return person;
}

// Carries out the firings and resignations decided after the Cup (save.pendingStaffChanges), then fills the empty seats in rounds. Returns the staff report.
export function runStaffMarket(save, report, random) {
  ensureStaff(save);
  const changes = save.pendingStaffChanges || [];
  save.pendingStaffChanges = [];
  const done = [];
  const vacancies = [];
  const handled = new Set();
  for (const change of changes) {
    const leaving = change.verb === "fires" ? change.other : change.who;
    if (handled.has(leaving)) {
      continue;
    }
    handled.add(leaving);
    if (change.human === true) {
      // The player is fired: he leaves the seat and looks for a job (getJobOffers, takeJob).
      save.seat.jobless = true;
      save.seat.personId = leaving;
      save.seat.firedFrom = change.teamId;
      save.seat.teamIds = [];
    }
    if (change.role === "coach") {
      const old = save.coaches.find(function (entry) { return entry.id === leaving; });
      if (old !== undefined) {
        old.teamId = null;
        vacancies.push({ teamId: change.teamId, role: "coach", leftId: old.id, verb: change.verb });
      }
    } else {
      const old = save.staff.find(function (entry) { return entry.id === leaving; });
      if (old !== undefined) {
        old.teamId = null;
        vacancies.push({ teamId: change.teamId, role: "gm", leftId: old.id, verb: change.verb, leftName: old.firstName + " " + old.lastName });
      }
    }
  }
  // A seat that is empty for any other reason is a vacancy too.
  for (const team of save.teams) {
    const chain = getChain(save, team.id);
    if (chain.gm === undefined || chain.gm.teamId !== team.id) {
      if (!vacancies.some(function (v) { return v.teamId === team.id && v.role === "gm"; })) {
        vacancies.push({ teamId: team.id, role: "gm", leftId: null, verb: "leaves" });
      }
    }
    if (chain.coach === undefined || chain.coach.teamId !== team.id) {
      if (!vacancies.some(function (v) { return v.teamId === team.id && v.role === "coach"; })) {
        vacancies.push({ teamId: team.id, role: "coach", leftId: null, verb: "leaves" });
      }
    }
  }
  const mine = save.seat && save.seat.jobless ? save.seat.personId : null;
  const gmPool = function () { return save.staff.filter(function (entry) { return entry.role === "gm" && entry.teamId === null && entry.id !== mine; }); };
  const coachPool = function () { return save.coaches.filter(function (entry) { return entry.teamId === null && entry.id !== mine; }); };
  for (const role of ["gm", "coach"]) {
    const seats = vacancies.filter(function (v) { return v.role === role; }).length;
    while ((role === "gm" ? gmPool() : coachPool()).length < seats + config.STAFF_POOL_EXTRA) {
      if (role === "gm") {
        save.staff.push(newPerson(save, "gm"));
      } else {
        save.coaches.push(createCoach(nextId(save), null));
      }
    }
  }
  // A GM is hired first (the GM then picks the coach, so the coach seats wait for the GM of the team).
  for (const role of ["gm", "coach"]) {
    const open = vacancies.filter(function (v) { return v.role === role; });
    for (let round = 1; round <= config.STAFF_ROUNDS && open.some(function (v) { return !v.cameId; }); round++) {
      const offers = new Map();
      for (const vacancy of open) {
        if (vacancy.cameId) {
          continue;
        }
        const team = save.teams.find(function (entry) { return entry.id === vacancy.teamId; });
        const chain = getChain(save, team.id);
        const hirer = role === "gm" ? chain.owner : chain.gm;
        const pool = role === "gm" ? gmPool() : coachPool();
        const ranked = pool.filter(function (candidate) { return candidate.id !== vacancy.leftId; }).map(function (candidate) { return { candidate: candidate, fit: role === "gm" ? getGmFit(save, team, candidate) : getHiringFit(save, team, candidate) }; }).sort(function (a, b) { return b.fit - a.fit; }).slice(0, config.STAFF_OFFERS_PER_ROUND);
        for (const entry of ranked) {
          if (!offers.has(entry.candidate.id)) {
            offers.set(entry.candidate.id, []);
          }
          offers.get(entry.candidate.id).push({ vacancy: vacancy, team: team, hirer: hirer });
        }
      }
      for (const [candidateId, list] of offers) {
        const candidate = (role === "gm" ? save.staff : save.coaches).find(function (entry) { return entry.id === candidateId; });
        if (candidate.teamId !== null) {
          continue;
        }
        const open2 = list.filter(function (offer) { return !offer.vacancy.cameId; });
        if (open2.length === 0) {
          continue;
        }
        open2.sort(function (a, b) { return getCandidateScore(save, candidate, role, b.team, b.hirer, random) - getCandidateScore(save, candidate, role, a.team, a.hirer, random); });
        const pick = open2[0];
        candidate.teamId = pick.team.id;
        if (role === "coach") {
          pick.team.coachId = candidate.id;
        }
        pick.vacancy.cameId = candidate.id;
      }
    }
    // Whatever is left after the rounds: a new person (the market always has someone).
    for (const vacancy of open) {
      if (!vacancy.cameId) {
        const person = role === "gm" ? makeSeat(save, "gm", vacancy.teamId) : createCoach(nextId(save), vacancy.teamId);
        if (role === "coach") {
          save.coaches.push(person);
          save.teams.find(function (entry) { return entry.id === vacancy.teamId; }).coachId = person.id;
        }
        vacancy.cameId = person.id;
      }
    }
  }
  for (const vacancy of vacancies) {
    done.push({ teamId: vacancy.teamId, verb: vacancy.verb, role: vacancy.role, leftId: vacancy.leftId, cameId: vacancy.cameId, year: save.year, leftName: vacancy.leftName });
  }
  save.staffChanges = (save.staffChanges || []).concat(done);
  save.staffReport = done;
  report.staff = done.length;
  report.staffDone = done;
  return done;
}

// ---- Player free agency in rounds --------------------------------------------------------------------------------------------------------------------------------

// What a free agent makes of an offer: money by his financial care, the team's finish by his winning care, a spot in the rotation by his playing time care.
function getOfferScore(save, player, offer, roster, random) {
  const money = getEffectiveTrait(save, player, "player", "financial") / 100 * (offer.salary / contract.SALARY_MAX);
  const winning = getEffectiveTrait(save, player, "player", "winning") / 100 * (17 - rankOf(save, offer.team.id)) / 16;
  const better = roster.filter(function (other) { return getPlayerValue(other) > getPlayerValue(player); }).length;
  const care = getEffectiveTrait(save, player, "player", "playingTime");
  const time = care / 100 * Math.min(1, getRankMinutes(better) / (care / 100 * 28 + 8));
  // Loyalty (Ola, 24 Dec): a player with a high loyalty trait weighs the ties he has to the people at the team: loyalty bars and relations to its owner, GM, coach and players, grudges against.
  const chain = getChain(save, offer.team.id);
  const ties = [chain.owner, chain.gm, chain.coach].concat(roster).filter(function (other) { return other !== undefined && other.id !== player.id; }).map(function (other) {
    const bond = getBond(save, player.id, other.id);
    return bond.loyalty / 100 - bond.grudge / 100 + getRelation(save, player.id, other.id) / 400;
  }).sort(function (a, b) { return Math.abs(b) - Math.abs(a); }).slice(0, config.LOYALTY_TIES_LOOK);
  const tie = ties.reduce(function (sum, value) { return sum + value; }, 0);
  const loyalty = ensureTraits(player, "player").loyalty / 100 * tie * config.LOYALTY_TIES_WEIGHT;
  return money * 1.5 + winning + time + loyalty + random() * 0.15;
}

export function runPlayerMarket(save, report, random) {
  const players = save.playerDatabase;
  report.signed = report.signed || [];
  report.rounds = 0;
  const seatId = save.seat && save.seat.kind === "player" ? save.seat.playerId : null;
  save.seatOffers = [];
  for (let round = 1; round <= config.PLAYER_ROUNDS; round++) {
    const needy = save.teams.filter(function (team) { return rosterOf(players, team.id).length < ROSTER_SIZE; });
    if (needy.length === 0) {
      break;
    }
    report.rounds = round;
    const offers = new Map();
    const order = needy.slice().sort(function (a, b) { return save.season.points[a.id] - save.season.points[b.id]; });
    for (const team of order) {
      const roster = rosterOf(players, team.id);
      const room = contract.SALARY_CAP - getPayroll(players, team.id);
      const spots = ROSTER_SIZE - roster.length;
      const candidates = [];
      for (const player of players) {
        if (player.teamId !== null) {
          continue;
        }
        const ask = getAskedSalary(player, random);
        if (ask > room && ask > contract.SALARY_MIN) {
          continue;
        }
        candidates.push({ player: player, ask: ask, score: wish(team, player, roster, save) - (ask / contract.SALARY_MAX) * 8 + random() });
      }
      candidates.sort(function (a, b) { return b.score - a.score; });
      for (const entry of candidates.slice(0, Math.min(config.PLAYER_OFFERS_PER_ROUND, Math.max(spots, 1)))) {
        if (!offers.has(entry.player.id)) {
          offers.set(entry.player.id, []);
        }
        const offer = { team: team, salary: entry.ask, years: getContractYears(entry.player.age, random) };
        offers.get(entry.player.id).push(offer);
        if (entry.player.id === seatId) {
          save.seatOffers.push({ year: save.year, round: round, teamId: team.id, salary: offer.salary, years: offer.years, taken: false });
        }
      }
    }
    for (const [playerId, list] of offers) {
      const player = players.find(function (entry) { return entry.id === playerId; });
      if (player.teamId !== null) {
        continue;
      }
      const open = list.filter(function (offer) { return rosterOf(players, offer.team.id).length < ROSTER_SIZE; });
      if (open.length === 0) {
        continue;
      }
      open.sort(function (a, b) { return getOfferScore(save, player, b, rosterOf(players, b.team.id), random) - getOfferScore(save, player, a, rosterOf(players, a.team.id), random); });
      const pick = open[0];
      sign(player, pick.team, pick.salary, pick.years);
      setMinutesTerm(save, player, getRankMinutes(getRosterPlace(save, player)));
      report.signed.push({ playerId: player.id, teamId: pick.team.id, salary: pick.salary, round: round });
      if (playerId === seatId) {
        const record = save.seatOffers.find(function (entry) { return entry.round === round && entry.teamId === pick.team.id; });
        if (record !== undefined) {
          record.taken = true;
        }
      }
    }
  }
  // After the rounds: the teams still short take the cheapest players at the minimum.
  for (const team of save.teams) {
    while (rosterOf(players, team.id).length < ROSTER_SIZE) {
      const cheapest = players.filter(function (player) { return player.teamId === null; }).sort(function (a, b) { return getPlayerValue(a) - getPlayerValue(b); })[0];
      if (cheapest === undefined) {
        break;
      }
      sign(cheapest, team, contract.SALARY_MIN, getContractYears(cheapest.age, random));
      report.signed.push({ playerId: cheapest.id, teamId: team.id, salary: contract.SALARY_MIN, round: config.PLAYER_ROUNDS + 1 });
    }
  }
}

// ---- A fired player looks for a job -------------------------------------------------------------------------------------------------------------------

// The offers of the teams for the player without a job: the JOB_OFFERS teams that fit him best (the same fit as an AI hire), but not the one that fired him.
export function getJobOffers(save) {
  const seat = save.seat;
  const person = seat.kind === "coach" ? save.coaches.find(function (entry) { return entry.id === seat.personId; }) : save.staff.find(function (entry) { return entry.id === seat.personId; });
  if (person === undefined) {
    return [];
  }
  return save.teams.filter(function (team) { return team.id !== seat.firedFrom; }).map(function (team) {
    return { teamId: team.id, fit: seat.kind === "coach" ? getHiringFit(save, team, person) : getGmFit(save, team, person) };
  }).sort(function (a, b) { return b.fit - a.fit; }).slice(0, config.JOB_OFFERS);
}

// Takes a job: the one who has the seat now (the AI's coach or GM) is let go and the player is in his place.
export function takeJob(save, teamId) {
  const seat = save.seat;
  const team = save.teams.find(function (entry) { return entry.id === teamId; });
  if (seat.kind === "coach") {
    const me = save.coaches.find(function (entry) { return entry.id === seat.personId; });
    const old = save.coaches.find(function (entry) { return entry.id === team.coachId; });
    if (old !== undefined) {
      old.teamId = null;
    }
    me.teamId = team.id;
    team.coachId = me.id;
  } else {
    const me = save.staff.find(function (entry) { return entry.id === seat.personId; });
    const old = save.staff.find(function (entry) { return entry.role === "gm" && entry.teamId === team.id; });
    if (old !== undefined) {
      old.teamId = null;
    }
    me.teamId = team.id;
  }
  seat.teamIds = [team.id];
  seat.jobless = false;
  delete seat.firedFrom;
}
