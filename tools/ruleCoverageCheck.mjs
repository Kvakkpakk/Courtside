// Which rules of the rule inventory the engine carries. Every engine rule marked carry or change in docs/planned/rule-inventory.md must be named in a comment in js/ or
// data/ (`// Rules (rule-inventory): OUT-03,...`), or be listed in docs/planned/rule-gaps.md (not built, or built under another name and not yet tagged), so no rule is lost without
// being written down. Run with: node tools/ruleCoverageCheck.mjs   (prints the rules with no home; exit 1 when there are any)
// One run per batch of changes: more than one run needs Ola's approval first.
console.log("One run per batch of changes: more than one run needs Ola's approval first.");
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(new URL("..", import.meta.url).pathname);
const GROUPS = ["CALL", "CCH", "DCD", "DEF", "DRV", "ENT", "FOUL", "GAME", "GMB", "HELP", "INB", "LANE", "MOR", "OUT", "PASS", "POS", "RACE", "REB", "STA", "SET", "PRM", "WIN", "FRM", "MAT", "SETA", "SHP", "LOG", "RNG", "ZM", "SES", "CPH", "SDG", "VIS"];

function readAll(dir, out) {
  for (const name of fs.readdirSync(dir)) {
    const file = path.join(dir, name);
    if (fs.statSync(file).isDirectory()) { readAll(file, out); } else if (name.endsWith(".js")) { out.push(fs.readFileSync(file, "utf8")); }
  }
  return out;
}
const code = readAll(path.join(root, "js"), []).concat(readAll(path.join(root, "data"), [])).join("\n");
const referenced = new Set(code.match(/\b[A-Z]{2,5}-\d{2,3}\b/g));
const gapsFile = path.join(root, "docs/planned/rule-gaps.md");
const listed = new Set(fs.existsSync(gapsFile) ? fs.readFileSync(gapsFile, "utf8").match(/\b[A-Z]{2,5}-\d{2,3}\b/g) : []);

const rules = [];
for (const doc of ["rule-inventory", "rule-inventory-app"]) {
  for (const line of fs.readFileSync(path.join(root, "docs/planned", doc + ".md"), "utf8").split("\n")) {
    const match = /^\| ([A-Z]+-\d+) \|/.exec(line);
    if (match === null) { continue; }
    const cells = line.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
    const status = cells[cells.length - 1].toLowerCase();
    if (GROUPS.includes(match[1].split("-")[0]) && !status.includes("drop") && !status.includes("retire") && !status.includes("removed")) { rules.push({ id: match[1], text: cells[1] }); }
  }
}
const homeless = rules.filter((rule) => !referenced.has(rule.id) && !listed.has(rule.id));
console.log(rules.length + " engine rules to carry; " + rules.filter((r) => referenced.has(r.id)).length + " named in code, " + rules.filter((r) => !referenced.has(r.id) && listed.has(r.id)).length + " in rule-gaps.md, " + homeless.length + " with no home.");
for (const rule of homeless) { console.log("  " + rule.id + "  " + rule.text.slice(0, 110)); }
process.exit(homeless.length === 0 ? 0 : 1);
