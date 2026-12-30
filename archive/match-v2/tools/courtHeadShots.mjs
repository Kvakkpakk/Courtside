// Looks at the bitmap head against the SVG head: the same moment of the court drawn both ways, saved as stills (/tmp/head_svg_*.png, /tmp/head_bitmap_*.png) with the pixel difference printed.
// Needs the game served on 8123 and Playwright.   node tools/courtHeadShots.mjs <playwright index.mjs> [save.json]
import fs from "fs";
const [, , playwrightPath, saveFile = "/tmp/gamesave.json"] = process.argv;
const { chromium } = await import(playwrightPath);
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1200, height: 700 }, deviceScaleFactor: 2 })).newPage();
await page.goto("http://localhost:8123/index.html");
await page.evaluate((save) => { for (const key in save) localStorage.setItem(key, save[key]); }, JSON.parse(fs.readFileSync(saveFile, "utf8")));
await page.goto("http://localhost:8123/game.html");
await page.waitForTimeout(800);
await page.selectOption("#home-select", { index: 0 });
await page.selectOption("#away-select", { index: 1 });
await page.selectOption("#mode-select", "sim");
await page.fill("#seed-input", "1001");
await page.click("#game-setup button[type=submit]");
await page.waitForTimeout(1200);
await page.click("#end-button");
await page.waitForTimeout(500);
const times = await page.evaluate(() => {
  const player = document.getElementById("game-court")._player;
  const pick = (kind) => { const s = player.tl.scenes.filter((x) => x.kind === kind); const x = s[Math.floor(s.length / 2)]; return (x.t0 + x.t1) / 2; };
  return { play: pick("picture"), tip: player.tl.scenes.find((x) => x.kind === "tip").t1 - 50 };
});
const host = page.locator("#game-court");
for (const [name, t] of Object.entries(times)) {
  for (const variant of ["svg", "bitmap"]) {
    await page.evaluate(async ({ t, variant }) => {
      const player = document.getElementById("game-court")._player;
      player.goal = undefined;
      player.t = t;
      player.redraw();
      const court = player.court;
      if (variant === "bitmap") {
        for (const [, group] of court.tokens) {
          const face = group.querySelector(".court__face");
          if (face.dataset.original === undefined) face.dataset.original = face.innerHTML;
          const box = face.getAttribute("viewBox");
          const image = new Image();
          await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = reject; image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + box + '" width="128" height="128">' + face.dataset.original + "</svg>"); });
          const canvas = document.createElement("canvas");
          canvas.width = 128;
          canvas.height = 128;
          canvas.getContext("2d").drawImage(image, 0, 0, 128, 128);
          const [vx, vy, vw, vh] = box.split(/[ ,]+/).map(Number);
          face.innerHTML = '<image href="' + canvas.toDataURL("image/png") + '" x="' + vx + '" y="' + vy + '" width="' + vw + '" height="' + vh + '"/>';
        }
      } else {
        for (const [, group] of court.tokens) { const face = group.querySelector(".court__face"); if (face.dataset.original !== undefined) face.innerHTML = face.dataset.original; }
      }
    }, { t, variant });
    await page.waitForTimeout(150);
    await host.screenshot({ path: "/tmp/head_" + variant + "_" + name + ".png" });
  }
}
console.log("done");
await browser.close();
