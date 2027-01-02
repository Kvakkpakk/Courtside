// The change-based check run: each check reruns only when a file it depends on has changed since it last passed, and two run at a time.
// node tools/quickCheck.mjs          the checks whose files changed
// node tools/quickCheck.mjs --all    every check, whatever changed
// One run per batch of changes. More than one run (a rerun, a loop, a repeat of a single check) needs Ola's approval first.
// The last passing hash of each check is kept in the system temp folder (delete it, or use --all, to start over).
import { readdirSync, readFileSync, writeFileSync, existsSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join, relative, sep } from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = join(fileURLToPath(import.meta.url), "..", ".."), stampFile = join(tmpdir(), "courtside-quick-check.json");
const PARALLEL = 2;
console.log("One run per batch of changes: more than one run needs Ola's approval first.");
// The page check drives a browser with timeouts, so it runs alone (it timed out with another check sharing the two cores).

// Files that only change how the court is drawn or how the ball and figures are placed: the whole-game and page checks do not read them for their result.
const VIEW_ONLY = ["js/court3/gameRecord.js", "js/court3/ballPlays.js", "js/court3/shotArc.js", "js/court3/shotPath.js", "js/court3/hoop3.js", "js/court3/halfCourt3.js", "js/court3/player3.js", "js/court3/people3.js", "js/court3/floor3.js", "js/court3/referees3.js", "js/court3/render3.js", "js/court3/spacing.js"];
const isViewOnly = function (file) { return VIEW_ONLY.includes(file) || file.startsWith("data/match3/court3"); };

const CHECKS = [
  { name: "hexGridCheck", all: true },
  { name: "hexPathCheck", all: true },
  { name: "hexMovesCheck", all: true },
  { name: "hexInvariantCheck", all: true },
  { name: "court3RenderCheck", all: true },
  { name: "court3ReaderCheck", all: true },
  { name: "court3CrewCheck", all: true },
  { name: "court3SpacingCheck", all: true },
  { name: "humanGameCheck", all: false },
  { name: "gamePageCheck", all: true, alone: true }
];

function listFiles(dir, out) {
  for (const name of readdirSync(join(root, dir))) {
    const path = dir === "" ? name : dir + "/" + name, full = join(root, path);
    if (statSync(full).isDirectory()) { if (["js", "data"].includes(path.split("/")[0])) { listFiles(path, out); } } else if (/\.(js|mjs|html|json)$/.test(name) && (dir !== "" || name.endsWith(".html"))) { out.push(path.split(sep).join("/")); }
  }
  return out;
}

function hashOf(files) {
  const hash = createHash("sha1");
  for (const file of files) { hash.update(file + "\0").update(readFileSync(join(root, file))); }
  return hash.digest("hex");
}

function run(check) {
  return new Promise(function (resolve) {
    const child = spawn(process.execPath, [join(root, "tools", check.name + ".mjs")], { cwd: root }), started = Date.now();
    let text = "";
    child.stdout.on("data", function (d) { text += d; });
    child.stderr.on("data", function (d) { text += d; });
    child.on("close", function (code) { resolve({ check, code, text, seconds: (Date.now() - started) / 1000 }); });
  });
}

const everything = listFiles("", []).sort(), stamp = existsSync(stampFile) ? JSON.parse(readFileSync(stampFile, "utf8")) : {}, force = process.argv.includes("--all");
const due = [];
for (const check of CHECKS) {
  const files = everything.filter(function (file) { return check.all || !isViewOnly(file); }).concat("tools/" + check.name + ".mjs"), hash = hashOf(files);
  if (force || stamp[check.name] !== hash) { due.push({ ...check, hash }); } else { console.log("skip " + check.name + " (nothing it reads has changed since it passed)"); }
}
let failed = 0;
async function runGroup(group, width) {
  const queue = group.slice(), workers = [];
  for (let i = 0; i < width; i++) {
    workers.push((async function () {
      while (queue.length > 0) {
        const result = await run(queue.shift()), bad = result.code !== 0 || /^FAIL/m.test(result.text);
        console.log((bad ? "FAIL " : "ok   ") + result.check.name + " (" + result.seconds.toFixed(0) + " s)");
        if (bad) { failed++; console.log(result.text.split("\n").filter(function (line) { return /^FAIL|Error/.test(line); }).join("\n")); } else { stamp[result.check.name] = result.check.hash; }
      }
    })());
  }
  await Promise.all(workers);
}
await runGroup(due.filter(function (check) { return check.alone !== true; }), PARALLEL);
await runGroup(due.filter(function (check) { return check.alone === true; }), 1);
writeFileSync(stampFile, JSON.stringify(stamp));
console.log(failed === 0 ? "All quick checks passed." : failed + " check(s) failed.");
process.exit(failed === 0 ? 0 : 1);
