import { loadCurrentGame } from "../shared/storage.js";
import { createAvatarElement } from "../shared/avatar.js";
import { createCoachElement } from "../shared/coachAvatar.js";
import { EXPRESSION_PARTS } from "../shared/avatarExpressions.js";
import { getLook, getCoachLook } from "../generation/look.js";
import { getKits } from "../generation/kit.js";
import { getShortName } from "../shared/names.js";
import { createToken, setToken, createFloor, createHoops, getRefereePlaces, getRefereeDetails, HALF_VIEWBOX } from "./courtView.js";
import { getCourt } from "../generation/court.js";
import { drawSidelines } from "./sidelines.js";
import { createCourtLines, createFarCourtLines, createSvgElement, toPictureY } from "../match/setDiagram.js";
import { COURT_LENGTH_FEET } from "../../data/match/courtViewConfig.js";
import { COMMENTATORS, REFEREES, COMMENTATOR_OUTFIT_WEIGHTS, OUTFIT_LABELS } from "../../data/player/coachLookConfig.js";

// The overview of the looks (Ola): the players and coaches of the current save (filter by team), the commentators, and the expressions and outfits shown on one person.
const save = loadCurrentGame();
const tabs = document.getElementById("looks-tabs");
const body = document.getElementById("looks-body");
const PAGE = 60;
const state = { tab: "players", team: "all", shown: PAGE, kit: "home", age: 0, name: "" };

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

function grid(cards, total, more) {
  const box = make("div", "looks__grid");
  box.append(...cards);
  const wrap = make("div");
  wrap.append(box);
  if (more) {
    const button = make("button", "looks__more", "Show more (" + cards.length + " of " + total + ")");
    button.type = "button";
    button.addEventListener("click", function () {
      state.shown += PAGE;
      draw(true);
    });
    wrap.append(button);
  }
  return wrap;
}

function players() {
  const list = save.playerDatabase.filter((player) => matches(player) && (state.team === "all" || (state.team === "free" ? player.teamId === null && !player.prospect : String(player.teamId) === state.team)));
  const cards = list.slice(0, state.shown).map((player) => card(createAvatarElement(getLook(player), { kit: teamKit(player.teamId), age: player.age }), getShortName(player), player.positions[0].toUpperCase() + " · " + player.age));
  return [controls(true), grid(cards, list.length, list.length > state.shown)];
}

function coaches() {
  const list = (save.coaches || []).filter(matches);
  const cards = list.map((coach) => card(createCoachElement(getCoachLook(coach), { age: coach.age, tieColor: teamKit(coach.teamId).jersey }), getShortName(coach), OUTFIT_LABELS[getCoachLook(coach).outfit] + " · " + coach.age));
  return [controls(false), grid(cards, list.length, false)];
}

function referees() {
  const cards = (save.referees || REFEREES).map((person) => card(createCoachElement(getCoachLook(person), { age: person.age }), person.firstName + " " + person.lastName, "Referee · " + person.age));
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
  out.push(make("h2", "", "Expressions (" + getShortName(player) + ")"));
  out.push(grid(Object.keys(EXPRESSION_PARTS).map((id) => card(createAvatarElement(getLook(player), { kit: teamKit(player.teamId), age: player.age, expression: id }), id)), 0, false));
  out.push(make("h2", "", "Hot and cold (the heat level, with the matching face)"));
  const heat = [[-2, "cold", "Freezing"], [-1, "cold", "Cold"], [0, "neutral", "Normal"], [1, "hot", "Hot"], [2, "hot", "On fire"]];
  out.push(grid(heat.map(([level, face, label]) => card(createAvatarElement(getLook(player), { kit: teamKit(player.teamId), age: player.age, expression: face, heat: level }), label)), 0, false));
  const commentator = (save.commentators || COMMENTATORS)[0];
  out.push(make("h2", "", "Commentator outfits (" + commentator.firstName + " " + commentator.lastName + ")"));
  out.push(grid(Object.keys(COMMENTATOR_OUTFIT_WEIGHTS).map((id) => card(createCoachElement({ ...getCoachLook(commentator), outfit: id }, { age: commentator.age, headset: true, seated: true }), OUTFIT_LABELS[id])), 0, false));
  if (coach !== undefined) {
    out.push(make("h2", "", "Coach outfits (" + getShortName(coach) + ")"));
    out.push(grid(Object.keys(OUTFIT_LABELS).map((id) => card(createCoachElement({ ...getCoachLook(coach), outfit: id }, { age: coach.age, tieColor: teamKit(coach.teamId).jersey }), OUTFIT_LABELS[id])), 0, false));
    out.push(make("h2", "", "Coach ages and expressions"));
    const cards = [30, 45, 55, 65, 75].map((age) => card(createCoachElement(getCoachLook(coach), { age, tieColor: teamKit(coach.teamId).jersey }), "Age " + age));
    cards.push(card(createCoachElement(getCoachLook(coach), { age: coach.age, expression: "frustrated" }), "Frustrated"), card(createCoachElement(getCoachLook(coach), { age: coach.age, expression: "intense" }), "Intense"));
    out.push(grid(cards, 0, false));
  }
  return out;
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
  const coachOf = (team) => (save.coaches || []).find((coach) => coach.id === team.coachId || coach.teamId === team.id);
  const rosterOf = (team) => save.playerDatabase.filter((player) => player.teamId === team.id);
  const kits = { home: getKits(home).home, away: getKits(away).away };
  const svg = createSvgElement("svg", { class: "court", viewBox: HALF_VIEWBOX });
  const homeCourt = getCourt(home);
  svg.style.setProperty("--court-lines", homeCourt.lines);
  svg.append(createFloor(homeCourt), createFarCourtLines(COURT_LENGTH_FEET), createCourtLines());
  const spots = [[0, 27], [-17, 21], [17, 21], [-21, 8], [9, 9]];
  const place = (x, y) => ({ x, y: toPictureY(y) });
  const draw5 = function (team, kit, defense) {
    rosterOf(team).slice(0, 5).forEach(function (player, index) {
      const group = createToken(svg, player.id);
      const [x, y] = spots[index];
      setToken(group, defense ? place(x * 0.85, y - 4) : place(x, y), { defense, kit, number: getLook(player).number, look: getLook(player), heat: 0, expression: "neutral", age: player.age, actor: !defense && index === 0, label: defense ? undefined : player.lastName });
      svg.append(group);
    });
  };
  draw5(away, kits.away, true);
  draw5(home, kits.home, false);
  (save.referees || REFEREES).forEach(function (person, index) {
    const group = createToken(svg, "referee-" + person.id);
    const spot = getRefereePlaces(spots[0])[index];
    setToken(group, place(spot.x, spot.y), getRefereeDetails(person));
    svg.append(group);
  });
  svg.append(createHoops());
  const court = make("div", "looks__court");
  court.append(svg);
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
    const svg = createSvgElement("svg", { class: "court", viewBox: HALF_VIEWBOX });
    svg.style.setProperty("--court-lines", style.lines);
    svg.append(createFloor(style), createFarCourtLines(COURT_LENGTH_FEET), createCourtLines(), createHoops());
    const holder = make("div", "looks__court looks__court--small");
    holder.append(svg);
    return card(holder, team.name);
  });
  const box = make("div", "looks__grid looks__grid--courts");
  box.append(...cards);
  return [box];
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
