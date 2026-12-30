import { createBaselineRelations, ensureStaff, getChain } from "../league/command.js";
import { assignSeasonModes } from "../league/seasonMode.js";
import { settleContractMinutes } from "../league/market.js";
import { copyPlayer, createStartPlayer, placeOnTeam, runAcademyPicks, getAcademyChance, getFreeAgentOffers, getPlacedContract } from "../league/startPlayer.js";
import { ensureTraits, getWealth } from "../league/personality.js";
import { getPool, getSpent, getStepCost, getStatCost, getCardCost, setStat, fitToPool, setCeiling, setAging, randomizePotential } from "../league/pointBuy.js";
import { basketballAttributes, MIN_RATING, MAX_RATING } from "../../data/player/playerConfig.js";
import { playtypes, playtypeIds } from "../../data/player/playtypes.js";
import { defensiveCards, defensiveCardIds, DEFENSIVE_SLOTS } from "../../data/player/defensiveCards.js";
import { LOADOUT_SLOTS } from "../../data/player/loadoutConfig.js";
import { generateLeague } from "../generation/teamGenerator.js";
import { getTeamProfiles, getPlayerStrength } from "../generation/teamProfile.js";
import { getKits } from "../generation/kit.js";
import { getCoachLook } from "../generation/look.js";
import { createCoachElement } from "../shared/coachAvatar.js";
import { saveGame, findEmptySlot, listSaves } from "../shared/storage.js";
import { makePreseasonRankings } from "../media/rankings.js";
import { SEATS } from "../../data/league/seatConfig.js";
import { MODES } from "../../data/league/modeConfig.js";
import * as start from "../../data/league/startConfig.js";
import { AGING_CURVES, CEILING_COST_SHARE } from "../../data/league/pointBuyConfig.js";
import { LEAGUE_NAME } from "../../data/league/leagueNameConfig.js";
import { getPayroll } from "../league/contracts.js";
import { getPlayerValue, getPlayerPotential } from "../league/value.js";
import { SALARY_CAP } from "../../data/league/contractConfig.js";
import { createSeason } from "../season/season.js";
import { createSeededRandom, hashText } from "../shared/seeded.js";
import { getShortName as getName, getFullName } from "../shared/names.js";
import { createFans } from "../media/fans.js";
import { createName } from "../generation/nameGenerator.js";

// The page between "New game" and the home page (Ola, 24 Dec): the mode first, then the league (a new one, or the world of a save), then for a team seat the team and its preview,
// for a player the creation of the player and where he starts, for a journalist where he writes. Nothing is saved until Start.

const wizard = document.getElementById("wizard");
const stepList = document.getElementById("wizard-steps");
const nextButton = document.getElementById("next-button");
const backButton = document.getElementById("back-button");
const message = document.getElementById("league-message");
document.getElementById("league-title").textContent = "New " + LEAGUE_NAME;

const state = {
  step: "mode", seat: null, source: "new", save: null, profiles: null, teamIds: [],
  spec: { firstName: "", lastName: "", position: "pg", age: 19, talent: "typical", start: "draft" },
  player: null, seed: Date.now(), academyIds: [], picks: null, level: "middle", offers: [], offerIndex: null, placeTeamId: null,
  journalist: { firstName: "", lastName: "", paperId: null }, canBeFired: true,
  playerKind: "create", copy: { slot: null, teamId: null, playerId: null }, existing: { source: null, teamId: null, playerId: null, prospects: [] },
};

const STEP_LABELS = { copy: "Copy a player", kind: "New or existing", existing: "Pick a player", mode: "Mode", world: "League", team: "Team", preview: "Team preview", create: "Your player", start: "Where you start", journal: "Where you write" };

function make(tag, className, text) {
  const element = document.createElement(tag);
  if (className) {
    element.className = className;
  }
  if (text !== undefined) {
    element.textContent = text;
  }
  return element;
}

function getSteps() {
  if (state.seat === null) {
    return ["mode"];
  }
  if (state.seat.id === "player") {
    if (state.playerKind === "existing") {
      return ["mode", "world", "kind", "existing"];
    }
    if (state.playerKind === "copy") {
      return ["mode", "world", "kind", "copy", "start"];
    }
    return ["mode", "world", "kind", "create", "start"];
  }
  if (state.seat.id === "journalist") {
    return ["mode", "world", "journal"];
  }
  return state.seat.id === "sandbox" ? ["mode", "world", "team"] : ["mode", "world", "team", "preview"];
}

// ---- The world -------------------------------------------------------------------------------------------------------------------------------------------------

function buildWorld(league) {
  const world = {
    teams: league.teams, playerDatabase: league.players, coaches: league.coaches, commentators: league.commentators, referees: league.referees,
    papers: league.papers, journalists: league.journalists, leagueName: LEAGUE_NAME, year: 1, season: createSeason(1, league.teams.map(function (team) { return team.id; })),
    history: [], retired: [], createdAt: Date.now(),
  };
  makePreseasonRankings(world);
  createBaselineRelations(world);
  settleContractMinutes(world, {});
  assignSeasonModes(world);
  world.fans = createFans(world);
  return world;
}

function useWorld(world) {
  state.save = world;
  ensureStaff(world);
  state.profiles = getTeamProfiles(world.teams, world.playerDatabase);
  state.teamIds = [];
  state.player = null;
  state.existing = { source: null, teamId: null, playerId: null, prospects: [] };
  state.picks = null;
  state.offers = [];
  state.offerIndex = null;
}

// A league is made under a seed: Math.random is swapped for a seeded one while it is generated, so the same seed makes the same league (the seed is kept in the save as startSeed).
function makeSeededWorld(seed) {
  const original = Math.random;
  Math.random = createSeededRandom(hashText("world|" + seed));
  try {
    const world = buildWorld(generateLeague());
    world.startSeed = seed;
    return world;
  } finally {
    Math.random = original;
  }
}

function drawNewLeague(seed) {
  state.source = "new";
  state.worldSeed = seed === undefined ? Math.floor(Math.random() * 900000) + 100000 : seed;
  useWorld(makeSeededWorld(state.worldSeed));
}

// The world of a save: the same teams, players, staff and history, a new seat.
function useSaveWorld(slot, asStarted) {
  const found = listSaves().find(function (entry) { return entry.slot === slot; });
  if (asStarted && found.save.startSeed !== undefined) {
    // As it started: the same seed makes the same league again, before any game was played.
    state.source = slot;
    state.sourceMode = "started";
    state.worldSeed = found.save.startSeed;
    useWorld(makeSeededWorld(found.save.startSeed));
    return;
  }
  const world = JSON.parse(JSON.stringify(found.save));
  delete world.seat;
  delete world.seatOffers;
  world.createdAt = Date.now();
  if (world.season) {
    world.season.pending = null;
    delete world.season.live;
  }
  state.source = slot;
  state.sourceMode = "now";
  useWorld(world);
}

// ---- Steps ---------------------------------------------------------------------------------------------------------------------------------------------------

function card(title, text, on, onClick) {
  const button = make("button", "wizard-card" + (on ? " wizard-card--on" : ""));
  button.type = "button";
  button.append(make("span", "wizard-card__title", title));
  if (text) {
    button.append(make("span", "wizard-card__text", text));
  }
  button.addEventListener("click", onClick);
  return button;
}

function drawMode(panel) {
  panel.append(make("h2", "", "How do you want to play?"));
  const cards = make("div", "wizard-cards");
  for (const seat of SEATS) {
    cards.append(card(seat.label, seat.text, state.seat === seat, function () {
      state.seat = seat;
      state.teamIds = [];
      draw();
    }));
  }
  panel.append(cards);
}

function drawWorld(panel) {
  panel.append(make("h2", "", "Which league?"));
  const cards = make("div", "wizard-cards");
  cards.append(card("A new league", "Drawn now: 16 teams, their staff, the players and the papers.", state.source === "new", function () {
    if (state.source !== "new") {
      drawNewLeague();
    }
    draw();
  }));
  for (const entry of listSaves()) {
    const save = entry.save;
    const label = (save.leagueName || "League") + ", year " + save.year;
    const base = "Save slot " + entry.slot + " (" + (save.seat ? save.seat.kind : "no seat") + "): ";
    cards.append(card(label + ", as it stands now", base + "the same teams, players, staff and history, with a new seat.", state.source === entry.slot && state.sourceMode !== "started", function () {
      useSaveWorld(entry.slot, false);
      draw();
    }));
    if (save.startSeed !== undefined) {
      cards.append(card(label + ", as it started", base + "the league as it was drawn, before year 1 (seed " + save.startSeed + ").", state.source === entry.slot && state.sourceMode === "started", function () {
        useSaveWorld(entry.slot, true);
        draw();
      }));
    }
  }
  panel.append(cards);
  if (state.source === "new") {
    const again = make("button", "season-button season-button--quiet", "Draw another league");
    again.type = "button";
    again.addEventListener("click", function () {
      drawNewLeague();
      draw();
    });
    panel.append(again);
  }
  if (state.worldSeed !== undefined && state.source !== "new" && state.sourceMode !== "started") {
    return;
  }
  // The seed of the league shown: type one to get that league again.
  const seedInput = make("input", "wizard-input");
  seedInput.value = String(state.worldSeed);
  const useSeed = make("button", "season-button season-button--quiet", "Use this seed");
  useSeed.type = "button";
  useSeed.addEventListener("click", function () {
    const value = seedInput.value.trim();
    if (value !== "") {
      drawNewLeague(Number.isNaN(Number(value)) ? value : Number(value));
      draw();
    }
  });
  panel.append(field("Seed of this league", seedInput), useSeed);
}

function teamCard(team) {
  const kit = getKits(team).home;
  const chosen = state.teamIds.includes(team.id);
  const button = make("button", "team-card" + (chosen ? " team-card--on" : ""));
  button.type = "button";
  const swatch = make("span", "team-card__kit");
  swatch.style.background = kit.jersey;
  swatch.style.borderColor = kit.trim;
  swatch.style.color = kit.numberColor;
  swatch.textContent = team.id;
  const text = make("span", "team-card__text");
  text.append(make("span", "team-card__city", team.city), make("span", "team-card__name", team.nickname));
  const tag = state.save.season.modes[team.id];
  const tagLabel = MODES.find(function (mode) { return mode.id === tag.mode; }).label;
  button.append(swatch, text, make("span", "team-card__meta", state.profiles[team.id].labelNamed), make("span", "team-card__coach", "Preseason: " + tagLabel.toLowerCase()));
  button.addEventListener("click", function () {
    if (state.seat.teams === "many") {
      state.teamIds = chosen ? state.teamIds.filter(function (id) { return id !== team.id; }) : state.teamIds.concat(team.id);
    } else {
      state.teamIds = [team.id];
    }
    draw();
  });
  return button;
}

function teamGrid(onePick) {
  const grid = make("div", "team-grid");
  const ordered = state.save.teams.slice().sort(function (a, b) { return state.profiles[b.id].measures.strength - state.profiles[a.id].measures.strength; });
  for (const team of ordered) {
    const button = teamCard(team);
    if (onePick !== undefined) {
      button.addEventListener("click", function () {
        onePick(team);
      });
    }
    grid.append(button);
  }
  return grid;
}

function drawTeam(panel) {
  panel.append(make("h2", "", state.seat.teams === "many" ? "Pick your teams" : "Pick your team"));
  panel.append(teamGrid());
}

function bar(label, value) {
  const row = make("div", "wizard-bar");
  const track = make("span", "wizard-bar__track");
  const fill = make("span", "wizard-bar__fill");
  fill.style.width = Math.max(0, Math.min(100, value)) + "%";
  track.append(fill);
  row.append(make("span", "", label), track, make("span", "", String(Math.round(value))));
  return row;
}

// The owner, GM or coach drawn in the corner of his card (the tie in the team color).
function staffAvatar(person, team) {
  const element = createCoachElement(getCoachLook(person), { expression: "neutral", age: person.age, tieColor: getKits(team).home.jersey, clipboard: false });
  element.classList.add("wizard-card__avatar");
  return element;
}

function drawPreview(panel) {
  const save = state.save;
  const team = save.teams.find(function (entry) { return entry.id === state.teamIds[0]; });
  const chain = getChain(save, team.id);
  const profile = state.profiles[team.id];
  const tag = save.season.modes[team.id];
  const owner = ensureTraits(chain.owner, "owner");
  const rankOf = function (measure) {
    return save.teams.filter(function (other) { return state.profiles[other.id].measures[measure] > profile.measures[measure]; }).length + 1;
  };
  panel.append(make("h2", "", team.name));
  const expectation = start.EXPECTATIONS.find(function (entry) { return tag.rank <= entry.maxRank; });
  const patience = owner.patience < start.IMPATIENT_BELOW ? start.IMPATIENT_TEXT : owner.patience >= start.PATIENT_FROM ? start.PATIENT_TEXT : "";
  const modeLabel = MODES.find(function (mode) { return mode.id === tag.mode; }).label;
  const expect = make("div", "wizard-panel");
  expect.append(make("h3", "", "Expectation: " + expectation.label), make("p", "", expectation.text + patience + " The preseason tag is \"" + modeLabel.toLowerCase() + "\", expected finish " + tag.rank + " of " + save.teams.length + "."));
  panel.append(expect);

  const staff = make("div", "wizard-cards wizard-cards--staff");
  const ownerBox = make("div", "wizard-card wizard-card--staff");
  ownerBox.append(make("span", "wizard-card__title", "Owner: " + chain.owner.firstName + " " + chain.owner.lastName), make("span", "wizard-card__text", "Wealth: " + getWealth(chain.owner).label));
  const ownerBars = make("div", "wizard-bars");
  for (const id of ["winning", "financial", "patience", "development"]) {
    ownerBars.append(bar(id.charAt(0).toUpperCase() + id.slice(1), owner[id]));
  }
  ownerBox.append(ownerBars, staffAvatar(chain.owner, team));
  const gmTraits = ensureTraits(chain.gm, "gm");
  const gmBox = make("div", "wizard-card wizard-card--staff");
  gmBox.append(make("span", "wizard-card__title", "General manager: " + chain.gm.firstName + " " + chain.gm.lastName));
  const gmBars = make("div", "wizard-bars");
  for (const id of ["winning", "development", "negotiation"]) {
    gmBars.append(bar(id.charAt(0).toUpperCase() + id.slice(1), gmTraits[id]));
  }
  gmBox.append(gmBars, staffAvatar(chain.gm, team));
  const coachBox = make("div", "wizard-card wizard-card--staff");
  coachBox.append(make("span", "wizard-card__title", "Coach: " + chain.coach.firstName + " " + chain.coach.lastName));
  const coachBars = make("div", "wizard-bars");
  for (const [id, label] of [["offense", "Offense"], ["defense", "Defense"], ["development", "Development"], ["fatigueManagement", "Fatigue management"], ["tactics", "Tactics"], ["reputation", "Reputation"]]) {
    coachBars.append(bar(label, chain.coach[id] === undefined ? 50 : chain.coach[id]));
  }
  coachBox.append(coachBars, staffAvatar(chain.coach, team));
  staff.append(ownerBox, gmBox, coachBox);
  panel.append(staff);

  const evaluation = make("div", "wizard-panel");
  evaluation.append(make("h3", "", "Evaluation"));
  const payroll = getPayroll(save.playerDatabase, team.id);
  for (const line of [
    "Age: " + profile.age + ", " + profile.measures.age.toFixed(1) + " years on average.",
    "Roster: " + profile.shape + ". The best player is " + profile.measures.starGap.toFixed(1) + " points above the average of the next four (deep is a small gap, star-led a big one).",
    "Payroll " + payroll + " of the cap " + SALARY_CAP + ".",
  ]) {
    evaluation.append(make("p", "", line));
  }
  panel.append(evaluation);
  if (state.seat.id === "coach" || state.seat.id === "gm") {
    const label = make("label", "wizard-row");
    const box = make("input");
    box.type = "checkbox";
    box.checked = state.canBeFired;
    box.addEventListener("change", function () {
      state.canBeFired = box.checked;
    });
    const text = make("span", "", "");
    const showText = function () {
      text.textContent = "The owner or GM can fire me (the chance of being fired is " + (box.checked ? "on" : "off") + ")";
    };
    showText();
    box.addEventListener("change", showText);
    label.append(box, text);
    panel.append(label);
  }
}

// Player creation: the body and the stats are a draw, the rest is picked.
function remakePlayer() {
  state.seed += 1;
  const spec = state.spec;
  const range = start.PLAYER_STARTS.find(function (entry) { return entry.id === spec.start; }).ages;
  spec.age = Math.max(range[0], Math.min(range[1], spec.age));
  const player = createStartPlayer(state.save, { firstName: spec.firstName || "New", lastName: spec.lastName || "Player", position: spec.position, age: spec.age, talent: spec.talent, start: spec.start }, state.seed);
  fitToPool(player, getPool(spec.start, spec.age, spec.talent, spec.sandbox === true));
  state.player = player;
  state.picks = null;
  state.offers = [];
  state.offerIndex = null;
}

function field(label, control) {
  const wrap = make("label", "wizard-row");
  wrap.append(make("span", "", label), control);
  return wrap;
}

function drawCreate(panel) {
  panel.append(make("h2", "", "Create your player"));
  const spec = state.spec;
  const first = make("input", "wizard-input");
  first.value = spec.firstName;
  first.placeholder = "First name";
  const last = make("input", "wizard-input");
  last.value = spec.lastName;
  last.placeholder = "Last name";
  const names = function () {
    spec.firstName = first.value.trim();
    spec.lastName = last.value.trim();
    if (state.player !== null) {
      state.player.firstName = spec.firstName || "New";
      state.player.lastName = spec.lastName || "Player";
    }
    nextButton.disabled = !canGoNext();
  };
  first.addEventListener("input", names);
  last.addEventListener("input", names);
  const nameRow = make("div", "wizard-row");
  nameRow.append(first, last);
  panel.append(nameRow);

  const position = make("select", "wizard-input");
  for (const entry of start.POSITIONS) {
    const option = make("option", "", entry.label);
    option.value = entry.id;
    option.selected = entry.id === spec.position;
    position.append(option);
  }
  position.addEventListener("change", function () {
    spec.position = position.value;
    remakePlayer();
    draw();
  });
  panel.append(field("Position", position));

  const talent = make("div", "wizard-row");
  for (const entry of start.TALENTS) {
    talent.append(card(entry.label, "", spec.talent === entry.id, function () {
      spec.talent = entry.id;
      remakePlayer();
      draw();
    }));
  }
  panel.append(field("Talent", talent));

  const startRow = make("div", "wizard-cards");
  for (const entry of start.PLAYER_STARTS) {
    startRow.append(card(entry.label, entry.text, spec.start === entry.id, function () {
      spec.start = entry.id;
      remakePlayer();
      draw();
    }));
  }
  panel.append(make("h3", "", "Where do you start?"), startRow);

  const range = start.PLAYER_STARTS.find(function (entry) { return entry.id === spec.start; }).ages;
  const age = make("select", "wizard-input");
  for (let value = range[0]; value <= range[1]; value++) {
    const option = make("option", "", String(value));
    option.value = String(value);
    option.selected = value === spec.age;
    age.append(option);
  }
  age.addEventListener("change", function () {
    spec.age = Number(age.value);
    remakePlayer();
    draw();
  });
  panel.append(field("Age", age));

  if (state.player === null) {
    remakePlayer();
  }
  const player = state.player;
  const summary = make("div", "wizard-panel");
  summary.append(make("p", "", player.positions[0].toUpperCase() + " · " + player.age + " years · " + player.height + " cm · strength " + getPlayerStrength(player).toFixed(0) + " · value " + getPlayerValue(player).toFixed(1) + " · potential " + getPlayerPotential(player).toFixed(1)));
  const again = make("button", "season-button season-button--quiet", "Randomize body and stats");
  again.type = "button";
  again.addEventListener("click", function () {
    remakePlayer();
    draw();
  });
  summary.append(again);
  panel.append(summary);
  drawPoints(panel, player);
}

// The point buy: stats and cards are paid from one pool, set by talent, start and age (data/league/pointBuyConfig.js). Sandbox has no pool.
function getCurrentPool() {
  const spec = state.spec;
  return getPool(spec.start, spec.age, spec.talent, spec.sandbox === true);
}

function drawPoints(panel, player) {
  const pool = getCurrentPool();
  const spent = getSpent(player);
  const box = make("div", "wizard-panel");
  const sandbox = make("label", "wizard-row");
  const check = make("input");
  check.type = "checkbox";
  check.checked = state.spec.sandbox === true;
  check.addEventListener("change", function () {
    state.spec.sandbox = check.checked;
    draw();
  });
  sandbox.append(check, make("span", "", "Sandbox: no limit on points"));
  const head = make("h3", "", pool === null ? "Points spent: " + spent + " (no limit)" : "Points: " + spent + " of " + pool + (spent > pool ? " (over by " + (spent - pool) + ")" : " (" + (pool - spent) + " left)"));
  box.append(sandbox, head);
  // The aging curve (when he peaks) and the potential of each stat: picked, or random.
  box.append(make("h3", "", "Aging curve"));
  const curves = make("div", "wizard-cards");
  for (const curve of AGING_CURVES) {
    curves.append(card(curve.label + (curve.id !== "random" ? " (peak " + Math.round(player.peakAge) + ")" : ""), curve.text, (player.agingCurve || "random") === curve.id, function () {
      setAging(player, curve.id);
      draw();
    }));
  }
  box.append(curves);
  const potential = make("button", "season-button season-button--quiet", "Randomize potential");
  potential.type = "button";
  potential.addEventListener("click", function () {
    randomizePotential(player, pool);
    draw();
  });
  box.append(potential);
  const list = make("div", "wizard-stats");
  for (const attribute of basketballAttributes) {
    const row = make("div", "wizard-stat");
    const value = player[attribute.name];
    const down = make("button", "season-button season-button--quiet", "−");
    const up = make("button", "season-button season-button--quiet", "+");
    for (const button of [down, up]) {
      button.type = "button";
    }
    down.disabled = value <= MIN_RATING;
    up.disabled = value >= MAX_RATING || (pool !== null && spent + getStepCost(value) > pool);
    down.addEventListener("click", function () { setStat(player, attribute.name, value - 1); draw(); });
    up.addEventListener("click", function () { setStat(player, attribute.name, value + 1); draw(); });
    const ceiling = player.ceilings[attribute.name];
    const potDown = make("button", "season-button season-button--quiet", "−");
    const potUp = make("button", "season-button season-button--quiet", "+");
    for (const button of [potDown, potUp]) {
      button.type = "button";
      button.title = "Potential: how far this stat can grow";
    }
    potDown.disabled = ceiling <= value;
    potUp.disabled = ceiling >= MAX_RATING || (pool !== null && spent + (getStatCost(ceiling + 1) - getStatCost(ceiling)) * CEILING_COST_SHARE > pool);
    potDown.addEventListener("click", function () { setCeiling(player, attribute.name, ceiling - 1); draw(); });
    potUp.addEventListener("click", function () { setCeiling(player, attribute.name, ceiling + 1); draw(); });
    row.append(make("span", "wizard-stat__name", attribute.label), down, make("strong", "", String(value)), up, make("span", "wizard-stat__cost", getStatCost(value) + " pts"), potDown, make("strong", "", "pot " + ceiling), potUp);
    list.append(row);
  }
  box.append(list);
  const cards = (title, ids, source, loadout, slots, defensive) => {
    box.append(make("h3", "", title + " (" + loadout.length + " of " + slots + ")"));
    const row = make("div", "wizard-cards");
    for (const id of ids) {
      const on = loadout.includes(id);
      const cost = getCardCost(id, defensive);
      const full = !on && loadout.length >= slots;
      const button = card(source[id].label, cost + " pts", on, function () {
        if (on) {
          loadout.splice(loadout.indexOf(id), 1);
        } else if (!full && (pool === null || spent + cost <= pool)) {
          loadout.push(id);
        }
        draw();
      });
      row.append(button);
    }
    box.append(row);
  };
  cards("Offensive cards", playtypeIds, playtypes, player.loadout, LOADOUT_SLOTS, false);
  cards("Defensive cards", defensiveCardIds, defensiveCards, player.defLoadout, DEFENSIVE_SLOTS, true);
  panel.append(box);
}

// Player mode: make a player or take one that exists (Ola, 24 Dec). An existing one is a prospect of an academy (in the class of the next draft) or a player of a team.
function drawKind(panel) {
  panel.append(make("h2", "", "Your player"));
  const row = make("div", "wizard-cards");
  row.append(card("Create a player", "Name, position, talent, age and a point buy of stats and cards.", state.playerKind === "create", function () {
    state.playerKind = "create";
    state.player = null;
    draw();
  }));
  row.append(card("Pick an existing player", "Take over a prospect from an academy, or a player of a team in this league.", state.playerKind === "existing", function () {
    state.playerKind = "existing";
    draw();
  }));
  row.append(card("Copy a player from a save", "His stats, potential, body, cards and looks, from another save. No achievements, relationships or history.", state.playerKind === "copy", function () {
    state.playerKind = "copy";
    state.player = null;
    draw();
  }));
  panel.append(row);
}

// Copy step: a save, a team of it, a player of the team; then the same "where do you start" as for a created player.
function drawCopy(panel) {
  const copy = state.copy;
  panel.append(make("h2", "", "Which player to copy?"));
  const saves = make("div", "wizard-cards");
  for (const entry of listSaves()) {
    saves.append(card((entry.save.leagueName || "League") + ", year " + entry.save.year, "Save slot " + entry.slot, copy.slot === entry.slot, function () {
      copy.slot = entry.slot;
      copy.teamId = null;
      copy.playerId = null;
      state.player = null;
      draw();
    }));
  }
  if (listSaves().length === 0) {
    panel.append(make("p", "", "There are no saves to copy from."));
  }
  panel.append(saves);
  const found = copy.slot === null ? undefined : listSaves().find(function (entry) { return entry.slot === copy.slot; });
  if (found !== undefined) {
    const teams = make("div", "wizard-cards");
    for (const team of found.save.teams) {
      teams.append(card(team.name, "", copy.teamId === team.id, function () {
        copy.teamId = team.id;
        copy.playerId = null;
        state.player = null;
        draw();
      }));
    }
    panel.append(make("h3", "", "Team"), teams);
    if (copy.teamId !== null) {
      const roster = found.save.playerDatabase.filter(function (player) { return player.teamId === copy.teamId; }).sort(function (a, b) { return getPlayerValue(b) - getPlayerValue(a); });
      const list = make("div", "wizard-cards");
      for (const player of roster) {
        list.append(card(getFullName(player), player.positions[0].toUpperCase() + " · " + player.age + " · value " + getPlayerValue(player).toFixed(1), copy.playerId === player.id, function () {
          copy.playerId = player.id;
          state.player = copyPlayer(state.save, player);
          state.spec.age = player.age;
          state.picks = null;
          state.offers = [];
          state.offerIndex = null;
          draw();
        }));
      }
      panel.append(make("h3", "", "Player"), list);
    }
  }
  if (copy.playerId !== null) {
    const startRow = make("div", "wizard-cards");
    for (const entry of start.PLAYER_STARTS) {
      startRow.append(card(entry.label, entry.text, state.spec.start === entry.id, function () {
        state.spec.start = entry.id;
        state.picks = null;
        state.offers = [];
        state.offerIndex = null;
        draw();
      }));
    }
    panel.append(make("h3", "", "Where does he start?"), startRow);
  }
}

function getAcademyProspects() {
  if (state.existing.prospects.length === 0) {
    const random = createSeededRandom(hashText("prospects|" + state.worldSeed + "|" + state.save.year));
    const original = Math.random;
    Math.random = random;
    try {
      for (let index = 0; index < start.ACADEMIES.length * 4; index++) {
        const prospect = createStartPlayer(state.save, { firstName: "", lastName: "", position: ["pg", "sg", "sf", "pf", "c"][index % 5], age: 18 + (index % 2), talent: ["modest", "typical", "gifted"][index % 3], start: "academy" }, state.seed);
        const names = createName();
        prospect.firstName = names.firstName;
        prospect.lastName = names.lastName;
        prospect.createdByUser = false;
        prospect.academyId = start.ACADEMIES[index % start.ACADEMIES.length].id;
        state.existing.prospects.push(prospect);
      }
    } finally {
      Math.random = original;
    }
  }
  return state.existing.prospects;
}

function drawExisting(panel) {
  const existing = state.existing;
  panel.append(make("h2", "", "Which player?"));
  const source = make("div", "wizard-cards");
  source.append(card("An academy player", "A prospect in the class of the next draft.", existing.source === "academy", function () {
    existing.source = "academy";
    existing.playerId = null;
    draw();
  }));
  source.append(card("A league player", "A player on one of the 16 teams, as he is now.", existing.source === "league", function () {
    existing.source = "league";
    existing.playerId = null;
    draw();
  }));
  panel.append(source);
  const list = make("div", "wizard-cards");
  const describe = function (player) {
    return player.positions[0].toUpperCase() + " · " + player.age + " · value " + getPlayerValue(player).toFixed(1) + " · potential " + getPlayerPotential(player).toFixed(1);
  };
  if (existing.source === "academy") {
    for (const player of getAcademyProspects()) {
      const academy = start.ACADEMIES.find(function (entry) { return entry.id === player.academyId; });
      list.append(card(getFullName(player), academy.name + " · " + describe(player), existing.playerId === player.id, function () {
        existing.playerId = player.id;
        draw();
      }));
    }
  } else if (existing.source === "league") {
    const teams = make("div", "wizard-cards");
    for (const team of state.save.teams) {
      teams.append(card(team.name, state.profiles[team.id].label, existing.teamId === team.id, function () {
        existing.teamId = team.id;
        existing.playerId = null;
        draw();
      }));
    }
    panel.append(make("h3", "", "Team"), teams);
    if (existing.teamId !== null) {
      const roster = state.save.playerDatabase.filter(function (player) { return player.teamId === existing.teamId && !player.prospect; }).sort(function (a, b) { return getPlayerValue(b) - getPlayerValue(a); });
      for (const player of roster) {
        list.append(card(getFullName(player), describe(player), existing.playerId === player.id, function () {
          existing.playerId = player.id;
          draw();
        }));
      }
    }
  }
  panel.append(list);
}

function drawStart(panel) {
  const spec = state.spec;
  const player = state.player;
  panel.append(make("h2", "", start.PLAYER_STARTS.find(function (entry) { return entry.id === spec.start; }).label));
  if (spec.start === "draft") {
    panel.append(make("p", "", "You wait in the class of the next draft. The first season is played without you; the teams pick in the offseason, by what they see in you."));
  } else if (spec.start === "academy") {
    panel.append(make("p", "", "Apply to up to " + start.ACADEMY_APPLY_LIMIT + " academies, in the order you prefer."));
    const cards = make("div", "wizard-cards");
    for (const academy of start.ACADEMIES) {
      const on = state.academyIds.includes(academy.id);
      cards.append(card(academy.name, "Chance of a pick about " + Math.round(getAcademyChance(state.save, player, academy) * 100) + "%", on, function () {
        state.academyIds = on ? state.academyIds.filter(function (id) { return id !== academy.id; }) : state.academyIds.length < start.ACADEMY_APPLY_LIMIT ? state.academyIds.concat(academy.id) : state.academyIds;
        state.picks = null;
        draw();
      }));
    }
    panel.append(cards);
    const apply = make("button", "season-button", "Apply");
    apply.type = "button";
    apply.disabled = state.academyIds.length === 0;
    apply.addEventListener("click", function () {
      state.picks = runAcademyPicks(state.save, player, state.academyIds, state.seed);
      draw();
    });
    panel.append(apply);
    if (state.picks !== null) {
      const result = make("div", "wizard-panel");
      for (const entry of state.picks.chances) {
        const academy = start.ACADEMIES.find(function (item) { return item.id === entry.academyId; });
        result.append(make("p", "", academy.name + ": " + (entry.picked ? "picks you." : "does not pick you.")));
      }
      result.append(make("p", "", state.picks.academyId === null ? "No academy picked you. You are a free agent in the pool." : "You are in the class of " + start.ACADEMIES.find(function (item) { return item.id === state.picks.academyId; }).name + " for the next draft."));
      panel.append(result);
    }
  } else if (spec.start === "team") {
    panel.append(make("p", "", "Pick the team. You take the place of its weakest player, on a market contract."));
    state.teamIds = state.placeTeamId === null ? [] : [state.placeTeamId];
    panel.append(teamGrid(function (team) {
      state.placeTeamId = team.id;
      state.teamIds = [team.id];
      draw();
    }));
  } else {
    panel.append(make("p", "", "Which level of team do you want offers from?"));
    const levels = make("div", "wizard-cards");
    for (const level of start.FREE_AGENT_LEVELS) {
      levels.append(card(level.label, "", state.level === level.id, function () {
        state.level = level.id;
        state.offers = getFreeAgentOffers(state.save, player, level.id, state.seed);
        state.offerIndex = null;
        draw();
      }));
    }
    panel.append(levels);
    if (state.offers.length > 0) {
      const cards = make("div", "wizard-cards");
      state.offers.forEach(function (offer, index) {
        const team = state.save.teams.find(function (entry) { return entry.id === offer.teamId; });
        cards.append(card(team.name, offer.salary + " a year, " + offer.years + (offer.years === 1 ? " season" : " seasons") + ", " + offer.minutes + " minutes a game", state.offerIndex === index, function () {
          state.offerIndex = index;
          draw();
        }));
      });
      panel.append(make("h3", "", "Offers"), cards);
    } else if (state.level === "pool") {
      panel.append(make("p", "", "Nobody offers. You wait in the pool for the offseason."));
    }
  }
}

function drawJournal(panel) {
  panel.append(make("h2", "", "Where do you write?"));
  const j = state.journalist;
  const first = make("input", "wizard-input");
  first.value = j.firstName;
  first.placeholder = "First name";
  const last = make("input", "wizard-input");
  last.value = j.lastName;
  last.placeholder = "Last name";
  const update = function () {
    j.firstName = first.value.trim();
    j.lastName = last.value.trim();
    nextButton.disabled = !canGoNext();
  };
  first.addEventListener("input", update);
  last.addEventListener("input", update);
  const row = make("div", "wizard-row");
  row.append(first, last);
  panel.append(row);
  const cards = make("div", "wizard-cards");
  cards.append(card("Freelance", "No paper. You follow the circuit and sell what you find.", j.paperId === null, function () {
    j.paperId = null;
    draw();
  }));
  for (const paper of state.save.papers || []) {
    cards.append(card(paper.name, paper.type + " paper", j.paperId === paper.id, function () {
      j.paperId = paper.id;
      draw();
    }));
  }
  panel.append(cards);
}

// ---- The page ----------------------------------------------------------------------------------------------------------------------------------------------

function canGoNext() {
  const spec = state.spec;
  switch (state.step) {
    case "mode": return state.seat !== null;
    case "world": return state.save !== null;
    case "team": return state.teamIds.length > 0;
    case "preview": return state.teamIds.length > 0;
    case "create": return spec.firstName !== "" && spec.lastName !== "" && state.player !== null && (getCurrentPool() === null || getSpent(state.player) <= getCurrentPool());
    case "start":
      if (spec.start === "draft") {
        return true;
      }
      if (spec.start === "academy") {
        return state.picks !== null;
      }
      if (spec.start === "team") {
        return state.placeTeamId !== null;
      }
      return state.level === "pool" || state.offerIndex !== null;
    case "kind": return true;
    case "copy": return state.player !== null && state.copy.playerId !== null;
    case "existing": return state.existing.playerId !== null;
    case "journal": return state.journalist.firstName !== "" && state.journalist.lastName !== "";
    default: return false;
  }
}

function draw() {
  const steps = getSteps();
  stepList.replaceChildren();
  steps.forEach(function (id) {
    const index = steps.indexOf(id);
    const here = steps.indexOf(state.step);
    stepList.append(make("li", "wizard-steps__item wizard-steps__item--" + (index < here ? "done" : index === here ? "now" : "next"), (index + 1) + ". " + STEP_LABELS[id]));
  });
  wizard.replaceChildren();
  const panel = make("div", "wizard-panel");
  ({ copy: drawCopy, kind: drawKind, existing: drawExisting, mode: drawMode, world: drawWorld, team: drawTeam, preview: drawPreview, create: drawCreate, start: drawStart, journal: drawJournal })[state.step](panel);
  wizard.append(panel);
  const last = steps.indexOf(state.step) === steps.length - 1;
  nextButton.textContent = last ? "Start" : "Next";
  nextButton.disabled = !canGoNext();
  backButton.hidden = steps.indexOf(state.step) === 0;
}

function go(offset) {
  const steps = getSteps();
  const index = steps.indexOf(state.step) + offset;
  if (index < 0) {
    return;
  }
  if (index >= steps.length) {
    begin();
    return;
  }
  state.step = steps[index];
  if (state.step === "world" && state.save === null) {
    drawNewLeague();
  }
  if (state.step === "create" && state.player === null) {
    remakePlayer();
  }
  if (state.step === "start" && state.spec.start === "freeAgent" && state.offers.length === 0 && state.level !== "pool") {
    state.offers = getFreeAgentOffers(state.save, state.player, state.level, state.seed);
  }
  draw();
}

nextButton.addEventListener("click", function () {
  go(1);
});
backButton.addEventListener("click", function () {
  go(-1);
});

function begin() {
  const slot = findEmptySlot();
  if (slot === null) {
    message.textContent = "All 3 save slots are in use.";
    return;
  }
  const save = state.save;
  save.leagueName = LEAGUE_NAME;
  const seat = { kind: state.seat.id, teamIds: [], playerId: null };
  if (state.seat.id === "player" && state.playerKind === "existing") {
    const chosen = state.existing.source === "academy" ? state.existing.prospects.find(function (entry) { return entry.id === state.existing.playerId; }) : save.playerDatabase.find(function (entry) { return entry.id === state.existing.playerId; });
    if (state.existing.source === "academy") {
      chosen.prospect = true;
      save.playerDatabase.push(chosen);
    } else {
      seat.teamIds = [chosen.teamId];
    }
    seat.playerId = chosen.id;
    settleContractMinutes(save, {});
  } else if (state.seat.id === "player") {
    const player = state.player;
    const random = createSeededRandom(hashText("start|" + state.seed));
    const spec = state.spec;
    if (spec.start === "team") {
      const team = save.teams.find(function (entry) { return entry.id === state.placeTeamId; });
      const placed = getPlacedContract(player, random);
      placeOnTeam(save, player, team, placed.salary, placed.years);
      seat.teamIds = [team.id];
    } else if (spec.start === "freeAgent" && state.offerIndex !== null) {
      const offer = state.offers[state.offerIndex];
      const team = save.teams.find(function (entry) { return entry.id === offer.teamId; });
      placeOnTeam(save, player, team, offer.salary, offer.years);
      seat.teamIds = [team.id];
    } else {
      save.playerDatabase.push(player);
      if (spec.start === "draft") {
        player.prospect = true;
        player.academyId = null;
      } else if (spec.start === "academy" && state.picks.academyId !== null) {
        player.prospect = true;
        player.academyId = state.picks.academyId;
      }
    }
    seat.playerId = player.id;
    settleContractMinutes(save, {});
  } else if (state.seat.id === "journalist") {
    seat.journalist = { firstName: state.journalist.firstName, lastName: state.journalist.lastName, paperId: state.journalist.paperId, age: start.JOURNALIST_AGE };
  } else {
    seat.teamIds = state.teamIds;
  }
  save.seat = seat;
  save.canBeFired = state.canBeFired;
  saveGame(slot, save);
  window.location.href = "home.html";
}

draw();
