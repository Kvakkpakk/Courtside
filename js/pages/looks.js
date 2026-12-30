import { enableFit, makePager, makeTabs, bindKeys } from "../shared/fit.js";
import { loadCurrentGame } from "../shared/storage.js";
import { createAvatarElement } from "../shared/avatar.js";
import { createCoachElement } from "../shared/coachAvatar.js";
import { EXPRESSION_PARTS } from "../shared/avatarExpressions.js";
import { getLook, getCoachLook } from "../generation/look.js";
import { getKits } from "../generation/kit.js";
import { getShortName } from "../shared/names.js";
import { createCourt3 } from "../court3/render3.js";
import { createHalfCourt3, HALF_ASPECT } from "../court3/halfCourt3.js";
import { getCourt } from "../generation/court.js";
import { drawSidelines } from "./sidelines.js";
import { COURT3_LENGTH_FEET, COURT3_HALF_WIDTH_FEET, COURT3_VIEW } from "../../data/match3/court3ViewConfig.js";
import { COMMENTATORS, REFEREES, COMMENTATOR_OUTFIT_WEIGHTS, OUTFIT_LABELS } from "../../data/player/coachLookConfig.js";

// The overview of the looks (Ola): the players and coaches of the current save (filter by team), the commentators, and the expressions and outfits shown on one person.
const save = loadCurrentGame();
const tabs = document.getElementById("looks-tabs");
const body = document.getElementById("looks-body");
const PAGE = 60;
const state = { tab: "players", team: "all", shown: PAGE, kit: "home", age: 0, name: "", courtView: "full" };

enableFit();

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

function card(element, title, note) {
  const box = make("div", "looks__card");
  box.append(element, make("p", "looks__name", title));
  if (note) {
    box.append(make("p", "looks__note", note));
  }
  return box;
}

function teamKit(teamId) {
  const team = save.teams.find((entry) => entry.id === teamId);
  return team === undefined ? { jersey: "#2f6db5", shorts: "#1d3f6e", trim: "#ffffff", pattern: "solid", numberColor: "#ffffff" } : getKits(team)[state.kit];
}

function controls(withTeam) {
  const row = make("div", "looks__controls");
  const search = make("input", "player-database__search");
  search.type = "search";
  search.placeholder = "Search name";
  search.value = state.name;
  search.addEventListener("input", function () {
    state.name = search.value;
    state.shown = PAGE;
    draw(true);
  });
  row.append(search);
  if (withTeam) {
    const select = make("select");
    select.append(new Option("All teams", "all"), new Option("Free agents", "free"));
    for (const team of save.teams) {
      select.append(new Option(team.name, String(team.id)));
    }
    select.value = state.team;
    select.addEventListener("change", function () {
      state.team = select.value;
      state.shown = PAGE;
      draw();
    });
    row.append(select);
  }
  const kit = make("select");
  kit.append(new Option("Home kit", "home"), new Option("Away kit", "away"));
  kit.value = state.kit;
  kit.addEventListener("change", function () {
    state.kit = kit.value;
    draw();
  });
  row.append(kit);
  return row;
}

function matches(person) {
  return state.name === "" || (person.firstName + " " + person.lastName).toLowerCase().includes(state.name.toLowerCase());
}

// A grid of cards (or functions that make a card): a short one is shown whole; a long one is in pages that fill the window (no scrolling, Ola): PageUp and PageDown.
function grid(cards, total, more, size = { width: 124, height: 204 }) {
  if (cards.length <= 12) {
    const box = make("div", "looks__grid");
    box.append(...cards.map((entry) => (typeof entry === "function" ? entry() : entry)));
    return box;
  }
  const cols = Math.max(1, Math.floor((Math.min(window.innerWidth, 1800) - 32) / size.width));
  const rows = Math.ceil(cards.length / cols);
  return makePager({
    count: () => rows,
    minRows: 1,
    rowHeight: size.height,
    renderPage(body, from, to) {
      const box = make("div", "looks__grid");
      box.style.gridTemplateColumns = "repeat(" + cols + ", 1fr)";
      box.append(...cards.slice(from * cols, to * cols).map((entry) => (typeof entry === "function" ? entry() : entry)));
      body.append(box);
    },
  });
}

function players() {
  const list = save.playerDatabase.filter((player) => matches(player) && (state.team === "all" || (state.team === "free" ? player.teamId === null && !player.prospect : String(player.teamId) === state.team)));
  const cards = list.map((player) => () => card(createAvatarElement(getLook(player), { kit: teamKit(player.teamId), age: player.age }), getShortName(player), player.positions[0].toUpperCase() + " · " + player.age));
  return [controls(true), grid(cards, list.length, false)];
}

function coaches() {
  const list = (save.coaches || []).filter(matches);
  const cards = list.map((coach) => card(createCoachElement(getCoachLook(coach), { age: coach.age, tieColor: teamKit(coach.teamId).jersey }), getShortName(coach), OUTFIT_LABELS[getCoachLook(coach).outfit] + " · " + coach.age));
  return [controls(false), grid(cards, list.length, false)];
}

function referees() {
  const cards = (save.referees || REFEREES).filter((person) => person.status !== "retired").map((person) => () => card(createCoachElement(getCoachLook(person), { age: person.age }), person.firstName + " " + person.lastName, (person.status === "freeAgent" ? "Free agent · " : "Referee · ") + person.age));
  return [grid(cards, cards.length, false)];
}

function commentators() {
  const cards = (save.commentators || COMMENTATORS).map((person) => card(createCoachElement(getCoachLook(person), { age: person.age, headset: true, seated: true }), person.firstName + " " + person.lastName, "Commentator · " + person.age));
  return [grid(cards, cards.length, false)];
}

// One player and one coach in every expression, and the coach in every outfit and at several ages.
function expressions() {
  const player = save.playerDatabase[0];
  const coach = (save.coaches || [])[0];
  const out = [];
  const groups = [];
  const open = (label) => { const element = make("div"); groups.push({ label, element }); out.push(element); };
  open("Expressions");
  groups[groups.length - 1].element.append(grid(Object.keys(EXPRESSION_PARTS).map((id) => card(createAvatarElement(getLook(player), { kit: teamKit(player.teamId), age: player.age, expression: id }), id)), 0, false));
  open("Hot and cold");
  const heat = [[-2, "cold", "Freezing"], [-1, "cold", "Cold"], [0, "neutral", "Normal"], [1, "hot", "Hot"], [2, "hot", "On fire"]];
  groups[groups.length - 1].element.append(grid(heat.map(([level, face, label]) => card(createAvatarElement(getLook(player), { kit: teamKit(player.teamId), age: player.age, expression: face, heat: level }), label)), 0, false));
  const commentator = (save.commentators || COMMENTATORS)[0];
  open("Commentator outfits");
  groups[groups.length - 1].element.append(grid(Object.keys(COMMENTATOR_OUTFIT_WEIGHTS).map((id) => card(createCoachElement({ ...getCoachLook(commentator), outfit: id }, { age: commentator.age, headset: true, seated: true }), OUTFIT_LABELS[id])), 0, false));
  if (coach !== undefined) {
    open("Coach outfits");
    groups[groups.length - 1].element.append(grid(Object.keys(OUTFIT_LABELS).map((id) => card(createCoachElement({ ...getCoachLook(coach), outfit: id }, { age: coach.age, tieColor: teamKit(coach.teamId).jersey }), OUTFIT_LABELS[id])), 0, false));
    open("Coach ages and expressions");
    const cards = [30, 45, 55, 65, 75].map((age) => card(createCoachElement(getCoachLook(coach), { age, tieColor: teamKit(coach.teamId).jersey }), "Age " + age));
    cards.push(card(createCoachElement(getCoachLook(coach), { age: coach.age, expression: "frustrated" }), "Frustrated"), card(createCoachElement(getCoachLook(coach), { age: coach.age, expression: "intense" }), "Intense"));
    groups[groups.length - 1].element.append(grid(cards, 0, false));
  }
  return [makeTabs(groups, { nested: true, id: "looks-expressions" })];
}

// How it looks in the game screen: the court with the five of one team on offense and the five of the other on defense, the two benches and the commentators.
function inGame() {
  const teams = save.teams;
  const pick = function (key, fallback) {
    return teams.find((team) => String(team.id) === state[key]) || teams[fallback];
  };
  const home = pick("homeTeam", 0);
  const away = pick("awayTeam", 1);
  const row = make("div", "looks__controls");
  for (const [key, chosen] of [["homeTeam", home], ["awayTeam", away]]) {
    const select = make("select");
    for (const team of teams) {
      select.append(new Option((key === "homeTeam" ? "Home: " : "Away: ") + team.name, String(team.id)));
    }
    select.value = String(chosen.id);
    select.addEventListener("change", function () {
      state[key] = select.value;
      draw();
    });
    row.append(select);
  }
  const viewSelect = make("select");
  viewSelect.append(new Option("View: full court", "full"), new Option("View: half court (vertical)", "half"));
  viewSelect.value = state.courtView;
  viewSelect.addEventListener("change", function () {
    state.courtView = viewSelect.value;
    draw();
  });
  row.append(viewSelect);
  const coachOf = (team) => (save.coaches || []).find((coach) => coach.id === team.coachId || coach.teamId === team.id);
  const coachOrFirst = (coach) => (coach === undefined ? (save.coaches || [])[0] : coach);
  const rosterOf = (team) => save.playerDatabase.filter((player) => player.teamId === team.id);
  const kits = { home: getKits(home).home, away: getKits(away).away };
  // The court as the game page draws it (js/court3/): the same renderer, the home team's floor, ten figures on a half court at one moment (the home team attacks to the right), the
  // coaches at their benches and the referees on the far sideline, as in a game.
  const court = make("div", "looks__court");
  const homePlayers = rosterOf(home);
  const awayPlayers = rosterOf(away);
  const courtSetup = { players: { home: homePlayers, away: awayPlayers }, kits, style: getCourt(home), coaches: { home: coachOrFirst(coachOf(home)), away: coachOrFirst(coachOf(away)) }, referees: (save.referees || REFEREES).filter((person) => person.status === undefined || person.status === "active").slice(0, 3), details: (id) => { const player = homePlayers.concat(awayPlayers).find((entry) => entry.id === id); return { number: getLook(player).number, age: player.age, heat: 0, expression: "neutral" }; } };
  const half = state.courtView === "half";
  const court3 = half ? createHalfCourt3(court, courtSetup) : createCourt3(court, courtSetup);
  court.style.aspectRatio = half ? String(HALF_ASPECT) : (COURT3_LENGTH_FEET + 2 * COURT3_VIEW.marginX) + " / " + (2 * COURT3_HALF_WIDTH_FEET + COURT3_VIEW.marginTop + COURT3_VIEW.marginBottom);
  // The spots are (across, out from the baseline) of a half court; the home basket is at the right end.
  const spots = [[0, 27], [-17, 21], [17, 21], [-21, 8], [9, 9]];
  const onCourt = (x, y) => ({ x: COURT3_LENGTH_FEET - y, y: x });
  const figures = [];
  homePlayers.slice(0, 5).forEach((player, index) => figures.push({ id: player.id, ...onCourt(spots[index][0], spots[index][1]) }));
  awayPlayers.slice(0, 5).forEach((player, index) => figures.push({ id: player.id, ...onCourt(spots[index][0] * 0.85, spots[index][1] - 4) }));
  court3.draw({ players: figures, ball: figures.length > 0 ? { x: figures[0].x, y: figures[0].y } : null }, 0);
  const sidelines = make("div", "sidelines");
  const bench = (team, kit) => ({ coach: coachOf(team), kit, coachExpression: undefined, players: rosterOf(team).slice(5).map((player) => ({ name: getShortName(player), look: getLook(player), age: player.age, heat: 0, expression: "neutral" })) });
  const withCoach = (data) => (data.coach === undefined ? { ...data, coach: (save.coaches || [])[0] } : data);
  drawSidelines(sidelines, { commentators: save.commentators || COMMENTATORS, home: withCoach(bench(home, kits.home)), away: withCoach(bench(away, kits.away)), commentatorExpression: undefined });
  return [row, court, sidelines];
}

// The court of every team (the home team's court is the one played on), drawn as the half court with its name.
function courts() {
  const cards = save.teams.map(function (team) {
    const style = getCourt(team);
    const holder = make("div", "looks__court looks__court--small");
    holder.style.aspectRatio = (COURT3_LENGTH_FEET + 2 * COURT3_VIEW.marginX) + " / " + (2 * COURT3_HALF_WIDTH_FEET + COURT3_VIEW.marginTop + COURT3_VIEW.marginBottom);
    createCourt3(holder, { players: { home: [], away: [] }, style }).draw({ players: [], ball: null }, 0);
    return card(holder, team.name);
  });
  return [grid(cards.map((entry) => () => entry), cards.length, false, { width: 300, height: 190 })];
}

const TABS = { players, coaches, commentators, referees, expressions, courts, "in game": inGame };
function draw(keepFocus) {
  tabs.replaceChildren();
  for (const id of Object.keys(TABS)) {
    const button = make("button", "game-tabs__tab" + (state.tab === id ? " game-tabs__tab--active" : ""), id[0].toUpperCase() + id.slice(1));
    button.type = "button";
    button.addEventListener("click", function () {
      state.tab = id;
      state.name = "";
      state.shown = PAGE;
      draw();
    });
    tabs.append(button);
  }
  const hadFocus = keepFocus && document.activeElement && document.activeElement.type === "search";
  body.replaceChildren(...TABS[state.tab]());
  if (hadFocus) {
    const input = body.querySelector("input[type=search]");
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  }
}

if (save === null || save === undefined || !save.playerDatabase) {
  window.location.href = "index.html";
} else {
  draw();
}
