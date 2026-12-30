// How long does each page take to start with a big save? Run it with the game served on port 8123:
//   node tools/pageLoadTime.mjs /opt/npm-tools/node_modules/playwright/index.mjs /tmp/gamesave.json [out.json]
// For Chromium at 1x and 4x CPU slowdown and for WebKit: puts the save in IndexedDB, then loads every page 3 times and records the time until the load event
// and the time loadCurrentGame() takes (the read of the save from IndexedDB, parsed). The median is reported.
// Written for the question "is a single-page shell worth building?" (docs/planned/redo-and-refactor.md section 5).
import fs from "node:fs";

const playwrightPath = process.argv[2];
const savePath = process.argv[3];
const outPath = process.argv[4];
const { chromium, webkit } = await import(playwrightPath);
const saveFile = JSON.parse(fs.readFileSync(savePath, "utf8"));
const saveSlot = JSON.parse(saveFile.gameSave1);
const BASE = "http://localhost:8123/";
const PAGES = ["home.html", "season.html", "team.html", "news.html", "office.html", "boards.html", "playerDatabase.html", "looks.html", "settings.html", "game.html", "match.html"];
const median = (values) => values.slice().sort((a, b) => a - b)[Math.floor(values.length / 2)];

async function measure(engine, name, slowdown) {
  const browser = await engine.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  // A page with no script of its own that moves on (the home page may redirect): any static file of the same origin serves to run code in.
  await page.goto(BASE + "css/base.css");
  await page.evaluate(async (save) => {
    const storage = await import("/js/shared/storage.js");
    await storage.saveGame(1, save);
    storage.setCurrentSlot(1);
    await storage.waitForSaves();
  }, saveSlot);
  if (slowdown > 1 && name === "chromium") {
    const client = await context.newCDPSession(page);
    await client.send("Emulation.setCPUThrottlingRate", { rate: slowdown });
  }
  const result = { engine: name, slowdown, loadCurrentGameMs: 0, pages: {} };
  const reads = [];
  for (let run = 0; run < 5; run++) {
    reads.push(await page.evaluate(async () => {
      const storage = await import("/js/shared/storage.js");
      const started = performance.now();
      await storage.loadCurrentGame();
      return performance.now() - started;
    }));
  }
  result.loadCurrentGameMs = Math.round(median(reads));
  for (const file of PAGES) {
    const loads = [];
    for (let run = 0; run < 3; run++) {
      const started = Date.now();
      await page.goto(BASE + file, { waitUntil: "load" });
      await page.waitForTimeout(250);
      const timing = await page.evaluate(() => {
        const nav = performance.getEntriesByType("navigation")[0];
        return nav === undefined ? 0 : nav.loadEventEnd;
      });
      loads.push(timing > 0 ? timing : Date.now() - started);
    }
    result.pages[file] = Math.round(median(loads));
  }
  result.errors = errors.slice(0, 3);
  await browser.close();
  return result;
}

const results = [];
results.push(await measure(chromium, "chromium", 1));
results.push(await measure(chromium, "chromium", 4));
results.push(await measure(webkit, "webkit", 1));
console.log("save size", Math.round(JSON.stringify(saveSlot).length / 1024) + " KB (year " + saveSlot.year + ")");
for (const result of results) {
  console.log(result.engine + " " + result.slowdown + "x: loadCurrentGame " + result.loadCurrentGameMs + " ms; page load event (ms): " + JSON.stringify(result.pages) + (result.errors.length > 0 ? " ERRORS " + JSON.stringify(result.errors) : ""));
}
if (outPath !== undefined) {
  fs.writeFileSync(outPath, JSON.stringify({ date: new Date().toISOString().slice(0, 10), saveKilobytes: Math.round(JSON.stringify(saveSlot).length / 1024), results }, null, 1));
}
