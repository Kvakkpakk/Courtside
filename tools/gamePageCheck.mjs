// The game page (game3.html) in a headless browser: the page loads with a saved league and plays a seeded game in each mode without a page error.
// Watch: the court shows the ten men, the score moves, the play by play fills. Whole team (live): a call comes up, an answer is taken, undo gives the call back.
// Instant sim: the box score and the final score are there. Needs playwright. Run with: node tools/gamePageCheck.mjs [playwright path]   (about 40 s)
// One run per batch of changes: more than one run needs Ola's approval first.
console.log("One run per batch of changes: more than one run needs Ola's approval first.");
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { generateLeague } from "../js/generation/teamGenerator.js";

const playwrightPath = process.argv[2] || "/opt/npm-tools/node_modules/playwright/index.mjs";
const root = path.resolve(new URL("..", import.meta.url).pathname);
const TYPES = { ".js": "text/javascript", ".html": "text/html", ".css": "text/css", ".json": "application/json", ".woff2": "font/woff2" };
const server = http.createServer(function (req, res) {
  const file = path.join(root, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.statusCode = 404; res.end(); return; }
  res.setHeader("content-type", TYPES[path.extname(file)] || "application/octet-stream");
  res.end(fs.readFileSync(file));
});
await new Promise(function (resolve) { server.listen(0, resolve); });
const base = "http://localhost:" + server.address().port + "/";

let state = 2026;
Math.random = function () { state = (state + 0x6d2b79f5) >>> 0; let t = state; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const league = generateLeague(16);
const save = { teams: league.teams, playerDatabase: league.players, coaches: league.coaches, commentators: league.commentators, referees: league.referees, year: 1 };

let failed = 0;
function check(name, ok, detail) { console.log((ok ? "ok   " : "FAIL ") + name + (detail === undefined ? "" : "  " + detail)); if (!ok) { failed += 1; } }

const { chromium } = await import(playwrightPath);
const browser = await chromium.launch();
const problems = [];

// A fresh page with the league saved in slot 1, the game page open and the setup form shown.
async function openGame() {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  page.on("pageerror", function (error) { problems.push("page error: " + error.message); });
  page.on("console", function (message) { if (message.type() === "error") { problems.push("console error: " + message.text()); } });
  await page.goto(base + "css/base.css");
  await page.evaluate(async function (s) { const storage = await import("/js/shared/storage.js"); await storage.saveGame(1, s); storage.setCurrentSlot(1); await storage.waitForSaves(); }, save);
  await page.goto(base + "game3.html");
  await page.waitForSelector("#game-content:not([hidden])");
  return { context, page };
}
async function start(page, mode, seed) {
  await page.selectOption("#mode-select", mode);
  await page.fill("#seed-input", String(seed));
  await page.click("#game-setup button[type=submit]");
  await page.waitForSelector("#game-view:not([hidden])", { timeout: 20000 });
}
const text = function (page, selector) { return page.locator(selector).innerText(); };

// Watch: the engine plays, the court and the play by play follow (the court shows the men, the score moves, the play by play fills).
{
  const { context, page } = await openGame();
  await start(page, "watch", 1);
  await page.selectOption("#speed-select", "8");
  await page.waitForFunction(function () { return document.querySelectorAll("#game-court .court3__figure").length >= 10; }, null, { timeout: 20000 }).catch(function () {});
  const figures = await page.locator("#game-court .court3__figure").count();
  check("watch: the court shows the men (at least the ten on the floor)", figures >= 10, figures + " figures");
  check("watch: both team names are on the scoreboard", (await text(page, "#home-name")).trim() !== "" && (await text(page, "#away-name")).trim() !== "");
  await page.click("[data-tab=log]");
  await page.waitForFunction(function () { return document.querySelectorAll("#game-log > *").length >= 3 && /[1-9]/.test(document.querySelector("#score-text").innerText); }, null, { timeout: 20000 }).catch(function () {});
  const lines = await page.locator("#game-log > *").count();
  check("watch: the play by play has lines", lines >= 3, lines + " lines");
  const score = await text(page, "#score-text");
  check("watch: the score has moved", /[1-9]/.test(score), score.replace(/\s+/g, " "));
  await context.close();
}

// Whole team (live): a call comes up, an answer is taken, the game goes on, undo takes it back.
{
  const { context, page } = await openGame();
  await start(page, "team", 2);
  await page.waitForSelector("#call-panel:not([hidden]) .call-panel__option", { timeout: 20000 });
  const first = await text(page, "#call-panel .call-panel__title");
  const options = await page.locator("#call-panel .call-panel__option").count();
  check("team: a call comes up with options", options >= 2, first + ", " + options + " options");
  await page.locator("#call-panel .call-panel__option").first().click();
  await page.waitForSelector("#call-panel:not([hidden]) .call-panel__option", { timeout: 20000 });
  check("team: at the next call the undo button is there", await page.locator("#undo-button").isVisible());
  // The next call comes up when the court has played what happens before it (seconds of play at the set speed), so each one is waited for.
  let answered = 0;
  for (let i = 0; i < 4; i += 1) {
    try {
      await page.waitForSelector("#call-panel:not([hidden]) .call-panel__option", { timeout: 30000 });
    } catch (error) {
      break;
    }
    await page.locator("#call-panel .call-panel__option").first().click();
    answered += 1;
  }
  check("team: the game goes on through more calls", answered >= 3, answered + " answered");
  const titleBefore = await text(page, "#call-panel .call-panel__title").catch(function () { return ""; });
  await page.click("#undo-button");
  await page.waitForTimeout(800);
  const back = await page.locator("#call-panel:not([hidden]) .call-panel__option").count();
  check("team: undo gives the call back", back >= 2, (titleBefore === "" ? "" : "was " + titleBefore + ", ") + "now " + back + " options");
  await context.close();
}

// Instant sim: the replay afterwards, with the box score.
{
  const { context, page } = await openGame();
  await start(page, "sim", 3);
  await page.click("[data-tab=box]");
  await page.waitForFunction(function () { return document.querySelectorAll("#game-box tr").length >= 20; }, null, { timeout: 20000 }).catch(function () {});
  const rows = await page.locator("#game-box tr").count();
  check("sim: the box score has the players of both teams", rows >= 20, rows + " rows");
  await page.fill("#position-slider", "1000");
  await page.dispatchEvent("#position-slider", "input");
  await page.waitForTimeout(800);
  const score = (await text(page, "#score-text")).replace(/\s+/g, " ");
  const numbers = score.match(/\d+/g) || [];
  check("sim: the final score reads as two scores", numbers.length >= 2 && numbers.slice(0, 2).every(function (n) { return Number(n) > 30; }), score);
  await context.close();
}

check("no page error and no console error", problems.length === 0, problems.slice(0, 3).join(" | "));
await browser.close();
server.close();
if (failed > 0) { console.log(failed + " FAILED"); process.exit(1); }
console.log("Game page check passed.");
process.exit(0);
