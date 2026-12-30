// Uses the game page's own Find control to reach a situation, plays it in real time with the court checks on, and prints what was drawn and flagged.
//   node tools/courtFindRun.mjs <playwright> <label> [times] [seconds] [pair e.g. 0-1] [save.json]
import fs from "fs";
const [, , playwrightPath, label, timesArg = "3", secondsArg = "25", pairArg = "0-1", saveFile = "/tmp/gamesave.json"] = process.argv;
const { chromium } = await import(playwrightPath);
const pair = pairArg.split("-").map(Number);
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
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
await page.fill("#seed-input", String(1000 + pair[0] * 10 + pair[1]));
await page.click("#game-setup button[type=submit]");
await page.waitForTimeout(1500);
await page.selectOption("#find-type", { label });
for (let time = 0; time < Number(timesArg); time++) {
  await page.click("#find-button");
  await page.waitForTimeout(600);
  const before = await page.evaluate(() => { const c = [...document.querySelectorAll("*")].find((e) => e._court)._court; return { log: c.drawLog.length, flags: c.checks.summary().violations.length }; });
  await page.click("#play-button");
  await page.waitForTimeout(Number(secondsArg) * 1000);
  await page.click("#play-button");
  const after = await page.evaluate((b) => { const c = [...document.querySelectorAll("*")].find((e) => e._court)._court; const s = c.checks.summary(); return { drawn: c.drawLog.slice(b.log).map((e) => e.type + (e.cause ? ":" + e.cause : "") + (e.blocked ? "(blocked)" : "")), flags: s.violations.slice(b.flags).map((v) => "#" + v.index + " " + v.event + " " + v.type + " " + v.id + ": " + v.detail) }; }, before);
  console.log("--- " + label + " find " + (time + 1) + " (" + pairArg + "): drawn " + [...new Set(after.drawn)].join(", ") + (errors.length ? " ERRORS " + errors.join("|") : ""));
  for (const flag of after.flags.slice(0, 8)) console.log("    " + flag);
}
await browser.close();
