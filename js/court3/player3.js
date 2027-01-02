import { createAvatarSvg } from "../shared/avatar.js";
import { getShortName } from "../shared/names.js";
import { getLook } from "../generation/look.js";
import { getWarmupKit } from "../generation/kit.js";
import { COURT3_SEATED } from "../../data/match3/court3ViewConfig.js";
import { FIGURE_FEET_PER_UNIT, FIGURE_SOLE_UNIT, FIGURE_BOX } from "../../data/match3/court3ViewConfig.js";

// One figure of the court3 view: the round avatar (the new design, js/shared/avatarRound.js) with its full-detail head, drawn at the court's scale and set down with his soles on the spot.
// One picture, made once. The ball he holds is drawn by the court beside his hand (the avatar's own holding pose puts the ball over the face of a small figure). No engine logic.

// How far above the spot the top of the box is (units of the box), so the soles land on the spot.
const SOLE_SHARE = (FIGURE_SOLE_UNIT - FIGURE_BOX.y) / FIGURE_BOX.height;

// Where the lowest point of the shoes is in the figure's box (units) for most players; the bench men are moved so theirs are all there.
const BENCH_FEET_UNIT = 190;

// The lowest point of the SHOES of a picture on the screen (pixels): the shoe groups of the avatar are the two <g class="shoe">. (the figure's lowest element is a
// shadow or a background shape, so the bottom of the whole drawing says nothing about where the soles are, and soles differ a few units between shoe styles.)
function getLowestPixel(svg) {
  let low = -Infinity;
  for (const part of svg.querySelectorAll("g.shoe")) { low = Math.max(low, part.getBoundingClientRect().bottom); }
  return low;
}
function getPixelsPerUnit(svg) {
  const group = svg.querySelector("g");
  return group.getBoundingClientRect().height / group.getBBox().height;
}

function createPictureFrom(look, options) {
  const template = document.createElement("template");
  template.innerHTML = createAvatarSvg(look, options);
  const picture = template.content.firstElementChild;
  picture.removeAttribute("class");
  return picture;
}

function createPicture(look, kit, details) {
  return createPictureFrom(look, { kit, number: details.number, towel: false, pose: "stand", age: details.age, heat: details.heat, expression: details.expression });
}

// `player` is the player object, `kit` the colours of his team, `details`: { number, age, heat, expression } (all optional). The figure is an element of its own (a layer: the court's
// camera and floor do not repaint when he moves, docs/built/court-model.md "Layered drawing"), sized in pixels by setScale(pixelsPerFoot) and set down with place(px, py), the spot under
// his soles in pixels. Returns { element, id, y, setScale, place }.
export function createFigure3(player, kit, details) {
  const look = getLook(player);
  const own = { number: details !== undefined && details.number !== undefined ? details.number : look.number, age: details === undefined ? player.age : details.age, heat: details === undefined ? 0 : details.heat, expression: details === undefined ? undefined : details.expression };
  const element = document.createElement("div");
  element.className = "court3__figure";
  element.dataset.figure = String(player.id);
  element.style.cssText = "position:absolute;left:0;top:0;will-change:transform;pointer-events:auto";
  // Hover shows his name, a click opens his player card in a new tab. The layers round the figures do not catch the pointer, only the figures do.
  element.dataset.name = getShortName(player);
  element.setAttribute("role", "link");
  element.setAttribute("aria-label", element.dataset.name + " (player card)");
  element.addEventListener("click", function () { window.open("./player.html?id=" + encodeURIComponent(player.id), "_blank", "noopener"); });
  const picture = createPicture(look, kit, own);
  picture.style.cssText = "position:absolute;left:0;top:0";
  element.append(picture);
  // The pictures of a man on the bench (made when he first sits, one per seat look): the standing avatar in the warm-up top.
  const bench = new Map();
  const getBench = function (seatLook) {
    if (!bench.has(seatLook)) {
      const warm = getWarmupKit(kit);
      const options = { kit: warm, number: own.number, age: own.age, expression: own.expression };
      const made = [];
      // Every man on the bench is the whole standing figure in the warm-up top, drawn in front of the bench (his feet a little below its front edge); the seat's look adds a towel (no tilt).
      const towelLook = seatLook === "sitTowel" ? { ...look, towel: { color: kit.trim } } : look;
      const body = createPictureFrom(towelLook, { ...options, towel: seatLook === "sitTowel", pose: "stand" });
      made.push({ node: body, kind: "stand" });
      // The lowest point of his shoes differs a little between players (size, shoe style): measured once, so every man on the bench has his feet on the same line.
      const probe = document.createElement("div");
      probe.style.cssText = "position:absolute;visibility:hidden;left:-9999px;top:0";
      probe.append(body);
      document.body.append(probe);
      const group = body.querySelector("g");
      const box = group.getBBox();
      const perUnit = getPixelsPerUnit(body);
      // Where the soles are in the picture's units (from the top of its first group).
      const soleUnit = box.y + (getLowestPixel(body) - group.getBoundingClientRect().top) / perUnit;
      probe.remove();
      made[0].shift = BENCH_FEET_UNIT - soleUnit;
      for (const entry of made) { entry.node.style.cssText += ";position:absolute;left:0;top:0"; entry.node.style.display = "none"; element.append(entry.node); }
      bench.set(seatLook, made);
    }
    return bench.get(seatLook);
  };
  let width = 0;
  let height = 0;
  let pixelsPerFoot = 1;
  let shown = "court";
  // Sizes of every picture: all are the standing box.
  const layout = function () {
    const unit = FIGURE_FEET_PER_UNIT * pixelsPerFoot;
    const all = [{ node: picture, kind: "stand" }].concat([...poses.values()].map(function (node) { return { node, kind: "pose" }; }), ...bench.values());
    for (const entry of all) {
      const units = FIGURE_BOX.height;
      entry.node.setAttribute("width", width.toFixed(1));
      entry.node.setAttribute("height", (units * unit).toFixed(1));
      entry.node.style.top = ((entry.shift === undefined ? 0 : entry.shift) * unit).toFixed(1) + "px";
    }
  };
  // The court pictures in another pose: made when first wanted, one per pose, shown in place of the standing one.
  const poses = new Map();
  let posed = null;
  const show = function (name) {
    shown = name;
    picture.style.display = name === "court" && posed === null ? "" : "none";
    for (const [pose, node] of poses) { node.style.display = name === "court" && pose === posed ? "" : "none"; }
    for (const [key, entries] of bench) { for (const entry of entries) { entry.node.style.display = key === name ? "" : "none"; } }
  };
  return {
    id: player.id,
    element,
    y: 0,
    setScale(ppf) {
      pixelsPerFoot = ppf;
      width = FIGURE_BOX.width * FIGURE_FEET_PER_UNIT * ppf;
      height = FIGURE_BOX.height * FIGURE_FEET_PER_UNIT * ppf;
      layout();
    },
    // The arm pose on the court (a key of the avatar's poses), or none (standing).
    setPose(pose) {
      const wanted = pose === undefined ? null : pose;
      if (wanted === posed) { return; }
      if (wanted !== null && !poses.has(wanted)) {
        const node = createPictureFrom(look, { kit, number: own.number, towel: false, pose: wanted, age: own.age, heat: own.heat, expression: own.expression });
        node.style.cssText = "position:absolute;left:0;top:0;display:none";
        element.append(node);
        poses.set(wanted, node);
        layout();
      }
      posed = wanted;
      show(shown);
    },
    // On the bench (`seatLook`, see COURT3_SEATED) or back on the court (false).
    setSeated(seated, seatLook) {
      const name = seated ? (seatLook === undefined ? "sit" : seatLook) : "court";
      if (name !== shown) { getBench(name === "court" ? "stand" : name); layout(); show(name); }
    },
    place(px, py, courtY) {
      this.y = courtY;
      element.style.transform = "translate(" + (px - width / 2).toFixed(1) + "px," + (py - height * SOLE_SHARE).toFixed(1) + "px)";
    },
  };
}
