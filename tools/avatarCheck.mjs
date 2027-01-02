// The Node pass of the avatar render check (the browser contact sheet is a separate step).
// Draws every part of every registry on a base figure and checks the markup, without a browser:
//   1. well-formed SVG (balanced tags, quoted attributes, path data of valid characters and finite numbers, no "undefined", "NaN" or "[object")
//   2. every part changes the picture compared with the base figure (a part that draws nothing is reported), and no two parts of one registry draw the same
//   3. every field the look generator sets is drawn (a field whose value does not change the picture is reported: generated but never drawn)
//   4. every id one table names exists in the registry it points at (marks, back hair, expressions, poses)
// Not checked here: whether a part looks right (that is the contact sheet), and the coach figure (createCoachSvg).
// Usage: node tools/avatarCheck.mjs          (exit code 1 when a check fails)
//        node tools/avatarCheck.mjs --list   (also prints every part with the size of its markup)
// One run per batch of changes: more than one run needs Ola's approval first.
console.log("One run per batch of changes: more than one run needs Ola's approval first.");
import { createAvatarSvg, createAvatarHeadMarkup } from "../js/shared/avatar.js";
import { createLook } from "../js/generation/look.js";
import { HAIR_PARTS, AGED_HAIR_PARTS, HAIR_BACK_PARTS } from "../js/shared/avatarHair.js";
import { FACE_SHAPE_PARTS, EYE_PARTS, MOUTH_PARTS, HEADWEAR_PARTS, WRISTBAND_PARTS, SHOE_PARTS } from "../js/shared/avatarParts.js";
import { EAR_PARTS, EARRING_PARTS, FACIAL_HAIR_PARTS, MARK_PARTS, EYEWEAR_PARTS } from "../js/shared/avatarFace.js";
import { BROW_PARTS, EXPRESSION_EYES, EXPRESSION_MOUTHS, EXPRESSION_PARTS } from "../js/shared/avatarExpressions.js";
import { BUILD_PARTS, CUT_PARTS, PATTERN_PARTS, EXTRA_ARM_POSES } from "../js/shared/avatarBody.js";
import { ROUND_POSES } from "../data/player/roundPoseConfig.js";
import { MARK_CHANCES, HAIR_TIE_COLORS, TOWEL_COLORS } from "../data/player/avatarConfig.js";
import { POSES } from "../data/media/poseConfig.js";

const problems = [];
const lines = [];
const listAll = process.argv.includes("--list");

function problem(text) {
  problems.push(text);
}

// --- 1. well-formed markup
const PATH_CHARS = /^[MmLlHhVvCcSsQqTtAaZz0-9eE.,\s+-]*$/;
function checkMarkup(name, markup) {
  if (typeof markup !== "string" || markup.length === 0) {
    problem(name + ": no markup");
    return;
  }
  for (const bad of ["undefined", "NaN", "[object", "null,", "Infinity"]) {
    if (markup.includes(bad)) {
      problem(name + ": the markup contains " + bad);
    }
  }
  const stack = [];
  const tag = /<(\/?)([a-zA-Z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/g;
  let rest = markup.replace(tag, function (all, closing, tagName, attributes, selfClosing) {
    if (selfClosing === "/") {
      // nothing to balance
    } else if (closing === "/") {
      const open = stack.pop();
      if (open !== tagName) {
        problem(name + ": </" + tagName + "> closes <" + open + ">");
      }
    } else {
      stack.push(tagName);
    }
    for (const match of attributes.matchAll(/\sd="([^"]*)"/g)) {
      if (!PATH_CHARS.test(match[1])) {
        problem(name + ": path data with a character that is not path syntax: " + match[1].slice(0, 40));
      }
    }
    return "";
  });
  if (stack.length > 0) {
    problem(name + ": unclosed <" + stack.join("> <") + ">");
  }
  if (/[<>]/.test(rest.replace(/<text[\s\S]*?<\/text>/g, ""))) {
    problem(name + ": stray < or > outside a tag");
  }
}

// --- the base figure
const basePlayer = { id: 1, firstName: "Base", lastName: "Figure", region: "United States", height: 200, wingspan: 208, weight: 95 };
const baseLook = createLook(basePlayer);
// A look to compare against: nothing optional on it, so each part added shows as a change.
const plainLook = Object.assign({}, baseLook, {
  headwear: null, hairTie: null, wristband: null, earrings: null, facialHair: null, marks: [], eyewear: null, mouthguard: null, towel: null,
  armGear: { shootingSleeve: null, armSleeves: null, elbowPad: null },
  hairStyle: "bald", ears: Object.keys(EAR_PARTS)[0],
});
const OPTIONS = { side: "home", towel: true };

// The drawing hands out ids from a counter that runs on between calls (avatar-body-1, avatar-body-2,...), so two draws of the same figure differ
// in their ids. The ids are numbered again from 1 in the order they appear before two pictures are compared.
function normalize(markup) {
  const names = new Map();
  for (const match of markup.matchAll(/\bid="([^"]*)"/g)) {
    if (!names.has(match[1])) {
      names.set(match[1], "n" + (names.size + 1));
    }
  }
  let result = markup;
  for (const [name, replacement] of names) {
    result = result.split(name).join(replacement);
  }
  return result;
}
function figure(look, options = {}) {
  return normalize(createAvatarSvg(look, Object.assign({}, OPTIONS, options)));
}
function head(look, options = {}) {
  return normalize(createAvatarHeadMarkup(look, options));
}

const baseFigure = figure(plainLook);
const baseHead = head(plainLook);

// --- 2. registries: one part at a time on the base figure
function checkRegistry(registryName, ids, make, expectChange = true) {
  const seen = new Map();
  for (const id of ids) {
    const name = registryName + "." + id;
    let look;
    let markup;
    try {
      look = make(id);
      markup = figure(look.look || look, look.options || {}) + "\n" + head(look.look || look, look.options || {});
    } catch (error) {
      problem(name + ": drawing threw " + error.message);
      continue;
    }
    checkMarkup(name, markup);
    if (expectChange && markup === baseFigure + "\n" + baseHead) {
      problem(name + ": draws the same as the plain figure (nothing is drawn)");
    }
    if (seen.has(markup)) {
      problem(name + ": draws exactly the same as " + registryName + "." + seen.get(markup));
    } else {
      seen.set(markup, id);
    }
    if (listAll) {
      lines.push(name.padEnd(40) + markup.length);
    }
  }
  return ids.length;
}

let total = 0;
const withLook = (patch) => ({ look: Object.assign({}, plainLook, patch) });
total += checkRegistry("hair", Object.keys(HAIR_PARTS).filter((id) => id !== "bald"), (id) => withLook({ hairStyle: id }));
total += checkRegistry("faceShape", Object.keys(FACE_SHAPE_PARTS), (id) => withLook({ faceShape: id }), false);
total += checkRegistry("brows", Object.keys(BROW_PARTS), (id) => withLook({ brows: id }), false);
total += checkRegistry("eyes", Object.keys(EYE_PARTS), (id) => withLook({ eyes: id }), false);
total += checkRegistry("mouth", Object.keys(MOUTH_PARTS), (id) => withLook({ mouth: id }), false);
total += checkRegistry("ears", Object.keys(EAR_PARTS), (id) => withLook({ ears: id }), false);
total += checkRegistry("shoes", Object.keys(SHOE_PARTS), (id) => withLook({ shoeStyle: id }), false);
total += checkRegistry("build", Object.keys(BUILD_PARTS), (id) => withLook({ build: id }), false);
total += checkRegistry("earrings", Object.keys(EARRING_PARTS), (id) => withLook({ earrings: { part: id, color: "#d8b24a", sides: "both" } }));
total += checkRegistry("facialHair", Object.keys(FACIAL_HAIR_PARTS), (id) => withLook({ facialHair: { part: id, color: "#2b1d14" } }));
total += checkRegistry("marks", Object.keys(MARK_PARTS), (id) => withLook({ marks: [id] }));
total += checkRegistry("expression", Object.keys(EXPRESSION_PARTS), (id) => Object.assign(withLook({}), { options: { expression: id } }), false);
total += checkRegistry("armPose", EXTRA_ARM_POSES.map(String), (id) => Object.assign(withLook({}), { options: { pose: id } }), false);
total += checkRegistry("roundPose", Object.keys(ROUND_POSES), (id) => Object.assign(withLook({}), { options: { pose: id } }), false);
total += checkRegistry("jerseyPattern", Object.keys(PATTERN_PARTS), (id) => Object.assign(withLook({}), { options: { kit: { jersey: "#c0392b", shorts: "#c0392b", trim: "#f3efe6", pattern: id, numberColor: "#f3efe6" } } }), false);
total += checkRegistry("heat", ["-2", "-1", "1", "2"], (id) => Object.assign(withLook({}), { options: { heat: Number(id) } }), false);

// Aged hair: styles that only an aged look uses (the hair style names one of them, see js/shared/avatar.js).
total += checkRegistry("agedHair", Object.keys(AGED_HAIR_PARTS), (id) => withLook({ hairStyle: id }));

// --- 3. fields the generator sets: is each drawn?
const fieldTests = [
  ["headwear", { part: Object.keys(HEADWEAR_PARTS)[0], color: "#2c5aa0" }],
  ["hairTie", HAIR_TIE_COLORS[0]],
  ["wristband", "#2c5aa0"],
  ["eyewear", { part: Object.keys(EYEWEAR_PARTS)[0], frame: "#222222", tint: "#88aacc" }],
  ["mouthguard", { color: "#2c5aa0", chews: false }],
  ["towel", { color: TOWEL_COLORS[0] }],
  ["earrings", { part: Object.keys(EARRING_PARTS)[0], color: "#d8b24a", sides: "both" }],
  ["facialHair", { part: Object.keys(FACIAL_HAIR_PARTS)[0], color: "#2b1d14" }],
  ["marks", [Object.keys(MARK_PARTS)[0]]],
  ["jerseyCut", Object.keys(CUT_PARTS).find((id) => id !== "tank")],
  ["undershirt", "#2c5aa0"],
];
const hairLook = Object.assign({}, plainLook, { hairStyle: Object.keys(HAIR_PARTS).find((id) => id !== "bald") });
// The card figure and the head on the court are two drawings. A field of the head must show on both; a field of the body only on the figure.
// "Removed" fields have a generator chance of 0 (data/player/avatarConfig.js), so a field that is not drawn is no loss: it is counted, not reported.
const HEAD_AND_FIGURE = ["figure", "head"];
const FIGURE_ONLY = ["figure"];
const REMOVED = ["headwear", "eyewear", "armGear.shootingSleeve", "armGear.armSleeves"];
const intenseOptions = { expression: "intense" };
const drawers = {
  figure: (look, options = {}) => figure(look, options),
  head: (look, options = {}) => head(look, options),
};
// hairStyles: a field such as the hair tie shows only on some hair styles, so the field counts as drawn when any of them changes.
function checkField(label, surfacesToCheck, patchFor, options = {}, hairStyles = [hairLook.hairStyle]) {
  for (const surface of surfacesToCheck) {
    const changed = hairStyles.some(function (hairStyle) {
      const base = Object.assign({}, plainLook, { hairStyle });
      return drawers[surface](base, options) !== drawers[surface](patchFor(base), options);
    });
    if (!changed) {
      if (REMOVED.includes(label)) {
        removedCount += 1;
      } else {
        problem("field " + label + " on the " + surface + ": the generator can set it, but it changes nothing in the picture (generated and never drawn)");
      }
    }
  }
}
let removedCount = 0;
const allHair = Object.keys(HAIR_PARTS).filter((id) => id !== "bald");
checkField("headwear", HEAD_AND_FIGURE, (look) => Object.assign({}, look, { headwear: fieldTests[0][1] }));
checkField("hairTie", HEAD_AND_FIGURE, (look) => Object.assign({}, look, { hairTie: HAIR_TIE_COLORS[0] }), {}, allHair);
checkField("eyewear", HEAD_AND_FIGURE, (look) => Object.assign({}, look, { eyewear: fieldTests[3][1] }));
checkField("mouthguard (with a set jaw)", HEAD_AND_FIGURE, (look) => Object.assign({}, look, { mouthguard: fieldTests[4][1] }), intenseOptions);
checkField("earrings", HEAD_AND_FIGURE, (look) => Object.assign({}, look, { earrings: fieldTests[6][1] }));
checkField("facialHair", HEAD_AND_FIGURE, (look) => Object.assign({}, look, { facialHair: fieldTests[7][1] }));
checkField("marks", HEAD_AND_FIGURE, (look) => Object.assign({}, look, { marks: fieldTests[8][1] }));
checkField("wristband", FIGURE_ONLY, (look) => Object.assign({}, look, { wristband: "#2c5aa0" }));
checkField("towel", FIGURE_ONLY, (look) => Object.assign({}, look, { towel: fieldTests[5][1] }));
checkField("jerseyCut", FIGURE_ONLY, (look) => Object.assign({}, look, { jerseyCut: fieldTests[9][1] }));
const armValues = { shootingSleeve: { side: "both", color: "#2c5aa0" }, armSleeves: "#2c5aa0", elbowPad: { side: "left", color: "#2c5aa0" } };
for (const field of Object.keys(armValues)) {
  checkField("armGear." + field, FIGURE_ONLY, (look) => Object.assign({}, look, { armGear: Object.assign({}, look.armGear, { [field]: armValues[field] }) }));
}

// --- 4. tables that name ids
for (const id of Object.keys(MARK_CHANCES)) {
  if (MARK_PARTS[id] === undefined) {
    problem("MARK_CHANCES names the mark " + id + ", which is not in MARK_PARTS");
  }
}
for (const id of Object.keys(HAIR_BACK_PARTS)) {
  if (HAIR_PARTS[id] === undefined) {
    problem("HAIR_BACK_PARTS has " + id + ", which is not a hair style");
  }
}
for (const [id, expression] of Object.entries(EXPRESSION_PARTS)) {
  if (expression.eyes !== undefined && expression.eyes !== null && EXPRESSION_EYES[expression.eyes] === undefined) {
    problem("expression " + id + " names the eyes " + expression.eyes + ", which do not exist");
  }
  if (expression.mouth !== undefined && expression.mouth !== null && EXPRESSION_MOUTHS[expression.mouth] === undefined) {
    problem("expression " + id + " names the mouth " + expression.mouth + ", which does not exist");
  }
}
for (const pose of Array.isArray(POSES) ? POSES : Object.values(POSES)) {
  if (pose.expression !== undefined && EXPRESSION_PARTS[pose.expression] === undefined) {
    problem("pose " + pose.id + " names the expression " + pose.expression);
  }
  if (pose.arms !== undefined && !["stand", "hold"].includes(pose.arms) && !EXTRA_ARM_POSES.includes(pose.arms) && ROUND_POSES[pose.arms] === undefined) {
    problem("pose " + pose.id + " names the arm pose " + pose.arms);
  }
}

console.log("Parts drawn: " + total + " (one figure and one head each). Fields of the removed kinds not drawn, as decided: " + removedCount + ".");
for (const line of lines) {
  console.log(line);
}
if (problems.length === 0) {
  console.log("No problems.");
} else {
  console.log(problems.length + " problems:");
  for (const text of problems) {
    console.log(" - " + text);
  }
  process.exitCode = 1;
}
