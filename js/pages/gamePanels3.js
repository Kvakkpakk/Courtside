import { buildBox } from "../match3/flow/boxScore.js";
import { getShortName } from "../shared/names.js";

// The panels of the match3 game page: the play-by-play, the box score and the lineups, each drawn from what the court clock has shown so far (a line, a box row and a score never
// come before the court shows it). Plain functions on elements; no state of their own.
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

// The lines whose court time has come: marks[i].ms is the court time of event i.
export function getShownLines(lines, marks, recordMs) {
  return lines.filter(function (line) {
    return marks[line.index] !== undefined && marks[line.index].ms <= recordMs;
  });
}

export function drawLog(box, shown) {
  const atEnd = box.scrollTop + box.clientHeight >= box.scrollHeight - 8;
  const have = box.children.length;
  if (shown.length < have) {
    box.replaceChildren();
  }
  for (let i = box.children.length; i < shown.length; i++) {
    const row = make("p", "game-log__line");
    row.append(make("span", "game-log__period", shown[i].period + " "), make("span", "", shown[i].text));
    box.append(row);
  }
  if (atEnd) {
    box.scrollTop = box.scrollHeight;
  }
}

// The strip under the court: the latest few lines that have been shown, the newest last.
export function drawLastLines(box, shown, count) {
  box.replaceChildren(...shown.slice(-count).map(function (line) {
    const row = make("p", "game-log__line");
    row.append(make("span", "game-log__period", line.period + " "), make("span", "", line.text));
    return row;
  }));
}

export function getScoreAt(shown) {
  return shown.length === 0 ? { home: 0, away: 0 } : shown[shown.length - 1].score;
}

const COLUMNS = ["Player", "Min", "Pts", "FG", "3P", "FT", "Reb", "Ast", "Stl", "TO", "PF", "+/-"];

function percentOf(made, tried) {
  return made + "/" + tried;
}

function boxRow(player, line) {
  const cells = [getShortName(player), Math.round(line.units / 60), line.points, percentOf(line.fgm, line.fga), percentOf(line.tpm, line.tpa), percentOf(line.ftm, line.fta), line.oreb + line.dreb, line.assists, line.steals, line.turnovers, line.fouls, line.plusMinus > 0 ? "+" + line.plusMinus : line.plusMinus];
  const row = make("tr");
  for (const cell of cells) {
    row.append(make("td", "", String(cell)));
  }
  return row;
}

export function drawBox(box, sides, events, shownCount) {
  const ids = { home: sides.home.players.map(function (p) { return p.id; }), away: sides.away.players.map(function (p) { return p.id; }) };
  const result = buildBox(events.slice(0, shownCount), ids);
  box.replaceChildren();
  for (const key of ["home", "away"]) {
    box.append(make("h3", "game-team__title", sides[key].name + " " + result.teams[key].points));
    const table = make("table", "game-table");
    const head = make("tr");
    for (const title of COLUMNS) {
      head.append(make("th", "", title));
    }
    table.append(head);
    const played = sides[key].players.filter(function (p) { return result.players[p.id].units > 0; }).sort(function (a, b) { return result.players[b.id].units - result.players[a.id].units; });
    for (const player of played) {
      table.append(boxRow(player, result.players[player.id]));
    }
    box.append(table);
  }
}

// The five of each side on the court at this moment, from the sample.
export function drawLineups(box, sides, sample) {
  box.replaceChildren();
  const byId = {};
  for (const key of ["home", "away"]) {
    for (const player of sides[key].players) {
      byId[player.id] = { player, key };
    }
  }
  for (const key of ["home", "away"]) {
    box.append(make("h3", "game-team__title", sides[key].name));
    const list = make("ul", "lineup__list");
    for (const entry of sample.players) {
      if (byId[entry.id] !== undefined && byId[entry.id].key === key) {
        list.append(make("li", "", getShortName(byId[entry.id].player) + " (" + byId[entry.id].player.positions[0].toUpperCase() + ")"));
      }
    }
    box.append(list);
  }
}

// The prompt: its title, the actor, and one button per option; `onChoose(id)` is called with the option id.
export function drawPrompt(panel, described, onChoose) {
  panel.replaceChildren();
  panel.append(make("h2", "call-panel__title", described.title), make("p", "call-panel__text", described.actor));
  const list = make("div", "call-panel__options");
  described.options.forEach(function (option, index) {
    const button = make("button", "match-button match-button--secondary call-panel__option");
    button.type = "button";
    button.append(make("span", "call-panel__label", (index < 9 ? (index + 1) + ". " : "") + option.label));
    if (option.detail) {
      button.append(make("span", "call-panel__help", " " + option.detail));
    }
    button.addEventListener("click", function () { onChoose(option.id); });
    list.append(button);
  });
  panel.append(list);
}

// The banner under the court (Ola, 25 Dec: timeouts and substitutions are shown with a banner; 29 Dec: and a made shot that is fouled, "and one"): the latest timeout, substitution, period
// start or period end, or and-one, whose court time is within BANNER_MS before now; "" when there is none. `name(id)` is the short name of a player.
const BANNER_TYPES = ["timeout", "substitution", "periodStart", "periodEnd"];
const BANNER_MS = 2500;

export function getAndOneBanner(event, name) {
  return event.type === "shot" && event.made === true && event.fouled === true ? "And one! " + name(event.actor) + " scores and is fouled by " + name(event.defenderId) + "." : "";
}

export function getBanner(shown, events, marks, recordMs, name) {
  for (let i = shown.length - 1; i >= 0; i--) {
    const index = shown[i].index;
    if (recordMs - marks[index].ms > BANNER_MS) {
      return "";
    }
    if (BANNER_TYPES.includes(events[index].type)) {
      return shown[i].text;
    }
    const andOne = getAndOneBanner(events[index], name);
    if (andOne !== "") {
      return andOne;
    }
  }
  return "";
}
