// Code health numbers for the rewrite scorecard (docs/planned/rewrite-scorecard.md): lines per folder, the largest files, the longest functions,
// how many files import each other in a circle, and how many `context.` style shared-state references there are in the biggest files.
//   node tools/codeHealth.mjs [folder ...] [--json out.json]
// A function is counted from a line that starts a function at the left margin (function, async function, function*, export ...) to the next line that is
// just "}" at the left margin. This is a rough measure (nested helpers are part of the outer function), the same on the old and the new code.
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const args = process.argv.slice(2);
const jsonIndex = args.indexOf("--json");
const jsonOut = jsonIndex === -1 ? undefined : args[jsonIndex + 1];
const folders = args.filter((arg, i) => !arg.startsWith("--") && (jsonIndex === -1 || i !== jsonIndex + 1));
const roots = folders.length > 0 ? folders : ["js", "data", "css", "tools"];

function list(dir, extensions) {
  const full = path.join(ROOT, dir);
  if (!fs.existsSync(full)) {
    return [];
  }
  const out = [];
  for (const entry of fs.readdirSync(full, { withFileTypes: true })) {
    const rel = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...list(rel, extensions));
    } else if (extensions.some((ext) => entry.name.endsWith(ext))) {
      out.push(rel);
    }
  }
  return out;
}

const files = roots.flatMap((root) => list(root, [".js", ".mjs", ".css"]));
const lineCount = new Map();
const functions = [];
const imports = new Map();
for (const file of files) {
  const text = fs.readFileSync(path.join(ROOT, file), "utf8");
  const lines = text.split("\n");
  lineCount.set(file, lines.length);
  if (!/\.m?js$/.test(file)) {
    continue;
  }
  let start = -1;
  let name = "";
  lines.forEach((line, index) => {
    const head = line.match(/^(?:export\s+)?(?:default\s+)?(?:async\s+)?function\*?\s+([A-Za-z0-9_$]+)/);
    if (head !== null && start === -1) {
      start = index;
      name = head[1];
    }
    if (start !== -1 && line === "}") {
      functions.push({ file, name, lines: index - start + 1 });
      start = -1;
    }
  });
  const found = [];
  const pattern = /(?:from|import)\s*\(?\s*["'](\.[^"']+\.js)["']/g;
  let match;
  while ((match = pattern.exec(text)) !== null) {
    found.push(path.normalize(path.join(path.dirname(file), match[1])));
  }
  imports.set(file, found);
}

// Circular imports: files that can reach themselves.
const cyclic = new Set();
for (const start of imports.keys()) {
  const seen = new Set();
  const stack = [...(imports.get(start) || [])];
  while (stack.length > 0) {
    const next = stack.pop();
    if (next === start) {
      cyclic.add(start);
      break;
    }
    if (!seen.has(next) && imports.has(next)) {
      seen.add(next);
      stack.push(...imports.get(next));
    }
  }
}

const byFolder = {};
for (const [file, count] of lineCount) {
  const key = file.split(path.sep).slice(0, 2).join("/");
  byFolder[key] = (byFolder[key] || 0) + count;
}
const largestFiles = [...lineCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([file, count]) => ({ file, lines: count }));
const longestFunctions = functions.sort((a, b) => b.lines - a.lines).slice(0, 12);
const summary = {
  files: files.length,
  totalLines: [...lineCount.values()].reduce((a, b) => a + b, 0),
  functionsOver100Lines: functions.filter((f) => f.lines > 100).length,
  functionsOver200Lines: functions.filter((f) => f.lines > 200).length,
  filesInImportCircles: cyclic.size,
  circularFiles: [...cyclic],
  byFolder,
  largestFiles,
  longestFunctions,
};
console.log(JSON.stringify(summary, null, 1));
if (jsonOut !== undefined) {
  fs.writeFileSync(jsonOut, JSON.stringify(summary, null, 1));
}
