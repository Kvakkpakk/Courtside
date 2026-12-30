// Finds seeds whose game goes to overtime: the page shows "Possession n of N" after setup, and N is above 204 (a game of four quarters is 200 to 204) when there is an overtime.
//   node tools/overtimeScan.mjs <playwright> [pair 0-1] [first seed] [last seed] [save.json]
import fs from "fs";
const [, , playwrightPath, pairArg = "0-1", fromArg = "1", toArg = "60", saveFile = "/tmp/gamesave.json"] = process.argv;
const { chromium } = await import(playwrightPath);
const pair = pairArg.split("-").map(Number);
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1280, height: 760 } })).newPage();
await page.goto("http://localhost:8123/index.html");
const data = JSON.parse(fs.readFileSync(saveFile, "utf8"));
await page.evaluate((save) => { for (const key in save) localStorage.setItem(key, save[key]); }, data);
const found = [];
for (let seed = Number(fromArg); seed <= Number(toArg); seed++) {
  await page.goto("http://localhost:8123/game.html");
  await page.waitForTimeout(500);
  await page.selectOption("#home-select", { index: pair[0] });
  await page.selectOption("#away-select", { index: pair[1] });
  await page.selectOption("#mode-select", "sim");
  await page.fill("#seed-input", String(seed));
  await page.click("#game-setup button[type=submit]");
  await page.waitForTimeout(900);
  const text = await page.evaluate(() => { const el = [...document.querySelectorAll("*")].find((e) => e.children.length === 0 && /^Possession \d+ of \d+/.test(e.textContent)); return el === undefined ? "" : el.textContent; });
  const total = Number((text.match(/of (\d+)/) || [])[1]);
  if (total > 204) { found.push({ seed, total }); console.log("overtime: seed " + seed + " (" + total + " possessions)"); }
}
console.log("checked seeds " + fromArg + " to " + toArg + ", overtime in " + found.length);
await browser.close();
