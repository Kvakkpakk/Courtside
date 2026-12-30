// Records the game page's court as a video with a seeded game, so any moment seen in it can be replayed exactly (29 Dec, Ola: a clip from an unseeded game could not be checked).
// Run with: node tools/court3Record.mjs [seed=1] [seconds=16] [speed=2] [out=/tmp/court3_<seed>.mp4] [width=440]
// REC_BIG=1 records a 1600x1000 page (a bigger court, a sharper ball); use width 900 or more with it.
// The league is made with a fixed random sequence and the game takes the seed in the seed box, so the same seed gives the same game and the same clip. Needs playwright and ffmpeg.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { chromium } from "/opt/npm-tools/node_modules/playwright/index.mjs";
import { generateLeague } from "../js/generation/teamGenerator.js";

const seed = process.argv[2] || "1";
const seconds = Number(process.argv[3] || 16);
const speed = process.argv[4] || "2";
const width = process.argv[6] || "440";
const out = process.argv[5] || "/tmp/court3_" + seed + ".mp4";
const VIEW = process.env.REC_BIG === "1" ? { width: 1600, height: 1000 } : { width: 1100, height: 760 };
const root = path.resolve(new URL("..", import.meta.url).pathname);
const TYPES = { ".js": "text/javascript", ".html": "text/html", ".css": "text/css", ".json": "application/json", ".woff2": "font/woff2" };
const server = http.createServer(function (req, res) {
  const file = path.join(root, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.statusCode = 404; res.end(); return; }
  res.setHeader("content-type", TYPES[path.extname(file)] || "application/octet-stream");
  res.end(fs.readFileSync(file));
});
await new Promise(function (resolve) { server.listen(0, resolve); });
const base = "http://localhost:" + server.address().port + "/";
let state = 2026;
Math.random = function () { state = (state + 0x6d2b79f5) >>> 0; let t = state; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const league = generateLeague(16);
const save = { teams: league.teams, playerDatabase: league.players, coaches: league.coaches, commentators: league.commentators, referees: league.referees, year: 1 };
const dir = fs.mkdtempSync("/tmp/court3rec-");
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: VIEW.width, height: VIEW.height }, recordVideo: { dir, size: { width: VIEW.width, height: VIEW.height } } });
const page = await context.newPage();
await page.goto(base + "css/base.css");
await page.evaluate(async function (s) { const storage = await import("/js/shared/storage.js"); await storage.saveGame(1, s); storage.setCurrentSlot(1); await storage.waitForSaves(); }, save);
await page.goto(base + "game3.html");
await page.waitForSelector("#game-content:not([hidden])");
await page.selectOption("#mode-select", "watch");
await page.fill("#seed-input", seed);
await page.click("#game-setup button[type=submit]");
await page.selectOption("#speed-select", speed);
await page.waitForTimeout(seconds * 1000);
// The picture is the court and the strip under it (the banner and the latest lines), wherever the hub layout puts them.
const courtBox = await page.locator("#game-court").boundingBox();
const stripBox = await page.locator(".court-strip").boundingBox();
const even = function (value) { return 2 * Math.floor(value / 2); };
const crop = even(courtBox.width) + ":" + even(stripBox.y + stripBox.height - courtBox.y) + ":" + even(courtBox.x) + ":" + even(courtBox.y);
await context.close();
await browser.close();
server.close();
const video = fs.readdirSync(dir).filter(function (name) { return name.endsWith(".webm"); })[0];
execFileSync("/usr/local/bin/ffmpeg", ["-y", "-loglevel", "error", "-i", path.join(dir, video), "-vf", "crop=" + crop + ",scale=" + width + ":-2", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "veryfast", "-crf", "20", out]);
console.log("seed " + seed + ", speed " + speed + "x, " + seconds + " s -> " + out);
