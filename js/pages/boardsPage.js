import { loadCurrentGame } from "../shared/storage.js";
import { getShortName, getFullName } from "../shared/names.js";
import { BOARDS, getBoard, getFavorites } from "../season/foulBoards.js";
import { getActiveReferees, getFreeAgentReferees, getRefereeRatings } from "../league/referees.js";
import { enableFit, makeTabs } from "../shared/fit.js";

// The league boards (Ola): the foul boards, and the officials. A tab for each, no scrolling. Each foul board shows its top three, and the favorites to lead it (from what the players are made of).
const save = loadCurrentGame();
const root = document.getElementById("boards-page");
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

function playerLink(player) {
  const link = make("a", "", getShortName(player));
  link.href = "player.html?id=" + player.id;
  return link;
}

function line(...parts) {
  const element = make("p", "pcard__line");
  element.append(...parts);
  return element;
}

function drawFoulBoards(panel, players) {
  const grid = make("div", "boards-grid");
  for (const board of BOARDS) {
    const card = make("article", "news-paper boards-card");
    card.append(make("h2", "news-paper__name", board.label), make("p", "news-paper__meta", board.text));
    const rows = getBoard(save.season, board, 3);
    if (rows.length > 0) {
      card.append(make("p", "boards-card__head", "Leading"));
    }
    rows.forEach(function (row, index) {
      const player = players.get(row.id);
      card.append(line((index + 1) + ". ", player === undefined ? "" : playerLink(player), " " + row.text));
    });
    card.append(make("p", "boards-card__head", "Favorites"));
    const favorites = getFavorites(save.playerDatabase, board, 3);
    favorites.forEach(function (row, index) {
      const player = players.get(row.id);
      if (player !== undefined) {
        card.append(line((index + 1) + ". ", playerLink(player)));
      }
    });
    grid.append(card);
  }
  panel.append(grid);
}

function drawOfficials(panel) {
  const people = new Map(save.referees.map(function (referee) { return [referee.id, referee]; }));
  const ratings = getRefereeRatings(save);
  const active = getActiveReferees(save).sort(function (a, b) { return ratings.get(b.id).rating - ratings.get(a.id).rating || a.id - b.id; });
  const grid = make("div", "boards-grid");
  const percent = function (row) { return row.accuracy === null ? "no calls yet" : (row.accuracy * 100).toFixed(1) + "% right"; };

  const race = make("article", "news-paper boards-card");
  race.append(make("h2", "news-paper__name", "Referee of the Year"), make("p", "news-paper__meta", "The best rating of the year (the rating moves from his talent to what he shows on the court as games are worked). At least 10 games."));
  active.slice(0, 5).forEach(function (referee, index) {
    const row = ratings.get(referee.id);
    race.append(line((index + 1) + ". " + getFullName(referee) + " " + Math.round(row.rating) + " (" + row.games + " games, " + percent(row) + ")"));
  });
  grid.append(race);

  const bottom = make("article", "news-paper boards-card");
  bottom.append(make("h2", "news-paper__name", "On thin ice"), make("p", "news-paper__meta", "The three lowest ratings. At the end of the year they are replaced by better free agents."));
  active.slice(-3).reverse().forEach(function (referee, index) {
    const row = ratings.get(referee.id);
    bottom.append(line((index + 1) + ". " + getFullName(referee) + " " + Math.round(row.rating) + " (" + row.games + " games, " + percent(row) + ")"));
  });
  grid.append(bottom);

  const matches = make("article", "news-paper boards-card");
  matches.append(make("h2", "news-paper__name", "The big matches"), make("p", "news-paper__meta", "The best three referees work the biggest match of a round, the next three the next one, and so on. Everyone works once a round."));
  matches.append(line(active.length + " working referees, " + Math.floor(active.length / 3) + " crews."));
  matches.append(line("Career ends at " + Math.round(active.reduce(function (sum, referee) { return sum + (referee.retireAge || 58); }, 0) / Math.max(1, active.length)) + " on average; the oldest working referee is " + Math.max(...active.map(function (referee) { return referee.age; })) + "."));
  grid.append(matches);

  const waiting = getFreeAgentReferees(save).sort(function (a, b) { return b.rating - a.rating || a.id - b.id; });
  const free = make("article", "news-paper boards-card");
  free.append(make("h2", "news-paper__name", "Free agents"), make("p", "news-paper__meta", "Referees without a crew (released, or new). They are hired if they are better than the worst working referee."));
  waiting.slice(0, 5).forEach(function (referee, index) {
    free.append(line((index + 1) + ". " + getFullName(referee) + " " + referee.rating + ", age " + referee.age));
  });
  if (waiting.length === 0) {
    free.append(line("None."));
  }
  grid.append(free);

  const past = make("article", "news-paper boards-card");
  past.append(make("h2", "news-paper__name", "Past Referees of the Year"));
  const awards = (save.refereeAwards || []).slice().reverse().slice(0, 6);
  awards.forEach(function (award) {
    const referee = people.get(award.refereeId);
    past.append(line("Year " + award.year + ": " + (referee === undefined ? "?" : getFullName(referee)) + " (" + award.rating + ")"));
  });
  if (awards.length === 0) {
    past.append(line("Nobody yet."));
  }
  grid.append(past);
  panel.append(grid);
}

if (!save || !save.season) {
  root.append(make("p", "", "No season yet."));
} else {
  const players = new Map(save.playerDatabase.map(function (player) { return [player.id, player]; }));
  root.append(make("h1", "", "Boards, year " + save.year));
  root.append(makeTabs([
    { label: "Foul boards", render: function (panel) { drawFoulBoards(panel, players); } },
    { label: "Officials", render: function (panel) { drawOfficials(panel); } },
  ]));
}
