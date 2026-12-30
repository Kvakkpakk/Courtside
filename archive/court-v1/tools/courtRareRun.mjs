// Finds the rare situations (blocks, timeouts, each kind of steal, fouls, free throws, substitutions) in many fast games, then plays each one in real time with the court checks on.
//   node tools/courtRareRun.mjs <playwright index.mjs> [pairs] [seconds per case] [save.json]
// Each case: the game of that pair and seed is opened, the slider (one step per possession) is put one possession before the situation, Play runs for the given seconds, and the flags of the checks are printed.
import fs from "fs";

const [, , playwrightPath, pairArg = "0-1,2-3,4-5,1-2,3-4,5-6,6-7,0-2,1-3,2-4", secondsArg = "40", saveFile = "/tmp/gamesave.json"] = process.argv;
const { chromium } = await import(playwrightPath);
const base = "http://localhost:8123/";
const pairs = pairArg.split(",").map((pair) => pair.split("-").map(Number));
const seconds = Number(secondsArg);
const only = process.argv.find((a) => a.startsWith("--only="));
const WANT = (only ? only.slice(7).split("+") : ["block", "timeout", "turnover:gamble", "turnover:drive", "turnover:pickAndRoll", "turnover:lowPost", "turnover:carry", "turnover:outlet", "turnover:foul", "turnover:pass", "turnover:inbound", "foul", "freeThrows", "substitution", "combo:ftSub", "combo:ftTimeout", "combo:timeoutSub", "period:Q2", "period:Q3", "period:Q4", "period:OT1"]);

async function open(browser, pair, fast) {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 760 } })).newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  if (fast) {
    await page.addInitScript(() => {
      const real = window.setTimeout.bind(window);
      window.setTimeout = (fn, ms, ...rest) => real(fn, Math.min(ms || 0, 3), ...rest);
      const now = performance.now.bind(performance);
      const start = now();
      performance.now = () => start + (now() - start) * 60;
    });
  }
  await page.goto(base + "index.html");
  const data = JSON.parse(fs.readFileSync(saveFile, "utf8"));
  await page.evaluate((save) => { for (const key in save) localStorage.setItem(key, save[key]); localStorage.setItem("courtChecks", "1"); }, data);
  await page.goto(base + "game.html");
  await page.waitForTimeout(800);
  const teams = await page.evaluate(() => document.querySelectorAll("#home-select option").length);
  if (pair[0] >= teams || pair[1] >= teams) { await page.context().close(); return null; }
  await page.selectOption("#home-select", { index: pair[0] });
  await page.selectOption("#away-select", { index: pair[1] });
  await page.selectOption("#mode-select", "sim");
  await page.fill("#seed-input", String(1000 + pair[0] * 10 + pair[1]));
  await page.click("#game-setup button[type=submit]");
  await page.waitForTimeout(1500);
  return { page, errors };
}

const browser = await chromium.launch();
// 1. Scan (or, with --reuse, the result of an earlier scan in /tmp/rare_found.json).
const found = new Map();
const reuse = process.argv.includes("--reuse") && fs.existsSync("/tmp/rare_found.json");
if (reuse) for (const [key, list] of Object.entries(JSON.parse(fs.readFileSync("/tmp/rare_found.json", "utf8")))) found.set(key, list);
for (const pair of reuse ? [] : pairs) {
  const game = await open(browser, pair, true);
  if (game === null) continue;
  await game.page.click("#play-button");
  let last = -1;
  for (let i = 0; i < 100; i++) {
    await game.page.waitForTimeout(1000);
    const count = await game.page.evaluate(() => [...document.querySelectorAll("*")].find((e) => e._court)._court.drawLog.length);
    if (count === last) break;
    last = count;
  }
  const log = await game.page.evaluate(() => [...document.querySelectorAll("*")].find((e) => e._court)._court.drawLog.map((e) => ({ type: e.type, cause: e.cause, blocked: e.blocked, possession: e.possession, index: e.index })));
  // The combinations (from the engine's events): free throws next to a substitution or a timeout, and the first possession of each period (Q2, Q3, Q4, overtimes).
  const events = await game.page.evaluate(() => [...document.querySelectorAll("*")].find((e) => e._court)._court.eventsRef.map((e) => ({ type: e.type, possession: e.possession, period: e.period })));
  const byPossession = new Map();
  for (const event of events) {
    if (event.possession === undefined) continue;
    if (!byPossession.has(event.possession)) byPossession.set(event.possession, { types: new Set(), period: event.period });
    byPossession.get(event.possession).types.add(event.type);
  }
  const addFound = (key, possession) => {
    if (!found.has(key)) found.set(key, []);
    const list = found.get(key);
    if (list.length < 2 && !list.some((c) => c.pair.join() === pair.join())) list.push({ pair, possession, index: 0 });
  };
  let lastPeriod;
  for (const [possession, info] of [...byPossession].sort((a, b) => a[0] - b[0])) {
    const next = byPossession.get(possession + 1);
    const both = (kind) => info.types.has(kind) || (next !== undefined && next.types.has(kind));
    if (info.types.has("freeThrows") && both("substitution")) addFound("combo:ftSub", possession);
    if (info.types.has("freeThrows") && both("timeout")) addFound("combo:ftTimeout", possession);
    if (info.types.has("timeout") && info.types.has("substitution")) addFound("combo:timeoutSub", possession);
    if (info.period !== undefined && info.period !== lastPeriod && lastPeriod !== undefined) addFound("period:" + info.period, possession);
    lastPeriod = info.period;
  }
  for (const entry of log) {
    const keys = [];
    if (entry.type === "shot" && entry.blocked) keys.push("block");
    if (entry.type === "turnover") keys.push("turnover:" + entry.cause);
    if (["timeout", "foul", "freeThrows", "substitution"].includes(entry.type)) keys.push(entry.type);
    for (const key of keys) {
      if (!found.has(key)) found.set(key, []);
      const list = found.get(key);
      if (list.length < 2 && !list.some((c) => c.pair.join() === pair.join())) list.push({ pair, possession: entry.possession, index: entry.index });
    }
  }
  await game.page.context().close();
  console.log("scanned pair", pair.join("-"), "pictures", log.length);
}
if (!reuse) fs.writeFileSync("/tmp/rare_found.json", JSON.stringify(Object.fromEntries(found)));
console.log("\nfound:", WANT.map((key) => key + " " + (found.has(key) ? found.get(key).map((c) => c.pair.join("-") + "@" + c.possession).join(",") : "NONE")).join("\n       "));

// 2. Play each case in real time.
const done = new Set();
let total = 0;
for (const key of WANT) {
  for (const spot of found.get(key) || []) {
    const caseKey = spot.pair.join("-") + "@" + spot.possession;
    if (done.has(caseKey)) continue;
    done.add(caseKey);
    const game = await open(browser, spot.pair, false);
    if (game === null) continue;
    await game.page.evaluate((target) => { const slider = document.getElementById("position-slider"); slider.value = String(target); slider.dispatchEvent(new Event("input")); }, Math.max(0, spot.possession - 1));
    await game.page.waitForTimeout(500);
    await game.page.click("#play-button");
    await game.page.waitForTimeout(seconds * 1000);
    const result = await game.page.evaluate(() => { const c = [...document.querySelectorAll("*")].find((e) => e._court)._court; return { summary: c.checks.summary(), log: c.drawLog.map((e) => ({ type: e.type, cause: e.cause, blocked: e.blocked, possession: e.possession })) }; });
    const seen = new Set(result.log.map((e) => (e.type === "turnover" ? "turnover:" + e.cause : e.type === "shot" && e.blocked ? "block" : e.type)));
    const reached = key.startsWith("combo:") || key.startsWith("period:") ? result.log.some((e) => e.possession >= spot.possession) : seen.has(key);
    console.log("\n--- " + key + " (" + caseKey + ") real time " + seconds + " s: page errors " + (game.errors.length ? game.errors.join("|") : "none") + "; the situation " + (reached ? "was played" : "was NOT reached") + "; frames " + result.summary.frames + "; flags " + JSON.stringify(result.summary.counts));
    for (const item of result.summary.violations.slice(0, 6)) console.log("    #" + item.index + " (possession " + item.possession + ", " + item.event + ") " + item.type + " " + item.id + ": " + item.detail);
    total += result.summary.violations.length;
    await game.page.context().close();
  }
}
await browser.close();
console.log("\nTOTAL flags:", total);
