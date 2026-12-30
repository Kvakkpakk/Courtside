// Fast run of whole games; lists every drawn picture in which two figures on the court are closer than a limit (from the draw log), with their ids and flags.
//   node tools/courtOverlapScan.mjs <playwright> [pairs] [limit feet] [save.json]
import fs from "fs";
const [, , playwrightPath, pairArg = "0-1,2-3,4-5", limitArg = "0.5", saveFile = "/tmp/gamesave.json"] = process.argv;
const { chromium } = await import(playwrightPath);
const browser = await chromium.launch();
for (const pair of pairArg.split(",").map((p) => p.split("-").map(Number))) {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  await page.addInitScript(() => {
    const real = window.setTimeout.bind(window);
    window.setTimeout = (fn, ms, ...rest) => real(fn, Math.min(ms || 0, 3), ...rest);
    const now = performance.now.bind(performance);
    const start = now();
    performance.now = () => start + (now() - start) * 60;
  });
  await page.goto("http://localhost:8123/index.html");
  const data = JSON.parse(fs.readFileSync(saveFile, "utf8"));
  await page.evaluate((save) => { for (const key in save) localStorage.setItem(key, save[key]); }, data);
  await page.goto("http://localhost:8123/game.html");
  await page.waitForTimeout(800);
  await page.selectOption("#home-select", { index: pair[0] });
  await page.selectOption("#away-select", { index: pair[1] });
  await page.selectOption("#mode-select", "sim");
  await page.fill("#seed-input", String(1000 + pair[0] * 10 + pair[1]));
  await page.click("#game-setup button[type=submit]");
  await page.waitForTimeout(1500);
  await page.click("#play-button");
  let last = -1;
  for (let i = 0; i < 100; i++) {
    await page.waitForTimeout(1000);
    const count = await page.evaluate(() => [...document.querySelectorAll("*")].find((e) => e._court)._court.drawLog.length);
    if (count === last) break;
    last = count;
  }
  const found = await page.evaluate((limit) => {
    const log = [...document.querySelectorAll("*")].find((e) => e._court)._court.drawLog;
    const out = [];
    for (const entry of log) {
      const people = entry.places.filter((p) => !String(p[0]).startsWith("referee") && !p[4] && Number(p[0]) === Number(p[0]));
      for (let a = 0; a < people.length; a++) for (let b = a + 1; b < people.length; b++) {
        const d = Math.hypot(people[a][1] - people[b][1], people[a][2] - people[b][2]);
        if (d < limit) out.push({ index: entry.index, possession: entry.possession, type: entry.type, cause: entry.cause, a: people[a], b: people[b], d: Math.round(d * 100) / 100, ts: entry.turnStarts, full: entry.full });
      }
    }
    return { pictures: log.length, out };
  }, Number(limitArg));
  console.log("pair " + pair.join("-") + ": pictures " + found.pictures + ", closer than " + limitArg + " ft: " + found.out.length);
  for (const item of found.out.slice(0, 25)) console.log("  #" + item.index + " poss " + item.possession + " " + item.type + (item.cause ? ":" + item.cause : "") + " d=" + item.d + " " + JSON.stringify(item.a) + " " + JSON.stringify(item.b) + (item.ts ? " turn" : "") + (item.full ? " full" : ""));
  await page.context().close();
}
await browser.close();
