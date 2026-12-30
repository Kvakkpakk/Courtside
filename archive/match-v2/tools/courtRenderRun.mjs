// Draws whole games on the real screen frame by frame (the clock set by hand) and looks for what the Node check cannot see: errors, a figure drawn at NaN, a missing ball, a
// court without ten players. Needs the game served (python3 -m http.server 8123 in the project folder) and Playwright.
//   node tools/courtRenderRun.mjs <playwright index.mjs> [pairs "0-1,2-3"] [stepMs 120] [save.json]
import fs from "fs";
const [, , playwrightPath, pairArg = "0-1,2-3", stepArg = "120", saveFile = "/tmp/gamesave.json"] = process.argv;
const { chromium } = await import(playwrightPath);
const browser = await chromium.launch();
for (const pair of pairArg.split(",").map((text) => text.split("-").map(Number))) {
  const page = await (await browser.newContext({ viewport: { width: 1000, height: 640 } })).newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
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
  await page.waitForTimeout(1200);
  await page.click("#end-button");
  await page.waitForTimeout(400);
  const result = await page.evaluate((step) => {
    const host = document.getElementById("game-court");
    const player = host._player;
    const court = player.court;
    const problems = {};
    const add = (type, detail) => { if (!problems[type]) problems[type] = { count: 0, first: detail }; problems[type].count += 1; };
    player.goal = undefined;
    let frames = 0;
    for (let t = 0; t < player.tl.endT; t += step) {
      player.t = t;
      try { player.redraw(); } catch (error) { add("exception", String(error.stack).split("\n").slice(0, 2).join(" ") + " t" + Math.round(t)); break; }
      frames += 1;
      const scene = court.scene;
      let onCourt = 0;
      for (const [id, group] of court.tokens) {
        const text = (group._layer || group).style.transform + " " + group.style.transform;
        if (text.includes("NaN") || text === "") add("bad transform", id + " " + text + " scene " + scene.number);
        const role = scene.roles.get(id);
        if (role !== undefined && !role.bench && role.referee === undefined) onCourt += 1;
      }
      if (court.ball.style.transform.includes("NaN") || court.ball.style.transform === "") add("bad ball", court.ball.style.transform + " scene " + scene.number);
      if (scene.kind === "picture" && onCourt !== 10) add("players on court", onCourt + " scene " + scene.number);
    }
    return { frames, scenes: player.tl.scenes.length, problems };
  }, Number(stepArg));
  console.log("pair", pair.join("-"), JSON.stringify(result), errors.join("|") || "no page errors");
  await page.close();
}
await browser.close();
