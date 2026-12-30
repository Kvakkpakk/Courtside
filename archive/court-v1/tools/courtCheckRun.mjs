// Runs the court checks on several games (docs/animation-checks.md). Needs the game served (python3 -m http.server 8123 in the project folder) and Playwright.
//   node tools/courtCheckRun.mjs <playwright index.mjs> static [pairs] [save.json]     fast: every picture of whole games (timers run at once), static checks, baseline diff
//   node tools/courtCheckRun.mjs <playwright index.mjs> live [pairs] [seconds]          real time: per-frame checks (speed, jumps, upright, ball lost, overlap, out of bounds, referee side, event ends)
//   pairs: "0-1,2-3,4-5" (indexes in the team lists). Baselines are written to tools/baseline/<pair>.json the first time (or with --update) and diffed afterwards.
import fs from "fs";
import path from "path";

const [, , playwrightPath, mode = "static", pairArg = "0-1,2-3,4-5", extra = "/tmp/gamesave.json"] = process.argv;
const update = process.argv.includes("--update");
const { chromium } = await import(playwrightPath);
const base = "http://localhost:8123/";
const root = path.dirname(new URL(import.meta.url).pathname);
const pairs = pairArg.split(",").map((pair) => pair.split("-").map(Number));
const saveFile = mode === "static" ? extra : "/tmp/gamesave.json";
const seconds = mode === "live" ? Number(extra) || 90 : 0;
const EXPECTED = ["shot", "pass", "rebound", "foul", "freeThrows", "timeout", "substitution", "tip", "turnover:pass", "turnover:gamble", "turnover:drive", "turnover:pickAndRoll", "turnover:lowPost", "turnover:carry", "turnover:inbound", "turnover:outlet", "turnover:foul", "inbound", "block"];

async function openGame(browser, pair, fast) {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 760 } })).newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  if (fast) {
    await page.addInitScript(() => {
      const real = window.setTimeout.bind(window);
      window.setTimeout = (fn, ms, ...rest) => real(fn, Math.min(ms || 0, 3), ...rest);
      const now = performance.now.bind(performance);
      const start = now();
      performance.now = () => start + (now() - start) * 60;
    });
  }
  await page.goto(base + "index.html");
  const data = JSON.parse(fs.readFileSync(saveFile, "utf8"));
  await page.evaluate((save) => {
    for (const key in save) localStorage.setItem(key, save[key]);
    localStorage.setItem("courtChecks", "1");
  }, data);
  await page.goto(base + "game.html");
  await page.waitForTimeout(800);
  await page.selectOption("#home-select", { index: pair[0] });
  await page.selectOption("#away-select", { index: pair[1] });
  await page.selectOption("#mode-select", "sim");
  await page.fill("#seed-input", String(1000 + pair[0] * 10 + pair[1]));
  await page.click("#game-setup button[type=submit]");
  await page.waitForTimeout(1500);
  return { page, errors };
}

const getLog = (page) => page.evaluate(() => {
  const host = [...document.querySelectorAll("*")].find((element) => element._court);
  const court = host._court;
  return { log: court.drawLog.map((entry) => ({ ...entry, expect: undefined })), checks: court.checks === undefined ? null : court.checks.summary() };
});

// The static checks of a picture (the places the draw gave everyone).
function staticChecks(entry) {
  const problems = [];
  const people = entry.places.filter(([id, , , , bench]) => !id.startsWith("referee-") && !id.startsWith("coach-") && bench !== 1);
  const benchSign = entry.benchMirrored ? -1 : 1;
  const onCourt = people.filter(([, x]) => Math.abs(x) < 30);
  for (let a = 0; a < onCourt.length; a++) {
    for (let b = a + 1; b < onCourt.length; b++) {
      const gap = Math.hypot(onCourt[a][1] - onCourt[b][1], onCourt[a][2] - onCourt[b][2]);
      if (gap < 0.5) problems.push("overlap " + onCourt[a][0] + (onCourt[a][3] ? "(def)" : "(att)") + "+" + onCourt[b][0] + (onCourt[b][3] ? "(def)" : "(att)") + " at " + onCourt[a][1] + "," + onCourt[a][2] + " " + gap.toFixed(1) + " ft");
    }
  }
  for (const [id, x, y] of people) {
    if (Math.abs(x) < 30 && (Math.abs(x) > 31 || y > 38 || y < -68)) problems.push("out of bounds " + id + " " + x + "," + y);
  }
  for (const [id, x] of entry.places) {
    if (id.startsWith("referee-") && Math.abs(x) > 8 && Math.sign(x) === benchSign) problems.push("referee on the bench side " + id);
    if (id.startsWith("coach-") && Math.sign(x) !== benchSign) problems.push("coach on the wrong side " + id);
  }
  const refs = entry.places.filter(([id]) => id.startsWith("referee-")).length;
  if (refs !== 3) problems.push("referees " + refs);
  if (entry.type !== "tip" && onCourt.length < 10) problems.push("only " + onCourt.length + " players on the court");
  return problems;
}

function coverage(log) {
  const seen = {};
  for (const entry of log) {
    const key = entry.type + (entry.type === "turnover" && entry.cause ? ":" + entry.cause : "");
    seen[key] = (seen[key] || 0) + 1;
  }
  return seen;
}

const browser = await chromium.launch();
let bad = 0;
for (const pair of pairs) {
  const name = pair.join("-");
  console.log("\n=== pair " + name + " (" + mode + ") ===");
  const { page, errors } = await openGame(browser, pair, mode === "static");
  await page.click("#play-button");
  if (mode === "static") {
    let lastCount = -1;
    for (let i = 0; i < 120; i++) {
      await page.waitForTimeout(1000);
      const count = await page.evaluate(() => [...document.querySelectorAll("*")].find((element) => element._court)._court.drawLog.length);
      if (count === lastCount) break;
      lastCount = count;
    }
  } else {
    await page.waitForTimeout(seconds * 1000);
  }
  const { log, checks } = await getLog(page);
  console.log("pictures drawn:", log.length, "page errors:", errors.length ? errors.join(" | ") : "none");
  const seen = coverage(log);
  console.log("coverage:", JSON.stringify(seen));
  console.log("never seen:", EXPECTED.filter((key) => seen[key] === undefined).join(", ") || "none");
  if (mode === "static") {
    const problems = [];
    for (const entry of log) for (const text of staticChecks(entry)) problems.push("#" + entry.index + " (possession " + entry.possession + ", " + entry.type + ") " + text);
    console.log("static problems:", problems.length);
    const groups = {};
    for (const line of problems) {
      const kind = line.replace(/^#\S+ \([^)]*\) /, "").replace(/[-\d.,]+/g, "#").replace(/\(def\)|\(att\)/g, "").split(" ").slice(0, 2).join(" ");
      (groups[kind] = groups[kind] || []).push(line);
    }
    for (const [kind, lines] of Object.entries(groups)) {
      console.log("  " + kind + " x" + lines.length);
      for (const line of lines.slice(0, 3)) console.log("      " + line);
    }
    bad += problems.length;
    // The frozen baseline: what the draw put where for each picture.
    const file = path.join(root, "baseline", name + ".json");
    const snapshot = log.map((entry) => ({ index: entry.index, type: entry.type, cause: entry.cause, ballId: entry.ballId, benchMirrored: entry.benchMirrored, turn: entry.turnStarts, places: entry.places }));
    if (!fs.existsSync(file) || update) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, JSON.stringify(snapshot));
      console.log("baseline written:", file);
    } else {
      // (Which pictures a fast run draws depends a little on timing, so the pictures are matched by event number and type, the first of each.)
      const keyOf = (entry) => entry.index + "|" + entry.type + "|" + (entry.cause || "");
      const first = (list) => { const map = new Map(); for (const entry of list) if (!map.has(keyOf(entry))) map.set(keyOf(entry), entry); return map; };
      const was = first(JSON.parse(fs.readFileSync(file, "utf8")));
      const now = first(snapshot);
      const changed = [];
      let common = 0;
      for (const [key, entry] of now) {
        const before = was.get(key);
        if (before === undefined) continue;
        common += 1;
        const moved = entry.places.filter(([id, x, y, , bench]) => { if (id.startsWith("referee-") || id.startsWith("coach-") || bench === 1) return false; const b = before.places.find((p) => p[0] === id); return b === undefined || Math.hypot(b[1] - x, b[2] - y) > 0.2; });
        if (moved.length > 0 || before.ballId !== entry.ballId) changed.push({ key, moved, entry, before });
      }
      console.log("baseline diff:", common + " pictures in common, " + changed.length + " changed", changed.length === 0 ? "(identical)" : "");
      for (const item of changed.slice(0, 5)) {
        console.log("  event #" + item.key + ": " + (item.before.ballId !== item.entry.ballId ? "ball " + item.before.ballId + " -> " + item.entry.ballId + "; " : "") + (item.before.benchMirrored !== item.entry.benchMirrored ? "bench side flipped; " : "") + item.moved.slice(0, 5).map(([id, x, y]) => id + " -> " + x + "," + y).join("; "));
      }
    }
  } else {
    console.log("frames measured:", checks.frames, "flags:", JSON.stringify(checks.counts));
    const byType = {};
    for (const item of checks.violations) (byType[item.type] = byType[item.type] || []).push(item);
    for (const [type, items] of Object.entries(byType)) {
      console.log("  " + type + " x" + items.length);
      for (const item of items.slice(0, 4)) console.log("    #" + item.index + " (possession " + item.possession + ", " + item.event + ") " + item.id + ": " + item.detail);
    }
    bad += checks.violations.length;
  }
  await page.context().close();
}
await browser.close();
console.log("\nTOTAL problems:", bad);
