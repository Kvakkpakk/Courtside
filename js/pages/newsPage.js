import { enableFit, makeTabs, bindKeys } from "../shared/fit.js";
import { loadCurrentGame } from "../shared/storage.js";
import { getFullName } from "../shared/names.js";
import { PAPER_TYPES } from "../../data/media/paperConfig.js";
import { ensureFans, getTeamFans, getFollowers, getAttentionShares } from "../media/fans.js";
import { FAN_VALUES } from "../../data/media/fanConfig.js";
import { createStoryPortrait, createPortraitElement } from "../media/poses.js";

// How many stories of a front page carry a picture (the lead and the next one).
const PORTRAIT_STORIES = 2;

// The papers: the front pages of each issue (one per paper), the journalists, and the preseason predictions against the result.

const save = loadCurrentGame();
const root = document.getElementById("news-page");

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

if (!save || !save.papers || !save.media || save.media.issues.length === 0) {
  root.append(make("p", "", "No front pages yet: the first one comes out after the first tournament."));
} else {
  const issues = save.media.issues;
  const state = { issue: issues.length - 1 };
  const picker = make("div", "news-issues");
  const pagesBox = make("div", "news-pages");
  const side = make("div", "news-side");
  

  function typeLabel(paper) {
    return PAPER_TYPES.find(function (type) { return type.id === paper.type; }).label;
  }

  function drawIssue() {
    pagesBox.replaceChildren();
    const issue = issues[state.issue];
    for (const page of issue.pages) {
      const paper = save.papers.find(function (entry) { return entry.id === page.paperId; });
      const card = make("article", "news-paper");
      const head = make("header", "news-paper__head");
      head.append(make("h2", "news-paper__name", paper.name), make("p", "news-paper__meta", typeLabel(paper)));
      card.append(head);
      page.stories.forEach(function (story, index) {
        const journalist = save.journalists.find(function (entry) { return entry.id === story.journalistId; });
        const item = make("div", index === 0 ? "news-story news-story--lead" : "news-story");
        const title = make("h3", "news-story__headline");
        if (story.playerId !== null) {
          const link = make("a", "", story.headline);
          link.href = "player.html?id=" + story.playerId;
          title.append(link);
        } else if (story.teamId !== null) {
          const link = make("a", "", story.headline);
          link.href = "team.html?id=" + story.teamId;
          title.append(link);
        } else {
          title.textContent = story.headline;
        }
        item.append(title);
        if (index < PORTRAIT_STORIES) {
          const picture = createStoryPortrait(save, story, page.paperId + "|" + state.issue);
          if (picture !== null) {
            const holder = make("div", "news-story__portrait");
            holder.append(createPortraitElement(picture));
            item.append(holder);
          }
        }
        if (story.blurb) {
          item.append(make("p", "news-story__blurb", story.blurb));
        }
        item.append(make("p", "news-story__by", "By " + getFullName(journalist) + (story.readers === undefined ? "" : " · " + story.readers.toLocaleString("en-US") + " readers")));
        card.append(item);
      });
      pagesBox.append(card);
    }
  }

  // The issues one at a time (no scrolling, Ola): previous and next, with the keys , and . as well.
  function goIssue(index) {
    if (index < 0 || index >= issues.length) {
      return;
    }
    state.issue = index;
    drawPicker();
    drawIssue();
  }

  function drawPicker() {
    picker.replaceChildren();
    const previous = make("button", "season-chip", "\u25C0 ,");
    previous.type = "button";
    previous.disabled = state.issue === 0;
    previous.addEventListener("click", function () { goIssue(state.issue - 1); });
    const next = make("button", "season-chip", ". \u25B6");
    next.type = "button";
    next.disabled = state.issue === issues.length - 1;
    next.addEventListener("click", function () { goIssue(state.issue + 1); });
    picker.append(previous, make("strong", "news-issues__label", issues[state.issue].label + " (" + (state.issue + 1) + " of " + issues.length + ")"), next);
  }
  bindKeys({ ",": function () { goIssue(state.issue - 1); }, ".": function () { goIssue(state.issue + 1); } }, "news-issues");

  const sections = [];
  let target = side;
  function startSection(label) {
    target = make("div", "news-grid");
    sections.push({ label: label, element: target });
  }

  function addTable(heading, labels, rows) {
    const block = make("div", "news-block");
    block.append(make("h2", "", heading));
    const table = make("table", "season-table");
    const header = make("tr");
    labels.forEach(function (label, index) {
      header.append(make("th", index === 0 ? "" : "num", label));
    });
    table.append(header);
    for (const cells of rows) {
      const row = make("tr");
      cells.forEach(function (cell, index) {
        row.append(make("td", index === 0 ? "" : "num", String(cell)));
      });
      table.append(row);
    }
    block.append(table);
    target.append(block);
  }

  // The readers and the fans (js/media/fans.js): the papers ranked by what the fans of this save read, and the fans themselves.
  function drawFans() {
    const fans = ensureFans(save);
    const format = function (number) { return number.toLocaleString("en-US"); };
    startSection("Readers");
    const ranked = save.papers.slice().sort(function (a, b) { return fans.paperShare[b.id] - fans.paperShare[a.id]; });
    addTable("The papers by readers", ["Paper", "Share of fans", "Readers, last issue", "Most read article"], ranked.map(function (paper) {
      const entry = fans.papers[paper.id];
      return [paper.name, (fans.paperShare[paper.id] * 100).toFixed(1) + "%", entry === undefined ? "-" : format(entry.last), entry === undefined || entry.best === null ? "-" : entry.best.headline + " (" + format(entry.best.readers) + ")"];
    }));
    let top = null;
    for (const entry of Object.values(fans.papers)) {
      if (entry.best !== null && (top === null || entry.best.readers > top.readers)) {
        top = entry.best;
      }
    }
    if (top !== null) {
      target.append(make("p", "", "Most read article so far: " + top.headline + ", " + format(top.readers) + " readers (" + top.label + ")."));
    }
    startSection("Fans");
    target.append(make("h2", "", "The fans"));
    target.append(make("p", "", "The fan pool of this league is " + format(fans.size) + ". It stands for the fans as a whole: a value of 80 means about 80% of them care about that."));
    if (fans.history && fans.history.length > 0) {
      target.append(make("p", "", "The pool by season: " + fans.history.map(function (entry) { return "year " + entry.year + ": " + format(entry.size); }).join(", ") + "."));
    }
    if (save.leagueCrisis) {
      target.append(make("p", "", "The league is in a fan crisis. The fans who care most about " + save.leagueCrisis.worst.join(" and ") + " got the least."));
    }
    const bars = make("div", "wizard-bars");
    for (const value of FAN_VALUES.slice().sort(function (a, b) { return fans.values[b.id] - fans.values[a.id]; })) {
      const row = make("div", "fan-bar");
      row.title = value.text;
      const fill = make("span", "fan-bar__fill");
      fill.style.width = fans.values[value.id] + "%";
      row.append(make("span", "fan-bar__label", value.label), make("span", "fan-bar__track"), make("strong", "", String(fans.values[value.id])));
      row.querySelector(".fan-bar__track").append(fill);
      bars.append(row);
    }
    target.append(bars);
    const teams = save.teams.slice().sort(function (a, b) { return getTeamFans(save, b.id) - getTeamFans(save, a.id); });
    addTable("Biggest fan bases", ["Team", "Fans"], teams.slice(0, 5).map(function (team) { return [team.name, format(getTeamFans(save, team.id))]; }));
    startSection("Followers and jerseys");
    const shares = getAttentionShares(save);
    const players = save.playerDatabase.filter(function (player) { return !player.prospect; }).map(function (player) { return { player: player, followers: getFollowers(save, player, shares) }; }).sort(function (a, b) { return b.followers - a.followers; });
    const sellers = save.playerDatabase.filter(function (player) { return fans.players && fans.players[player.id] && fans.players[player.id].jerseyTotal > 0; });
    if (sellers.length > 0) {
      const latest = Math.max(...save.playerDatabase.map(function (player) { const record = fans.players && fans.players[player.id]; return record ? Math.max(0, ...Object.keys(record.jerseys).map(Number)) : 0; }));
      addTable("Jersey sales, year " + latest, ["Player", "Jerseys"], sellers.slice().sort(function (a, b) { return (fans.players[b.id].jerseys[latest] || 0) - (fans.players[a.id].jerseys[latest] || 0); }).slice(0, 8).map(function (player) { return [getFullName(player), format(fans.players[player.id].jerseys[latest] || 0)]; }));
      addTable("Jersey sales, all time", ["Player", "Jerseys"], sellers.slice().sort(function (a, b) { return fans.players[b.id].jerseyTotal - fans.players[a.id].jerseyTotal; }).slice(0, 8).map(function (player) { return [getFullName(player), format(fans.players[player.id].jerseyTotal)]; }));
      addTable("Team jerseys, year " + latest + " and all time", ["Team", "This year", "All time"], save.teams.slice().sort(function (a, b) { return (fans.teams[b.id].jerseys[latest] || 0) - (fans.teams[a.id].jerseys[latest] || 0); }).slice(0, 8).map(function (team) { return [team.name, format(fans.teams[team.id].jerseys[latest] || 0), format(fans.teams[team.id].jerseyTotal)]; }));
    }
    addTable("Most followed players", ["Player", "Followers"], players.slice(0, 8).map(function (entry) { return [getFullName(entry.player), format(entry.followers)]; }));
  }

  function drawSide() {
    sections.length = 0;
    drawFans();
    startSection("Journalists");
    target.append(make("h2", "", "The journalists"));
    const table = make("table", "season-table");
    const header = make("tr");
    for (const label of ["Journalist", "Paper", "Reputation", "Front-page leads"]) {
      header.append(make("th", label === "Reputation" || label === "Front-page leads" ? "num" : "", label));
    }
    table.append(header);
    for (const journalist of save.journalists.slice().sort(function (a, b) { return b.reputation - a.reputation; })) {
      const paper = save.papers.find(function (entry) { return entry.id === journalist.paperId; });
      const row = make("tr");
      row.append(make("td", "", getFullName(journalist)), make("td", "", paper.name), make("td", "num", journalist.reputation.toFixed(0)), make("td", "num", String(journalist.leads)));
      table.append(row);
    }
    target.append(table);

    const season = save.season;
    startSection("Predictions");
    target.append(make("h2", "", "The preseason predictions"));
    if (season.expected) {
      const table2 = make("table", "season-table");
      const head2 = make("tr");
      for (const label of ["Team", "Expected", season.accuracy ? "Finished" : ""]) {
        head2.append(make("th", label === "Team" ? "" : "num", label));
      }
      table2.append(head2);
      const order = Object.keys(season.expected).map(Number).sort(function (a, b) { return season.expected[a] - season.expected[b]; });
      for (const id of order) {
        const team = save.teams.find(function (entry) { return entry.id === id; });
        const row = make("tr");
        const name = make("td", "");
        const link = make("a", "", team.name);
        link.href = "team.html?id=" + id;
        name.append(link);
        row.append(name, make("td", "num", String(season.expected[id])), make("td", "num", season.accuracy ? String(season.accuracy.teams[id].actual) : ""));
        table2.append(row);
      }
      target.append(table2);
    }
  }

  drawPicker();
  drawIssue();
  drawSide();
  const front = make("div", "");
  front.append(picker, pagesBox);
  root.replaceChildren(makeTabs([{ label: "Front pages", element: front }].concat(sections), { id: "news" }));
}
