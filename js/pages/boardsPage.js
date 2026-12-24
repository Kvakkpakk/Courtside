import { loadCurrentGame } from "../shared/storage.js";
import { getShortName } from "../shared/names.js";
import { BOARDS, getBoard } from "../season/foulBoards.js";

// The league boards in a folder system (Ola): folders on the left (Defensive > Foul boards), the boards of the open folder on the right. More folders come with more boards.
const save = loadCurrentGame();
const root = document.getElementById("boards-page");

const FOLDERS = [
  { id: "defensive", label: "Defensive", children: [{ id: "fouls", label: "Foul boards", boards: BOARDS }] },
];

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

if (!save || !save.season) {
  root.append(make("p", "", "No season yet."));
} else {
  const state = { folder: "fouls" };
  const players = new Map(save.playerDatabase.map(function (player) { return [player.id, player]; }));
  function draw() {
    root.replaceChildren();
    root.append(make("h1", "", "Boards, year " + save.year));
    const layout = make("div", "news-pages");
    const tree = make("div", "news-side");
    for (const folder of FOLDERS) {
      tree.append(make("h2", "", folder.label));
      for (const child of folder.children) {
        const button = make("button", "season-button season-button--small", child.label);
        button.addEventListener("click", function () { state.folder = child.id; draw(); });
        tree.append(button);
      }
    }
    const content = make("div", "news-pages");
    const open = FOLDERS.flatMap(function (folder) { return folder.children; }).find(function (child) { return child.id === state.folder; });
    for (const board of open.boards) {
      const card = make("article", "news-paper");
      card.append(make("h2", "news-paper__name", board.label), make("p", "news-paper__meta", board.text));
      const rows = getBoard(save.season, board, 10);
      if (rows.length === 0) {
        card.append(make("p", "pcard__line", "Nobody yet."));
      }
      rows.forEach(function (row, index) {
        const player = players.get(row.id);
        const line = make("p", "pcard__line", (index + 1) + ". ");
        if (player !== undefined) {
          const link = make("a", "", getShortName(player));
          link.href = "player.html?id=" + player.id;
          line.append(link);
        }
        line.append(" " + row.text);
        card.append(line);
      });
      content.append(card);
    }
    layout.append(tree, content);
    root.append(layout);
  }
  draw();
}
