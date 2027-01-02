// Render checks of both court views: built moments are drawn in the half court and the full court in a headless browser, and what is on the
// page is measured: all ten figures inside the picture and not cut off (corners, the edge of the picture), the ball at its holder's hands (held), inside the picture (loose) or gone
// (no ball). Run with: node tools/court3RenderCheck.mjs [playwright path]. Needs playwright.
// One run per batch of changes: more than one run needs Ola's approval first.
console.log("One run per batch of changes: more than one run needs Ola's approval first.");
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
const playwrightPath = process.argv[2] || "/opt/npm-tools/node_modules/playwright/index.mjs";
const root = new URL("..", import.meta.url).pathname;
const server = http.createServer(function (req, res) {
  const file = path.join(root, decodeURIComponent(req.url.split("?")[0]));
  fs.readFile(file, function (error, data) {
    if (error) { res.writeHead(404); res.end(); return; }
    const types = { ".js": "text/javascript", ".html": "text/html", ".css": "text/css", ".json": "application/json" };
    res.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream" });
    res.end(data);
  });
}).listen(8128);
let failed = 0;
function check(name, ok) { console.log((ok ? "ok   " : "FAIL ") + name); if (!ok) { failed += 1; } }
const { chromium } = await import(playwrightPath);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
const errors = [];
page.on("pageerror", function (e) { errors.push(e.message); });
await page.goto("http://localhost:8128/slice3.html");
const results = await page.evaluate(async function () {
  const { generateLeague } = await import("/js/generation/teamGenerator.js");
  const { createHalfCourt3, HALF_ASPECT } = await import("/js/court3/halfCourt3.js");
  const { createCourt3 } = await import("/js/court3/render3.js");
  const { getCourt } = await import("/js/generation/court.js");
  const { getLook } = await import("/js/generation/look.js");
  const league = generateLeague(8);
  const ids = [...new Set(league.players.map(function (p) { return p.teamId; }))].filter(function (x) { return x !== null && x !== undefined; });
  const roster = function (id) { return league.players.filter(function (p) { return p.teamId === id; }).slice(0, 5); };
  const players = { home: roster(ids[0]), away: roster(ids[1]) };
  const all = players.home.concat(players.away);
  const style = getCourt({ id: ids[0] });
  const details = function (id) { const p = all.find(function (x) { return x.id === id; }); return { number: getLook(p).number, age: p.age, heat: 0, expression: "neutral" }; };
  // The ten places at the end the right basket (rim at x = 88.75) is at: the corners, the wings, the top, the blocks, the high post, the rim, and one at the farthest place of the picture (94 - COURT3_HALF_VIEW.shownFeet = 54).
  const spots = [[92, -24], [92, 24], [75, -18], [75, 18], [66, 0], [84, -6], [84, 6], [76, 0], [88, 0], [54, 24]];
  const sampleOf = function (mirror, ball) {
    const men = all.map(function (p, i) { return { id: p.id, x: mirror ? 94 - spots[i][0] : spots[i][0], y: mirror ? -spots[i][1] : spots[i][1] }; });
    const holder = ball.holder === undefined ? undefined : men[ball.holder];
    return { players: men, ball: ball.none ? null : (holder === undefined ? { x: mirror ? 94 - ball.x : ball.x, y: mirror ? -ball.y : ball.y } : { x: holder.x, y: holder.y }) };
  };
  const balls = { corner: { holder: 0 }, middle: { holder: 9 }, rim: { holder: 8 }, loose: { x: 70, y: 3 }, none: { none: true } };
  const out = [];
  for (const view of ["half", "full"]) {
    for (const mirror of [false, true]) {
      for (const [ballName, ball] of Object.entries(balls)) {
        document.body.innerHTML = "";
        const box = document.createElement("div");
        box.style.cssText = view === "half" ? "width:560px;aspect-ratio:" + HALF_ASPECT + ";position:relative" : "width:680px;aspect-ratio:106/65;position:relative";
        document.body.append(box);
        const court = view === "half" ? createHalfCourt3(box, { players, style, details }) : createCourt3(box, { players, style, details });
        const sample = sampleOf(mirror, ball);
        court.draw(sample, mirror ? 180 : 0);
        const rootRect = box.firstElementChild.getBoundingClientRect();
        const rectOf = function (element) {
          const rects = [element, ...element.querySelectorAll("*")].map(function (node) { return node.getBoundingClientRect(); }).filter(function (r) { return r.width > 0 && r.height > 0; });
          return { left: Math.min(...rects.map(function (r) { return r.left; })), right: Math.max(...rects.map(function (r) { return r.right; })), top: Math.min(...rects.map(function (r) { return r.top; })), bottom: Math.max(...rects.map(function (r) { return r.bottom; })) };
        };
        const figures = [...box.querySelectorAll(".court3__figure")].filter(function (el) { return all.some(function (p) { return String(p.id) === el.dataset.figure; }); });
        const cut = figures.filter(function (el) { const r = rectOf(el); return r.left < rootRect.left - 1 || r.right > rootRect.right + 1 || r.top < rootRect.top - 1 || r.bottom > rootRect.bottom + 1; }).map(function (el) { return el.dataset.figure; });
        const ballEl = box.querySelector(".court3__ball");
        const ballRect = ballEl === null ? null : ballEl.getBoundingClientRect();
        const shown = ballEl !== null && getComputedStyle(ballEl).display !== "none" && ballRect.width > 0;
        const center = ballRect === null ? null : { x: (ballRect.left + ballRect.right) / 2, y: (ballRect.top + ballRect.bottom) / 2 };
        let atHolder = null;
        if (ball.holder !== undefined && shown) {
          const r = rectOf(figures.find(function (el) { return el.dataset.figure === String(all[ball.holder].id); }));
          const growX = (r.right - r.left) * 0.3, growY = (r.bottom - r.top) * 0.3;
          atHolder = center.x >= r.left - growX && center.x <= r.right + growX && center.y >= r.top - growY && center.y <= r.bottom + growY;
        }
        // The ball is drawn in the figures' order: after the man who holds it with no other player between them, so a man in front of him hides it (half court only).
        const holderEl = ball.holder === undefined ? null : figures.find(function (el) { return el.dataset.figure === String(all[ball.holder].id); });
        const afterHolder = view === "half" && ball.holder !== 0 && holderEl !== null && ballEl !== null ? (function () { let e = ballEl.previousElementSibling; while (e !== null && e !== holderEl && !figures.includes(e)) { e = e.previousElementSibling; } return e === holderEl; })() : null;
        const ballInside = shown && center.x >= rootRect.left && center.x <= rootRect.right && center.y >= rootRect.top && center.y <= rootRect.bottom;
        out.push({ name: view + (mirror ? " (other end, turned 180)" : "") + ", ball " + ballName, figures: figures.length, cut, shown, ballInside, atHolder, afterHolder, held: ball.holder !== undefined, none: ball.none === true });
      }
    }
  }
  return out;
});
for (const result of results) {
  check(result.name + ": ten figures, none cut off by the edge of the picture" + (result.cut.length > 0 ? " (cut: " + result.cut.join(",") + ")" : ""), result.figures === 10 && result.cut.length === 0);
  if (result.none) { check(result.name + ": no ball drawn", !result.shown); }
  else if (result.held) {
    check(result.name + ": the ball is at his hands", result.atHolder === true);
    if (result.afterHolder !== null) { check(result.name + ": drawn after its holder with no other player between, so a man in front hides it", result.afterHolder === true); }
  }
  else { check(result.name + ": the loose ball is inside the picture", result.ballInside); }
}
check("no script errors", errors.length === 0);
if (errors.length > 0) { console.log(errors.slice(0, 3)); }
await browser.close();
server.close();
console.log(failed === 0 ? "All court3 render checks passed." : failed + " FAILED");
process.exit(failed === 0 ? 0 : 1);
