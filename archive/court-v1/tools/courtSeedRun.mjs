// Plays one seeded game from a possession in real time with the court checks on and prints what was drawn and flagged.
//   node tools/courtSeedRun.mjs <playwright> <pair> <seed> <start possession> [seconds] [save.json]
import fs from "fs";
const [, , playwrightPath, pairArg, seedArg, startArg, secondsArg = "70", saveFile = "/tmp/gamesave.json"] = process.argv;
const { chromium } = await import(playwrightPath);
const pair = pairArg.split("-").map(Number);
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1280, height: 760 } })).newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
await page.goto("http://localhost:8123/index.html");
const data = JSON.parse(fs.readFileSync(saveFile, "utf8"));
await page.evaluate((save) => { for (const key in save) localStorage.setItem(key, save[key]); localStorage.setItem("courtChecks", "1"); }, data);
await page.goto("http://localhost:8123/game.html");
await page.waitForTimeout(800);
await page.selectOption("#home-select", { index: pair[0] });
await page.selectOption("#away-select", { index: pair[1] });
await page.selectOption("#mode-select", "sim");
await page.fill("#seed-input", seedArg);
await page.click("#game-setup button[type=submit]");
await page.waitForTimeout(1500);
await page.evaluate((target) => { const slider = document.getElementById("position-slider"); slider.value = String(target); slider.dispatchEvent(new Event("input")); }, Number(startArg));
await page.waitForTimeout(500);
await page.click("#play-button");
await page.waitForTimeout(Number(secondsArg) * 1000);
const result = await page.evaluate(() => {
  const c = [...document.querySelectorAll("*")].find((e) => e._court)._court;
  const s = c.checks.summary();
  const periods = [...new Set(c.eventsRef.filter((e) => e.possession !== undefined && c.drawLog.some((d) => d.possession === e.possession)).map((e) => e.period))];
  return { counts: s.counts, flags: s.violations.slice(0, 8).map((v) => "#" + v.index + " (possession " + v.possession + ", " + v.event + ") " + v.type + " " + v.id + ": " + v.detail), periods, drawn: c.drawLog.length, lastPossession: c.drawLog[c.drawLog.length - 1].possession };
});
console.log("pair " + pairArg + " seed " + seedArg + " from " + startArg + ": periods drawn " + result.periods.join(",") + ", draws " + result.drawn + ", last possession " + result.lastPossession + ", errors " + (errors.length ? errors.join("|") : "none") + ", flags " + JSON.stringify(result.counts));
for (const flag of result.flags) console.log("    " + flag);
await browser.close();
