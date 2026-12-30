// Checks of the engine-3 game page (game3.html, js/pages/gameView3.js) in a headless browser. Run with: node tools/game3PageCheck.mjs
// Serves the repo itself, puts a generated league in storage, and plays: an instant sim (lines, score, box, lineups tabs), a whole-team game answered through 12 prompts with one undo
// (the prompt comes back, the log shrinks to what was shown), a locked player, and a watch game that plays on its own. No script errors in any.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "/opt/npm-tools/node_modules/playwright/index.mjs";
import { generateLeague } from "../js/generation/teamGenerator.js";

const root = path.resolve(new URL("..", import.meta.url).pathname);
const TYPES = { ".js": "text/javascript", ".html": "text/html", ".css": "text/css", ".json": "application/json", ".woff2": "font/woff2" };
const server = http.createServer(function (req, res) {
  const url = new URL(req.url, "http://x");
  const file = path.join(root, decodeURIComponent(url.pathname));
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.statusCode = 404; res.end(); return; }
  res.setHeader("content-type", TYPES[path.extname(file)] || "application/octet-stream");
  res.end(fs.readFileSync(file));
});
await new Promise(function (resolve) { server.listen(0, resolve); });
const base = "http://localhost:" + server.address().port + "/";
let seed = 11;
Math.random = function () { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const league = generateLeague(16);
const save = { teams: league.teams, playerDatabase: league.players, coaches: league.coaches, commentators: league.commentators, referees: league.referees, year: 1 };

let failed = 0;
function check(name, ok) { console.log((ok ? "ok   " : "FAIL ") + name); if (!ok) { failed += 1; } }

const browser = await chromium.launch();
async function open(mode) {
  const page = await (await browser.newContext({ viewport: { width: 1400, height: 850 } })).newPage();
  const errors = [];
  page.on("pageerror", function (error) { errors.push(String(error)); });
  await page.goto(base + "css/base.css");
  await page.evaluate(async function (s) { const storage = await import("/js/shared/storage.js"); await storage.saveGame(1, s); storage.setCurrentSlot(1); await storage.waitForSaves(); }, save);
  await page.goto(base + "game.html?engine=3");
  await page.waitForURL(/game3\.html/);
  await page.waitForSelector("#game-content:not([hidden])");
  await page.selectOption("#mode-select", mode);
  return { page, errors };
}
// The blocks below are independent (each opens its own browser context), so they run a few at a time: most of their time is waiting for a game to play (30 Dec, Ola: the check took 275 s one after the other).
const tasks = [];
const PARALLEL = 4;
const count = async function (page, selector) { return page.locator(selector).count(); };

tasks.push(async function () {
  const { page, errors } = await open("sim");
  await page.click("#game-setup button[type=submit]");
  await page.waitForSelector("#game-log p", { state: "attached" });
  await page.waitForTimeout(500);
  check("sim: the log has lines and the score is shown", (await count(page, "#game-log p")) > 100 && /\d+ - \d+/.test(await page.textContent("#score-text")));
  check("sim: the menus start closed and the strip under the court shows the last three lines", !(await page.locator("#game-drawer").isVisible()) && (await count(page, "#court-lines p")) === 3);
  await page.click('[data-tab="log"]');
  check("sim: the play by play opens over the court and a second click closes it", (await page.locator("#game-log").isVisible()) && (await page.locator("#game-court").isVisible()) && (await page.click('[data-tab="log"]'), !(await page.locator("#game-drawer").isVisible())));
  await page.click('[data-tab="box"]');
  check("sim: the box score has two tables", (await count(page, "#game-box table")) === 2);
  await page.click('[data-tab="lineups"]');
  check("sim: the lineups show ten men", (await count(page, "#lineup-panel li")) === 10);
  await page.click('[data-tab="lineups"]');
  check("sim: ten figures on the court", (await count(page, ".court3__figure")) >= 10);
  check("sim: no script errors", errors.length === 0);
  if (errors.length > 0) { console.log(errors.slice(0, 3)); }
});
tasks.push(async function () {
  const { page, errors } = await open("team");
  await page.click("#game-setup button[type=submit]");
  let answered = 0;
  let undone = false;
  for (let i = 0; i < 160 && answered < 12; i++) {
    const buttons = page.locator("#call-panel .call-panel__option");
    if ((await buttons.count()) === 0 || !(await page.locator("#call-panel").isVisible())) { await page.waitForTimeout(400); continue; }
    if (answered === 6 && !undone && (await page.locator("#undo-button").isVisible())) {
      const before = await count(page, "#game-log p");
      await page.click("#undo-button");
      await page.waitForTimeout(800);
      undone = true;
      check("team: undo takes the last answer back and the prompt returns", (await page.locator("#call-panel").isVisible()) && (await count(page, "#game-log p")) <= before);
      continue;
    }
    if (answered === 3) {
      check("team: a call that is due takes the place of an open menu and the menu is not shown behind it", (await page.locator("#tab-log").isHidden()) && (await page.locator("#game-drawer").isVisible()));
    }
    if (answered === 2) {
      await page.click('[data-tab="log"]');
      check("team: with a menu open the call panel is still the one shown when a call is due", (await page.locator("#call-panel").isVisible()) && (await page.locator("#tab-log").isHidden()));
      await page.click('[data-tab="log"]');
    }
    await buttons.first().click();
    answered += 1;
    await page.waitForTimeout(300);
  }
  check("team: 12 answers given (with 4x speed it takes a while) " + answered, answered === 12);
  check("team: no script errors", errors.length === 0);
  if (errors.length > 0) { console.log(errors.slice(0, 3)); }
});
tasks.push(async function () {
  const { page, errors } = await open("lock");
  await page.click("#game-setup button[type=submit]");
  await page.waitForTimeout(2500);
  check("lock: the game plays to a prompt or on its own and shows lines", (await count(page, "#game-log p")) >= 1);
  check("lock: no script errors", errors.length === 0);
});
tasks.push(async function () {
  const { page, errors } = await open("watch");
  await page.click("#game-setup button[type=submit]");
  await page.selectOption("#speed-select", "8");
  await page.waitForTimeout(12000);
  const lines = await count(page, "#game-log p");
  check("watch: the court plays on its own and the lines come", lines > 5);
  check("watch: no script errors", errors.length === 0);
});
// The view of the court: automatic shows both views over a game; the setting forces one.
tasks.push(async function () {
  const shownViews = async function (page) {
    return page.evaluate(function () {
      const half = document.querySelector(".court3--half");
      const full = document.querySelector(".court3:not(.court3--half)");
      // During a move the old view is still there but invisible (opacity 0): it does not count.
      const on = function (root) { return root !== null && root.style.display !== "none" && root.style.opacity !== "0"; };
      return { half: on(half), full: on(full) };
    });
  };
  const { page, errors } = await open("watch");
  await page.click("#game-setup button[type=submit]");
  await page.selectOption("#speed-select", "8");
  const seen = { half: false, full: false };
  let both = false;
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(300);
    const now = await shownViews(page);
    both = both || (now.half && now.full);
    seen.half = seen.half || now.half;
    seen.full = seen.full || now.full;
  }
  check("view auto: the game shows the half court and the full court, never both at once (" + JSON.stringify(seen) + ")", seen.half && seen.full && !both);
  check("view auto: no script errors", errors.length === 0);
  for (const forced of ["full", "half"]) {
    const second = await open("watch");
    await second.page.evaluate(async function (view) { const controls = await import("/js/shared/controls.js"); const value = controls.loadControls(); value.courtView = view; controls.saveControls(value); }, forced);
    await second.page.click("#game-setup button[type=submit]");
    await second.page.selectOption("#speed-select", "8");
    let wrong = false;
    for (let i = 0; i < 20; i++) {
      await second.page.waitForTimeout(300);
      const now = await shownViews(second.page);
      wrong = wrong || now[forced === "full" ? "half" : "full"] || !now[forced];
    }
    check("view " + forced + ": the setting forces the " + forced + " court all game", !wrong);
    // The lines under the court start at the edge of the court's picture (30 Dec, Ola): the colored surround of the floor in the shown view; the strip has its left edge and its width.
    // Sampled over several seconds at 8x: the half court turns from one end to the other with the possessions, and the strip must stay where the picture's edge is.
    let strip = null;
    let worst = 0;
    let off = 0;
    let longest = 0;
    let run = 0;
    for (let i = 0; i < 25; i++) {
      await second.page.waitForTimeout(200);
      strip = await second.page.evaluate(function (selector) {
        const surround = document.querySelector(selector + " rect").getBoundingClientRect();
        const court = document.querySelector("#game-court").getBoundingClientRect();
        const lines = document.querySelector(".court-strip").getBoundingClientRect();
        const left = Math.max(surround.left, court.left);
        return { edge: left, width: Math.min(surround.right, court.right) - left, stripLeft: lines.left, stripWidth: lines.width, courtLeft: court.left };
      }, forced === "half" ? ".court3--half" : ".court3:not(.court3--half)");
      const miss = Math.max(Math.abs(strip.stripLeft - strip.edge), Math.abs(strip.stripWidth - strip.width));
      worst = Math.max(worst, miss);
      run = miss > 2 ? run + 1 : 0;
      off += miss > 2 ? 1 : 0;
      longest = Math.max(longest, run);
    }
    check("view " + forced + ": the lines under the court start at the court's picture and are as wide, in 25 samples over 5 s (" + off + " off, longest run " + longest + ", worst " + Math.round(worst) + " px; " + Math.round(strip.stripLeft - strip.courtLeft) + " px in)", (forced === "half" ? off === 0 : longest <= 3) && (forced !== "half" || strip.stripLeft - strip.courtLeft > 20));
    // (The full court's world turns by 180 degrees with the possessions, and the drawn surround moves while it does; a few samples during a turn are off by that.)
    check("view " + forced + ": no script errors", second.errors.length === 0);
  }
});
// The page of a game (30 Dec, Ola): no page header (Home and Main menu are buttons with the scoreboard and the menu buttons); on a wide, high window they stand in a column at the left with the replay
// controls and the court at their right; on a narrow window the scoreboard is a row on top and the controls are under the court.
tasks.push(async function () {
  const geometry = function (page) {
    return page.evaluate(function () {
      const box = function (selector) { const r = document.querySelector(selector).getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, height: r.height }; };
      return { side: document.querySelector("#game-view").classList.contains("game-screen--side"), score: box(".game-scoreboard"), controls: box("#replay-controls"), court: box("#game-court"), hub: box("#game-screen-hub"), scrolls: document.documentElement.scrollHeight > window.innerHeight + 1 };
    });
  };
  for (const size of [{ width: 1400, height: 850, side: true }, { width: 1100, height: 780, side: true }, { width: 800, height: 700, side: false }]) {
    const { page, errors } = await open("watch");
    await page.setViewportSize({ width: size.width, height: size.height });
    await page.evaluate(async function () { const controls = await import("/js/shared/controls.js"); const value = controls.loadControls(); value.courtView = "half"; controls.saveControls(value); });
    await page.click("#game-setup button[type=submit]");
    await page.waitForTimeout(800);
    const now = await geometry(page);
    const where = size.width + " px wide";
    check("game page (" + where + "): the page header is gone and the three menu buttons are with the scoreboard", (await page.locator(".top-bar").isHidden()) && (await count(page, ".game-scoreboard .game-tabs__tab")) === 3);
    // Settings, New game, Home and Main menu are in the main menu: closed at first, the menu button and Esc open and close it, a click outside closes it.
    const menuOpen = function () { return page.locator("#main-menu").isVisible(); };
    const closedAtFirst = !(await menuOpen()) && (await count(page, "#main-menu a[href='./home.html']")) === 1 && (await count(page, "#main-menu a[href='./index.html']")) === 1 && (await count(page, "#main-menu a[href='./settings.html']")) === 1 && (await count(page, "#main-menu #new-game-button")) === 1;
    await page.click("#menu-button");
    const opened = await menuOpen();
    await page.keyboard.press("Escape");
    const closedByEsc = !(await menuOpen());
    await page.keyboard.press("Escape");
    const openedByEsc = await menuOpen();
    await page.mouse.click(size.width - 5, size.height - 5);
    const closedOutside = !(await menuOpen());
    check("game page (" + where + "): the main menu is closed at first, the menu button opens it, Esc closes and opens it, a click outside closes it", closedAtFirst && opened && closedByEsc && openedByEsc && closedOutside);
    const small = await page.evaluate(function () { return ["#restart-button", "#play-button", "#skip-button"].map(function (selector) { const r = document.querySelector(selector).getBoundingClientRect(); return Math.round(r.width) + "x" + Math.round(r.height); }); });
    check("game page (" + where + "): the replay buttons are small icon buttons (" + small.join(", ") + ") and the play button changes with a click", small.every(function (text) { const [w, h] = text.split("x").map(Number); return w <= 48 && h <= 48; }) && (await (async function () { const before = await page.locator("#play-button").getAttribute("aria-label"); await page.click("#play-button"); const after = await page.locator("#play-button").getAttribute("aria-label"); return before !== after; })()));
    if (size.side) {
      check("game page (" + where + "): the scoreboard and the controls are in a column at the left (right edges " + Math.round(now.score.right) + " and " + Math.round(now.controls.right) + "), the court at its right (from " + Math.round(now.court.left) + ")", now.side && now.score.right <= now.court.left && now.controls.right <= now.court.left && now.controls.top >= now.score.bottom - 1);
      check("game page (" + where + "): the court takes the height the scoreboard row used to (" + Math.round(now.court.height) + " px high), nothing scrolls, the column fits (controls end at " + Math.round(now.controls.bottom) + " of " + size.height + ")", now.court.height >= size.height - 160 && !now.scrolls && now.controls.bottom <= size.height);
    } else {
      check("game page (" + where + "): too narrow for the column: the scoreboard is a row on top, the controls under the court (" + now.side + ")", !now.side && now.score.bottom <= now.court.top + 1 && now.controls.top >= now.court.bottom - 1);
    }
    check("game page (" + where + "): no script errors", errors.length === 0);
  }
});
// The settings of the left column (31 Dec, Ola): the latest lines in the column instead of under the court, and the column hidden (a floating menu button and the menus in its menu).
tasks.push(async function () {
  const setup = async function (change) {
    const { page, errors } = await open("watch");
    await page.setViewportSize({ width: 1400, height: 850 });
    await page.evaluate(async function (patch) { const controls = await import("/js/shared/controls.js"); const value = controls.loadControls(); Object.assign(value, patch); value.courtView = "half"; controls.saveControls(value); }, change);
    await page.click("#game-setup button[type=submit]");
    await page.waitForTimeout(800);
    return { page, errors };
  };
  const rect = function (page, selector) {
    return page.evaluate(function (sel) { const r = document.querySelector(sel).getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height }; }, selector);
  };
  {
    const { page, errors } = await setup({ linesPlace: "side" });
    await page.click("#skip-button");
    await page.waitForTimeout(600);
    const lines = await rect(page, "#side-lines");
    const court = await rect(page, "#game-court");
    const inside = await page.evaluate(function () { return document.querySelector("#side-lines #court-lines") !== null && document.querySelector(".court-strip #court-lines") === null; });
    const shown = await count(page, "#court-lines .game-log__line");
    const noScroll = await page.evaluate(function () { return document.documentElement.scrollHeight <= window.innerHeight + 1; });
    check("lines in the column: the lines are in the left column (right edge " + Math.round(lines.right) + ", court from " + Math.round(court.left) + "), " + shown + " lines, nothing scrolls", inside && lines.right <= court.left && lines.height > 100 && shown > 3 && shown <= 14 && noScroll);
    check("lines in the column: no script errors", errors.length === 0);
  }
  {
    const { page, errors } = await setup({ hideSideColumn: true });
    const view = await page.evaluate(function () { return document.querySelector("#game-view").className; });
    const court = await rect(page, "#game-court");
    const score = await rect(page, ".game-scoreboard");
    const controls = await rect(page, "#replay-controls");
    check("column hidden: the court has the whole width (from " + Math.round(court.left) + ", " + Math.round(court.width) + " px), the score is a small box over its corner (" + Math.round(score.width) + " px wide), the controls are under the court", view.includes("game-screen--bare") && court.left < 40 && court.width > 1300 && score.width < 260 && score.top < court.top + 80 && controls.top >= court.bottom - 1);
    await page.click("#menu-button");
    const items = await page.evaluate(function () { return [...document.querySelectorAll("#main-menu [role=menuitem]")].filter(function (n) { return n.offsetParent !== null; }).map(function (n) { return n.textContent.trim(); }); });
    check("column hidden: the menu button's menu has Play by play, Lineups, Box score and Show the left column (" + items.join(", ") + ")", ["Show the left column", "Play by play", "Lineups", "Box score", "Settings", "Home"].every(function (t) { return items.includes(t); }));
    await page.click("#main-menu [data-tab=box]");
    check("column hidden: the menu's Box score opens the box score and the menu closes", (await page.locator("#game-box").isVisible()) && !(await page.locator("#main-menu").isVisible()));
    await page.click("#menu-button");
    await page.click("#column-toggle");
    const back = await page.evaluate(function () { return document.querySelector("#game-view").classList.contains("game-screen--side") && JSON.parse(localStorage.getItem(Object.keys(localStorage).find(function (k) { return k.toLowerCase().includes("control"); }))).hideSideColumn === false; });
    check("column hidden: Show the left column brings the column back and the choice is kept", back);
    await page.click("#menu-button");
    await page.click("#column-toggle");
    await page.reload();
    await page.waitForTimeout(500);
    check("column hidden: hiding it is kept after a reload", await page.evaluate(function () { return document.querySelector("#game-view").classList.contains("game-screen--bare") || document.querySelector("#game-view").hidden; }));
    check("column hidden: no script errors", errors.length === 0);
  }
});
// Hover and click on the figures (31 Dec, Ola): the name shows on hover, a click opens the player card in a new tab; in the half and the full view.
for (const forced of ["half", "full"]) {
tasks.push(async function () {
  const { page, errors } = await open("watch");
  await page.setViewportSize({ width: 1400, height: 850 });
  await page.evaluate(async function (view) { const controls = await import("/js/shared/controls.js"); const value = controls.loadControls(); value.courtView = view; controls.saveControls(value); }, forced);
  await page.click("#game-setup button[type=submit]");
  await page.waitForTimeout(800);
  await page.click("#skip-button");
  await page.waitForTimeout(500);
  // The figure that is on top at a spot of the first figure's picture that is on the screen (figures can overlap, and one of another bench can lie outside the picture of the half court: its spot hits nothing).
  const found = await page.evaluate(function () {
    for (const node of document.querySelectorAll(".court3__figure[data-figure]")) {
      const r = node.getBoundingClientRect();
      const at = { x: r.left + r.width / 2, y: r.top + r.height * 0.4 };
      const hit = document.elementFromPoint(at.x, at.y);
      const top = hit === null ? null : hit.closest(".court3__figure");
      if (top !== null) { return { spot: at }; }
    }
    return null;
  });
  const spot = found === null ? { x: 0, y: 0 } : found.spot;
  await page.mouse.move(spot.x, spot.y);
  const under = await page.evaluate(function (at) { const hit = document.elementFromPoint(at.x, at.y); const node = hit === null ? null : hit.closest(".court3__figure"); return node === null ? null : { id: node.dataset.figure, name: node.dataset.name, content: getComputedStyle(node, "::after").content }; }, spot);
  const id = under === null ? null : under.id;
  const name = under === null ? "" : under.name;
  const content = under === null ? "" : under.content;
  const popupPromise = page.waitForEvent("popup", { timeout: 5000 }).catch(function () { return null; });
  await page.mouse.click(spot.x, spot.y);
  const popup = await popupPromise;
  check("figures (" + forced + " view): hover shows the name (" + name + ", " + content + ", " + (popup === null ? "no popup" : popup.url()) + ") and a click opens the player card of id " + id, /^[A-Z]\. \S+/.test(name) && content === '"' + name + '"' && popup !== null && popup.url().endsWith("player.html?id=" + id));
  // The bench players sit: everybody of the rosters who is not on the court is a seated figure (cut off at the legs), each at a seat of his own.
  const seated = await page.evaluate(function () {
    const nodes = [...document.querySelectorAll(".court3__figure[data-figure]")];
    const off = nodes.filter(function (n) { return n.querySelector("svg").style.display === "none"; });
    // A man gets one bench picture for each seat look he has sat in (player3.js getBench: sitting and sitting with a towel), so two or more svgs mean he is drawn on the bench (30 Dec: two men had both looks, 3 svgs).
    return { all: nodes.length, cut: off.length, bench: off.filter(function (n) { return n.querySelectorAll("svg").length >= 2; }).length, ids: new Set(off.map(function (n) { return n.dataset.figure; })).size };
  });
  check("figures (" + forced + " view): the bench players are drawn on the benches in the warm-up picture (" + seated.bench + " of " + seated.cut + " seated, " + seated.all + " figures)", seated.cut >= 12 && seated.bench === seated.cut && seated.ids === seated.cut && seated.all - seated.cut >= 10 && seated.all - seated.cut <= 12);
  check("figures (" + forced + " view): no script errors", errors.length === 0);
});
}
// The Looks page, "In game" tab: the court in both views with the ten figures, and the page does not scroll (piece 5 of the vertical half court).
tasks.push(async function () {
  const { page, errors } = await open("watch");
  await page.goto(base + "looks.html");
  await page.getByText("In game", { exact: true }).click();
  await page.waitForSelector(".looks__court .court3");
  check("looks: the in-game tab shows the full court with ten figures", (await count(page, ".looks__court .court3--half")) === 0 && (await count(page, ".looks__court .court3__figure")) >= 10);
  await page.locator("select").last().selectOption("half");
  await page.waitForSelector(".looks__court .court3--half");
  check("looks: the view menu shows the half court with ten figures", (await count(page, ".looks__court .court3__figure")) >= 10);
  check("looks: the page does not scroll in either view", await page.evaluate(function () { return document.documentElement.scrollHeight <= window.innerHeight; }));
  check("looks: no script errors", errors.length === 0);
});
// The dock setting: the menu stands beside the court (never over it) and a click on the open menu does not close it.
tasks.push(async function () {
  const { page, errors } = await open("watch");
  await page.evaluate(async function () { const controls = await import("/js/shared/controls.js"); const value = controls.loadControls(); value.dockPanels = true; controls.saveControls(value); });
  await page.click("#game-setup button[type=submit]");
  await page.waitForTimeout(1500);
  const boxes = async function () { return { court: await page.locator("#game-court").boundingBox(), drawer: await page.locator("#game-drawer").boundingBox() }; };
  let place = await boxes();
  check("dock: the log is open at once and stands beside the court, not over it", (await page.locator("#game-log").isVisible()) && place.drawer !== null && place.drawer.x >= place.court.x + place.court.width - 1);
  await page.click('[data-tab="box"]');
  await page.click('[data-tab="box"]');
  check("dock: a second click on the open menu leaves it open", (await page.locator("#game-box").isVisible()) && (await page.locator("#game-log").isHidden()));
  check("dock: no script errors", errors.length === 0);
});
let nextTask = 0;
await Promise.all(Array.from({ length: PARALLEL }, async function () { while (nextTask < tasks.length) { const mine = tasks[nextTask]; nextTask += 1; await mine(); } }));
await browser.close();
server.close();
console.log(failed === 0 ? "All game3 page checks passed." : failed + " FAILED");
process.exit(failed === 0 ? 0 : 1);
