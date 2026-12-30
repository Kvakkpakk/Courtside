// Finds rare situations in a game and films them as a strip of stills: node tools/courtSceneShots.mjs <playwright index.mjs> <kind> [seed] [out.png] [save.json]
// kinds: block, steal, intercept, freeThrows, tip, timeout, substitution, miss (a miss with the rebound), made, foul. The strip has 8 stills from the start of the scene to its end.
import fs from "fs";
const [, , playwrightPath, kind = "block", seedArg = "1001", out = "/tmp/strip.png", saveFile = "/tmp/gamesave.json"] = process.argv;
const { chromium } = await import(playwrightPath);
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1000, height: 640 } })).newPage();
await page.goto("http://localhost:8123/index.html");
await page.evaluate((save) => { for (const key in save) localStorage.setItem(key, save[key]); }, JSON.parse(fs.readFileSync(saveFile, "utf8")));
await page.goto("http://localhost:8123/game.html");
await page.waitForTimeout(800);
await page.selectOption("#home-select", { index: 0 });
await page.selectOption("#away-select", { index: 1 });
await page.selectOption("#mode-select", "sim");
await page.fill("#seed-input", seedArg);
await page.click("#game-setup button[type=submit]");
await page.waitForTimeout(1200);
await page.click("#end-button");
await page.waitForTimeout(400);
const found = await page.evaluate((wanted) => {
  const player = document.getElementById("game-court")._player;
  const match = (scene) => {
    const event = scene.event;
    if (wanted === "tip") return scene.type === "tip";
    if (wanted === "turn") return scene.turnStarts === true;
    if (wanted === "timeout" || wanted === "substitution") return scene.type === wanted;
    if (event === undefined) return false;
    if (wanted === "block") return event.type === "shot" && event.blocked === true;
    if (wanted === "steal") return event.type === "turnover" && event.stealerId != null && event.receiverId == null;
    if (wanted === "intercept") return event.type === "turnover" && event.stealerId != null && event.receiverId != null;
    if (wanted === "freeThrows") return event.type === "freeThrows";
    if (wanted === "miss") return event.type === "shot" && !event.made && !event.blocked;
    if (wanted === "made") return event.type === "shot" && event.made;
    if (wanted === "drive") return event.type === "drive";
    if (wanted === "pickAndRoll") return event.type === "pickAndRoll";
    if (wanted === "lowPost") return event.type === "lowPost";
    if (wanted === "double") return (event.type === "lowPost" || event.type === "highPost") && event.doubledBy != null;
    if (wanted === "cut") return event.type === "offBall" && event.kind === "cut";
    if (wanted === "screen") return event.type === "offBall" && event.kind === "screen";
    if (wanted === "gamble") return event.type === "gamble";
    if (wanted === "turn") return scene.turnStarts === true;
    if (wanted === "foul") return event.type === "foul";
    return false;
  };
  const list = player.tl.scenes.filter(match);
  // The one whose actor moves most in the scene (a drive with no move shows nothing), else the third.
  const moved = (item) => {
    const before = player.tl.scenes[item.number - 1];
    const id = item.event && String(item.event.playerId);
    if (before === undefined || id === undefined || item.turnStarts) return 0;
    const a = before.places.get(id), b = item.places.get(id);
    return a === undefined || b === undefined ? 0 : Math.hypot(a.x - b.x, a.y - b.y);
  };
  const movers = ["drive", "cut", "screen", "pickAndRoll"].includes(wanted) ? list.slice().sort((x, y) => moved(y) - moved(x)) : list;
  const scene = ["drive", "cut", "screen", "pickAndRoll"].includes(wanted) ? movers[0] : list[Math.min(list.length - 1, 2)];
  return scene === undefined ? undefined : { t0: scene.t0, t1: scene.t1, n: list.length, number: scene.number };
}, kind);
if (found === undefined) { console.log("none found"); process.exit(0); }
const shots = [];
for (let i = 0; i < 8; i++) {
  const t = found.t0 + ((found.t1 - found.t0) * i) / 7 - (i === 7 ? 1 : 0);
  await page.evaluate((time) => { const p = document.getElementById("game-court")._player; p.goal = undefined; p.t = time; p.redraw(); }, t);
  const path = "/tmp/strip" + i + ".png";
  await page.locator("#game-court").screenshot({ path });
  shots.push(path);
}
console.log(kind, JSON.stringify(found));
fs.writeFileSync("/tmp/strip.list", shots.join("\n"));
await browser.close();
