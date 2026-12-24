import { getYearLabel } from "../shared/years.js";
import { AWARDS, CABINET_ROWS, TROPHY_COLORS, DUST_FROM, WEBS_FROM, HEAVY_FROM } from "../../data/league/awardsConfig.js";
import { getWinYears } from "../season/awards.js";
import { createSeededRandom, hashText } from "../shared/seeded.js";

// The trophy cabinet of a team (Ola, 24 Dec): one trophy per win with its year, in the color of the tournament; dust and cobwebs by the years since the last trophy.

const NS = "http://www.w3.org/2000/svg";

function svg(tag, attributes, text) {
  const element = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attributes || {})) {
    element.setAttribute(key, value);
  }
  if (text !== undefined) {
    element.textContent = text;
  }
  return element;
}

function makeTrophy(award, year, big) {
  const color = TROPHY_COLORS[award.id];
  const root = svg("svg", { viewBox: "0 0 60 96", width: big ? 68 : 56, height: big ? 109 : 90, class: "trophy" });
  root.append(svg("title", {}, award.title + " " + getYearLabel(year)));
  // base, stem, cup, handles
  root.append(svg("rect", { x: 6, y: 78, width: 48, height: 14, rx: 2, fill: "#3b2f25" }));
  root.append(svg("text", { x: 30, y: 88.5, "text-anchor": "middle", "font-size": 11, fill: "#e8d9a8", "font-weight": "bold" }, getYearLabel(year)));
  root.append(svg("rect", { x: 26, y: 62, width: 8, height: 17, fill: color, stroke: "#00000055" }));
  root.append(svg("path", { d: "M12 14 H48 V30 C48 46 38 60 30 62 C22 60 12 46 12 30 Z", fill: color, stroke: "#00000066", "stroke-width": 1.5 }));
  root.append(svg("path", { d: "M12 18 C2 18 2 38 14 40 M48 18 C58 18 58 38 46 40", fill: "none", stroke: color, "stroke-width": 3 }));
  root.append(svg("text", { x: 30, y: 42, "text-anchor": "middle", "font-size": big ? 22 : 18, fill: "#ffffffcc" }, award.emblem + "\uFE0E"));
  return root;
}

function webPath(corner, size) {
  // A cobweb in one corner of the cabinet: three threads and two arcs.
  const x = corner.x;
  const y = corner.y;
  const dx = corner.dx * size;
  const dy = corner.dy * size;
  return "M" + x + " " + y + " L" + (x + dx) + " " + y + " M" + x + " " + y + " L" + (x + dx * 0.8) + " " + (y + dy * 0.8) + " M" + x + " " + y + " L" + x + " " + (y + dy) +
    " M" + (x + dx * 0.5) + " " + y + " Q" + (x + dx * 0.4) + " " + (y + dy * 0.4) + " " + x + " " + (y + dy * 0.5) +
    " M" + (x + dx * 0.8) + " " + y + " Q" + (x + dx * 0.65) + " " + (y + dy * 0.65) + " " + x + " " + (y + dy * 0.8);
}

export function makeCabinet(save, teamId) {
  const wins = getWinYears(save, teamId);
  const trophies = [];
  for (const award of AWARDS) {
    for (const year of wins[award.id] || []) {
      trophies.push({ award: award, year: year });
    }
  }
  trophies.sort(function (a, b) { return a.year - b.year; });
  const last = trophies.length === 0 ? 0 : Math.max(...trophies.map(function (entry) { return entry.year; }));
  const dry = trophies.length === 0 ? save.year - 1 : save.year - last;
  const box = document.createElement("section");
  box.className = "cabinet";
  const label = document.createElement("h2");
  label.className = "cabinet__title";
  label.textContent = "Trophy cabinet";
  const note = document.createElement("p");
  note.className = "cabinet__note";
  note.textContent = trophies.length === 0 ? "Empty. " + dry + (dry === 1 ? " season" : " seasons") + " without a trophy." : trophies.length + (trophies.length === 1 ? " trophy" : " trophies") + (dry > 0 ? ", the last " + dry + (dry === 1 ? " season" : " seasons") + " ago." : ", the last this season.");
  const glass = document.createElement("div");
  glass.className = "cabinet__glass";
  // One shelf per tournament, the Cup on top (CABINET_ROWS); an empty cabinet shows one bare shelf.
  const rows = CABINET_ROWS.filter(function (id) { return trophies.some(function (entry) { return entry.award.id === id; }); });
  for (const id of rows.length === 0 ? [null] : rows) {
    const shelf = document.createElement("div");
    shelf.className = "cabinet__shelf";
    if (id === null) {
      shelf.style.minHeight = "6rem";
    }
    for (const entry of trophies.filter(function (item) { return item.award.id === id; })) {
      shelf.append(makeTrophy(entry.award, entry.year, entry.award.id === "cup"));
    }
    glass.append(shelf);
  }
  // Dust and webs on top of the glass.
  const level = dry >= HEAVY_FROM ? 3 : dry >= WEBS_FROM ? 2 : dry >= DUST_FROM ? 1 : 0;
  if (level > 0) {
    const overlay = svg("svg", { class: "cabinet__dust", viewBox: "0 0 400 120", preserveAspectRatio: "none" });
    const random = createSeededRandom(hashText("dust|" + teamId + "|" + dry));
    overlay.append(svg("rect", { x: 0, y: 0, width: 400, height: 120, fill: "#b9b09a", opacity: [0, 0.08, 0.16, 0.28][level] }));
    for (let i = 0; i < level * 60; i++) {
      overlay.append(svg("circle", { cx: random() * 400, cy: 60 + random() * 60, r: 0.6 + random() * 1.4, fill: "#d7cfba", opacity: 0.35 + random() * 0.4 }));
    }
    if (level >= 2) {
      const corners = [{ x: 0, y: 0, dx: 1, dy: 1 }, { x: 400, y: 0, dx: -1, dy: 1 }];
      if (level >= 3) {
        corners.push({ x: 0, y: 120, dx: 1, dy: -1 }, { x: 400, y: 120, dx: -1, dy: -1 });
      }
      corners.forEach(function (corner, index) {
        overlay.append(svg("path", { d: webPath(corner, level >= 3 ? 90 : 60 + index * 10), fill: "none", stroke: "#e9e6dc", "stroke-width": 1, opacity: 0.8 }));
      });
    }
    glass.append(overlay);
  }
  box.append(label, note, glass);
  box.title = level === 0 ? "A trophy this or last season: the glass is clean." : level === 1 ? "Dust is gathering." : level === 2 ? "Cobwebs: " + dry + " seasons without a trophy." : "Thick with dust and cobwebs: " + dry + " seasons without a trophy.";
  return box;
}
