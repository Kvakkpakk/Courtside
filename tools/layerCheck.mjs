// The layer check: the core folders (the sim, the league, the season, generation, progression, media text) must run in Node, so they may not use the DOM
// and may not import from the view layer. Run it with: node tools/layerCheck.mjs
// A file counts as DOM code if its text uses document., window., navigator., localStorage, indexedDB, requestAnimationFrame, createElement or new Image
// (comments are skipped). A core file is a violation if it is DOM code itself or imports (directly or through other files) a DOM file or a view folder.
// See docs/planned/redo-and-refactor.md, section 7, item 1.
// One run per batch of changes: more than one run needs Ola's approval first.
console.log("One run per batch of changes: more than one run needs Ola's approval first.");
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const CORE = ["js/match", "js/match3", "js/league", "js/season", "js/generation", "js/progression", "js/media"];
const VIEW = ["js/pages", "js/court", "js/court3", "js/posters"];
// Not after a dot or a word character, so a property such as season.windows is not taken for the browser's window; window. counts only with a browser member
// (a local variable may be named window, as in js/media/fans.js).
const DOM_PATTERN = /(?<![\w.$])(document\.|window\.(?:addEventListener|removeEventListener|location|innerWidth|innerHeight|matchMedia|devicePixelRatio|open|scrollTo|history|document|localStorage|requestAnimationFrame)|navigator\.|localStorage\b|sessionStorage\b|indexedDB\b|requestAnimationFrame\b|new Image\b|getComputedStyle\b)|\bcreateElementNS?\(/;

function listJs(dir) {
  const full = path.join(ROOT, dir);
  if (!fs.existsSync(full)) {
    return [];
  }
  const out = [];
  for (const entry of fs.readdirSync(full, { withFileTypes: true })) {
    const rel = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...listJs(rel));
    } else if (entry.name.endsWith(".js")) {
      out.push(rel);
    }
  }
  return out;
}

function stripComments(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, "").split("\n").map((line) => line.replace(/^\s*\/\/.*$/, "").replace(/\s\/\/\s.*$/, "")).join("\n");
}

function getImports(file, text) {
  const found = [];
  const pattern = /(?:from|import)\s*\(?\s*["']([^"']+\.js)["']/g;
  let match;
  while ((match = pattern.exec(text)) !== null) {
    if (match[1].startsWith(".")) {
      found.push(path.normalize(path.join(path.dirname(file), match[1])));
    }
  }
  return found;
}

const files = listJs("js");
const info = new Map();
for (const file of files) {
  const text = stripComments(fs.readFileSync(path.join(ROOT, file), "utf8"));
  info.set(file, { dom: DOM_PATTERN.test(text), imports: getImports(file, text) });
}

const inFolder = (file, folders) => folders.some((folder) => file.startsWith(folder + "/"));

// For each file: the first chain of imports that reaches a DOM file or a view folder (or null).
const memo = new Map();
function reach(file, seen) {
  if (memo.has(file)) {
    return memo.get(file);
  }
  const entry = info.get(file);
  if (entry === undefined || seen.has(file)) {
    return null;
  }
  seen.add(file);
  let result = null;
  if (entry.dom) {
    result = [file + " (uses the DOM)"];
  } else {
    for (const next of entry.imports) {
      if (inFolder(next, VIEW)) {
        result = [file, next + " (view folder)"];
        break;
      }
      const chain = reach(next, seen);
      if (chain !== null) {
        result = [file, ...chain];
        break;
      }
    }
  }
  seen.delete(file);
  memo.set(file, result);
  return result;
}

const violations = [];
for (const file of files) {
  if (!inFolder(file, CORE)) {
    continue;
  }
  const chain = reach(file, new Set());
  if (chain !== null) {
    violations.push(chain);
  }
}

if (violations.length === 0) {
  console.log("layer check: no violations (" + files.filter((f) => inFolder(f, CORE)).length + " core files checked)");
} else {
  console.log("layer check: " + violations.length + " core file(s) reach the DOM or a view folder:");
  for (const chain of violations) {
    console.log("  " + chain.join(" -> "));
  }
  process.exitCode = 1;
}
