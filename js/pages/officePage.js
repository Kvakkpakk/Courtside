import { enableFit, makeTabs, makePager } from "../shared/fit.js";
import { loadCurrentGame, saveGame, getCurrentSlot } from "../shared/storage.js";
import { getShortName, getFullName } from "../shared/names.js";
import { getPlayerValue } from "../league/value.js";
import { ensureTraits, TRAITS } from "../league/personality.js";
import { getChain, getBondLabels, getMorale, getRelation, getTradeWillingness, getAcquireWillingness, describeLevel, startOrder, carryOutOrder, removeFromBlock, getGoAround, makePromise, ensureStaff } from "../league/command.js";
import { GM_ARGUES, GM_AGREES, GM_PERSUADED, GM_CARRIES_OUT } from "../../data/league/commandLines.js";
import { PROMISE_KINDS } from "../../data/league/commandConfig.js";
import { getCoachLikes } from "../league/seasonMode.js";
import { MODES } from "../../data/league/modeConfig.js";
import { fillSlots } from "../media/text.js";

// The owner's office: the owner directs the GM (trade block, wanted block) in a dialogue where the GM can argue, and makes promises. The chain is owner → GM → coach.
const save = loadCurrentGame();
const root = document.getElementById("office-page");
const seat = save ? save.seat : undefined;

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

if (!save || !seat || (seat.kind !== "owner" && seat.kind !== "sandbox")) {
  root.append(make("p", "", "The office is for the owner seat."));
} else {
  ensureStaff(save);
  const team = save.teams.find(function (entry) { return entry.id === seat.teamIds[0]; });
  const state = { order: null, line: "", message: "", otherTeam: null };

  function persist() {
    saveGame(getCurrentSlot(), save);
  }

  function pick(list, key) {
    let n = 0;
    for (const char of key) {
      n = (n * 31 + char.charCodeAt(0)) % 9973;
    }
    return list[n % list.length];
  }

  let target = root;
  let openTab = 0;
  function draw() {
    root.replaceChildren();
    const tabs = [];
    function section(label) {
      target = make("div", "office-section");
      tabs.push({ label: label, element: target });
    }
    target = root;
    const chain = getChain(save, team.id);
    target.append(make("h1", "", team.name + ": the office"));
    if (state.message) {
      target.append(make("p", "pcard__line", state.message));
    }
    section("People");

    const people = make("table", "season-table");
    const head = make("tr");
    for (const label of ["Role", "Name", "Morale", "With the owner", "Loyalty to you", "Grudge"].concat(TRAITS.map(function (trait) { return trait.label; }))) {
      head.append(make("th", "", label));
    }
    people.append(head);
    for (const [role, person, kind] of [["Owner (you)", chain.owner, "owner"], ["GM", chain.gm, "gm"], ["Coach", chain.coach, "coach"]]) {
      const row = make("tr");
      const traits = ensureTraits(person, kind);
      row.append(make("td", "", role), make("td", "", getFullName(person)), make("td", "num", String(getMorale(person))), make("td", "num", person === chain.owner ? "" : String(getRelation(save, person.id, chain.owner.id))), make("td", "", person === chain.owner ? "" : getBondLabels(save, person.id, chain.owner.id).loyalty), make("td", "", person === chain.owner ? "" : getBondLabels(save, person.id, chain.owner.id).grudge));
      for (const trait of TRAITS) {
        row.append(make("td", "num", String(traits[trait.id])));
      }
      people.append(row);
    }
    target.append(people);
    const tag = save.season.modes === undefined ? undefined : save.season.modes[team.id];
    if (tag !== undefined) {
      const likes = getCoachLikes(chain.coach).slice(0, 3).map(function (entry) { return MODES.find(function (mode) { return mode.id === entry.mode; }).label; });
      target.append(make("p", "pcard__line", "Season tag: " + MODES.find(function (mode) { return mode.id === tag.mode; }).label + (tag.current !== undefined && tag.current !== tag.mode ? ", now playing as " + MODES.find(function (mode) { return mode.id === tag.current; }).label.toLowerCase() : "") + (tag.hopeful === true ? ", in the final push for the Cup" : "") + " (expected finish " + tag.rank + "). The coach likes: " + likes.join(", then ") + "."));
    }

    if (state.order !== null) {
      section("Dialogue");
      openTab = tabs.length - 1;
      drawDialogue(chain);
    }

    section("The blocks");
    target.append(make("h2", "", "Trade block"));
    drawBlock("tradeBlock", "Nobody is on the block.");
    target.append(make("h2", "", "Wanted block"));
    drawBlock("wantedBlock", "Nobody is wanted.");

    section("Your players");
    const table = make("table", "season-table");
    const header = make("tr");
    for (const label of ["Player", "Value", "GM would trade him", "Morale", "Going around", ""]) {
      header.append(make("th", "", label));
    }
    table.append(header);
    const roster = save.playerDatabase.filter(function (player) { return player.teamId === team.id; }).sort(function (a, b) { return getPlayerValue(b) - getPlayerValue(a); });
    for (const player of roster) {
      const row = make("tr");
      const going = getGoAround(save, player);
      row.append(make("td", "", getShortName(player)), make("td", "num", getPlayerValue(player).toFixed(1)), make("td", "", describeLevel(getTradeWillingness(save, team, player))), make("td", "num", String(getMorale(player))), make("td", "", going === null ? "" : "to the " + going));
      const cell = make("td");
      if (!(team.tradeBlock || []).includes(player.id)) {
        const button = make("button", "season-button season-button--small", "Put on the block");
        button.addEventListener("click", function () { startDialogue(player.id, "block"); });
        cell.append(button);
      }
      row.append(cell);
      table.append(row);
    }
    target.append(table);

    section("Ask for a player");
    target.append(make("h2", "", "Wanted player"));
    const form = make("div", "trade-form");
    const teamSelect = make("select");
    for (const other of save.teams.filter(function (entry) { return entry.id !== team.id; })) {
      const option = make("option", "", other.name);
      option.value = String(other.id);
      teamSelect.append(option);
    }
    const playerSelect = make("select");
    function fillPlayers() {
      playerSelect.replaceChildren();
      const players = save.playerDatabase.filter(function (player) { return player.teamId === Number(teamSelect.value); }).sort(function (a, b) { return getPlayerValue(b) - getPlayerValue(a); });
      for (const player of players) {
        const option = make("option", "", getShortName(player) + " (" + getPlayerValue(player).toFixed(1) + ")");
        option.value = String(player.id);
        playerSelect.append(option);
      }
    }
    teamSelect.addEventListener("change", fillPlayers);
    fillPlayers();
    const want = make("button", "season-button season-button--small", "Tell the GM to go for him");
    want.addEventListener("click", function () { startDialogue(Number(playerSelect.value), "want"); });
    form.append(teamSelect, playerSelect, want);
    target.append(form);

    section("Promises");
    drawPromises(chain, roster);
    root.append(makeTabs(tabs, { id: "office", start: Math.min(openTab, tabs.length - 1), onOpen: function (index) { openTab = index; } }));
  }

  function startDialogue(playerId, kind) {
    const order = startOrder(save, team.id, playerId, kind);
    const player = save.playerDatabase.find(function (entry) { return entry.id === playerId; });
    const slots = { who: getShortName(player), level: describeLevel(order.willingness) };
    let line;
    if (!order.gmArgues) {
      line = pick(GM_AGREES, "agree" + playerId);
    } else {
      line = fillSlots(pick(GM_ARGUES[kind], kind + playerId + save.year), slots);
    }
    state.order = order;
    state.line = line;
    draw();
  }

  function drawDialogue(chain) {
    const order = state.order;
    const player = save.playerDatabase.find(function (entry) { return entry.id === order.playerId; });
    const box = make("div", "cap");
    box.append(make("h2", "", (order.kind === "block" ? "Sell " : "Get ") + getShortName(player)));
    box.append(make("p", "pcard__line", getShortName(chain.gm) + ": \u201C" + state.line + "\u201D"));
    if (order.gmArgues) {
      box.append(make("p", "pcard__line", "That is " + order.levelsAway + (order.levelsAway === 1 ? " level" : " levels") + " away from what he would do. If you insist he loses " + order.hit + " morale and the two of you lose " + order.relationHit + " in relationship. Chance he can talk you round: " + Math.round(order.argueChance * 100) + "%."));
    }
    const insist = make("button", "season-button season-button--small", order.gmArgues ? "Insist" : "Do it");
    insist.addEventListener("click", function () {
      const result = carryOutOrder(save, order, "insist");
      state.message = (order.persuaded ? pick(GM_PERSUADED, "p" + order.playerId) : pick(GM_CARRIES_OUT, "c" + order.playerId)) + " " + result.text;
      state.order = null;
      persist();
      draw();
    });
    const back = make("button", "season-button season-button--small", "Back down");
    back.addEventListener("click", function () {
      state.message = carryOutOrder(save, order, "backDown").text;
      state.order = null;
      persist();
      draw();
    });
    box.append(insist, back);
    target.append(box);
  }

  function drawBlock(list, empty) {
    const ids = team[list] || [];
    if (ids.length === 0) {
      target.append(make("p", "pcard__line", empty));
      return;
    }
    for (const id of ids) {
      const player = save.playerDatabase.find(function (entry) { return entry.id === id; });
      if (player === undefined) {
        continue;
      }
      const row = make("p", "pcard__line", getShortName(player) + " ");
      const button = make("button", "season-button season-button--small", "Take off");
      button.addEventListener("click", function () {
        removeFromBlock(save, team.id, id);
        persist();
        draw();
      });
      row.append(button);
      target.append(row);
    }
  }

  function drawPromises(chain, roster) {
    target.append(make("h2", "", "Promises"));
    const form = make("div", "trade-form");
    const to = make("select");
    for (const player of roster) {
      const option = make("option", "", getShortName(player));
      option.value = String(player.id);
      to.append(option);
    }
    const kind = make("select");
    for (const entry of PROMISE_KINDS) {
      const option = make("option", "", entry);
      option.value = entry;
      kind.append(option);
    }
    const terms = make("input");
    terms.placeholder = "Terms, for example 30 minutes a game";
    const minutes = make("input");
    minutes.type = "number";
    minutes.min = "1";
    minutes.max = "48";
    minutes.value = "30";
    minutes.title = "Minutes a game (for a minutes promise)";
    const button = make("button", "season-button season-button--small", "Promise");
    button.addEventListener("click", function () {
      const extra = kind.value === "minutes" ? { minutes: Number(minutes.value) } : {};
      makePromise(save, chain.owner.id, Number(to.value), kind.value, kind.value === "minutes" ? minutes.value + " minutes a game" : terms.value || kind.value, extra);
      persist();
      draw();
    });
    form.append(to, kind, minutes, terms, button);
    target.append(form);
    const lines = [];
    for (const entry of save.promiseReport || []) {
      const player = save.playerDatabase.find(function (item) { return item.id === entry.promise.toId; });
      lines.push("Last season: " + (player ? getShortName(player) : "?") + ", " + entry.promise.terms + ": " + entry.result + (entry.text ? ", " + entry.text : ""));
    }
    const mine = save.promises.filter(function (entry) { return entry.fromId === chain.owner.id; });
    for (const promise of mine) {
      const player = save.playerDatabase.find(function (entry) { return entry.id === promise.toId; });
      lines.push("Year " + promise.year + ": " + (player ? getShortName(player) : "?") + ", " + promise.kind + ": " + promise.terms + " (" + promise.state + ")");
    }
    // Long lists are in pages (no scrolling): PageUp and PageDown.
    target.append(makePager({
      count: function () { return lines.length; },
      rowHeight: 28,
      renderPage: function (body, from, to) {
        for (let index = from; index < to; index++) {
          const line = make("p", "pcard__line", lines[index]);
          line.dataset.row = "1";
          body.append(line);
        }
      }
    }));
  }

  draw();
}
