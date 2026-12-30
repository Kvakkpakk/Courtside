// Stills of the vertical half court (js/court3/halfCourt3.js) at moments of a real game, next to the full court of the same moment: node tools/court3HalfShot.mjs [playwright path] [out folder]
// Serves the repo itself, plays one game in the browser, picks moments (a pick and roll, a drive, a shot) and writes PNGs. For looking at, no pass or fail.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
const playwrightPath = process.argv[2] || "/opt/npm-tools/node_modules/playwright/index.mjs";
const outDir = process.argv[3] || "/tmp";
const root = new URL("..", import.meta.url).pathname;
const server = http.createServer(function (req, res) {
  const file = path.join(root, decodeURIComponent(req.url.split("?")[0]));
  fs.readFile(file, function (error, data) {
    if (error) { res.writeHead(404); res.end(); return; }
    const types = { ".js": "text/javascript", ".html": "text/html", ".css": "text/css", ".json": "application/json" };
    res.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream" });
    res.end(data);
  });
}).listen(8126);
const { chromium } = await import(playwrightPath);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
await page.goto("http://localhost:8126/slice3.html");
const shots = await page.evaluate(async () => {
  const { generateLeague } = await import("/js/generation/teamGenerator.js");
  const { buildMatchSetup } = await import("/js/season/matchSummary.js");
  const { runGame } = await import("/js/match3/flow/runGame.js");
  const { createGameRecord } = await import("/js/court3/gameRecord.js");
  const { getTurns, createTurnMap } = await import("/js/court3/timeline3.js");
  const { createHalfCourt3, HALF_ASPECT } = await import("/js/court3/halfCourt3.js");
  const { createCourt3 } = await import("/js/court3/render3.js");
  const { getCourt } = await import("/js/generation/court.js");
  const { getLook } = await import("/js/generation/look.js");
  const league = generateLeague(8);
  const ids = [...new Set(league.players.map((p) => p.teamId))].filter((x) => x != null);
  const roster = (id) => league.players.filter((p) => p.teamId === id);
  const home = roster(ids[0]), away = roster(ids[1]);
  const result = runGame(buildMatchSetup({ home, away }, { seed: 5 }));
  const record = createGameRecord(result.log);
  const map = createTurnMap(getTurns(record), record.duration);
  const marks = record.getMarks();
  const events = record.getEvents();
  const picks = [];
  for (const type of ["pickAndRoll", "drive", "shot", "isolation"]) {
    const mark = marks.filter((m) => m.type === type && m.ms > 60000)[2];
    if (mark !== undefined) { picks.push({ type, ms: mark.ms }); }
  }
  document.body.innerHTML = "";
  document.body.style.cssText = "background:#111;margin:0";
  const out = [];
  const style = getCourt({ id: ids[0] });
  const players = { home, away };
  const details = (id) => { const p = home.concat(away).find((x) => x.id === id); return { number: getLook(p).number, age: p.age, heat: 0, expression: "neutral" }; };
  picks.forEach((pick, index) => {
    const angle = map.at(map.toClock(pick.ms)).angle;
    const wrap = document.createElement("div");
    wrap.id = "shot" + index;
    wrap.style.cssText = "display:flex;gap:16px;padding:8px;align-items:flex-start";
    const halfBox = document.createElement("div");
    halfBox.style.cssText = "width:560px;aspect-ratio:" + HALF_ASPECT + ";position:relative";
    const fullBox = document.createElement("div");
    fullBox.style.cssText = "width:680px;aspect-ratio:106/65;position:relative";
    wrap.append(halfBox, fullBox);
    document.body.append(wrap);
    createHalfCourt3(halfBox, { players, style, details }).draw(record.sample(pick.ms), angle);
    createCourt3(fullBox, { players, style, details }).draw(record.sample(pick.ms), angle);
    out.push({ id: wrap.id, type: pick.type, ms: pick.ms, angle });
  });
  return out;
});
for (const shot of shots) {
  await page.locator("#" + shot.id).screenshot({ path: path.join(outDir, "half_" + shot.type + ".png") });
  console.log(shot.type, "ms", Math.round(shot.ms), "angle", shot.angle.toFixed(0));
}
console.log("errors", errors.slice(0, 4));
await browser.close();
server.close();
