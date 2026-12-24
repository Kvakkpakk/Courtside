import { SEASON_STEPS } from "../../data/league/seasonConfig.js";
import { POSTER } from "../../data/league/posterConfig.js";
import { getStandings } from "../season/season.js";
import { getPlayerValue } from "../league/value.js";
import { figure, getTeam, getBestPlayer, banner, plaque, sceneryRandom } from "./posterKit.js";

// The poster of The First Frost, tournament 2, "Underdogs First" (Ola, 24 Dec; docs/planned/cutscenes.md): the bottom eight teams of last year trek through cold mountains, each by its best
// player. The better the player is in the league, the more fierce and determined he looks. Returns an svg string drawn from the real save.

// The bottom teams of last year (the last ranking in the history, worst first), or of the circuit so far when there is no history.
export function getFrostTeams(save) {
  const history = save.history || [];
  const ranking = history.length > 0 && history[history.length - 1].ranking ? history[history.length - 1].ranking.slice() : getStandings(save.season);
  return ranking.slice(-POSTER.frostTeams).reverse().map(function (id) { return getTeam(save, id); }).filter(function (team) { return team !== undefined; });
}

// How fierce a player looks: from his place among all the players of the league by value.
function getFierceness(save, player) {
  const values = save.playerDatabase.map(getPlayerValue).sort(function (a, b) { return b - a; });
  const rank = values.findIndex(function (value) { return value <= getPlayerValue(player); });
  return 1 - Math.min(1, rank / Math.max(1, values.length * 0.5));
}

function drawMountains() {
  const random = sceneryRandom(11);
  let out = '<rect width="1000" height="760" fill="url(#frostSky)"/>';
  // A faint aurora behind the peaks.
  out += '<path d="M0,230 Q250,120 500,210 T1000,160 V260 H0Z" fill="#7be0c0" opacity="0.12"/><path d="M0,280 Q300,190 560,270 T1000,230 V320 H0Z" fill="#9a8cf0" opacity="0.1"/>';
  for (let i = 0; i < 70; i++) {
    out += '<circle cx="' + Math.round(random() * 1000) + '" cy="' + Math.round(random() * 300) + '" r="' + (0.6 + random() * 1.4).toFixed(1) + '" fill="#fff" opacity="' + (0.3 + random() * 0.5).toFixed(2) + '"/>';
  }
  out += '<path d="M-20,470 L90,380 L200,450 L330,350 L470,440 L600,360 L740,450 L870,370 L1020,450 V760 H-20Z" fill="#27405f" opacity="0.55"/>';
  return out;
}

// One peak: a triangle with a shaded side, a snow cap and a small ledge beside the summit where the player stands.
function drawPeak(x, summitY, baseY, halfWidth, color, shade, side, footY, footWidth) {
  const slopeHalf = halfWidth * (footY - summitY) / (baseY - summitY);
  const standX = x + side * slopeHalf * 0.55;
  let out = '<path d="M' + x + "," + summitY + " L" + (x - halfWidth) + "," + baseY + " L" + (x + halfWidth) + "," + baseY + 'Z" fill="' + color + '"/>' +
    '<path d="M' + x + "," + summitY + " L" + (x + halfWidth) + "," + baseY + " L" + (x + halfWidth * 0.1) + "," + baseY + 'Z" fill="' + shade + '" opacity="0.55"/>';
  // The snow cap follows the slopes exactly: its top corners lie on the two edges of the peak, with a ragged lower edge.
  const slope = halfWidth / (baseY - summitY);
  const depth = (baseY - summitY) * 0.095;
  const w = slope * depth;
  out += '<path d="M' + x + "," + summitY + " L" + (x - w) + "," + (summitY + depth) + " L" + (x - w * 0.5) + "," + (summitY + depth * 0.7) + " L" + (x - w * 0.15) + "," + (summitY + depth * 1.15) + " L" + (x + w * 0.3) + "," + (summitY + depth * 0.75) + " L" + (x + w * 0.6) + "," + (summitY + depth * 0.95) + " L" + (x + w) + "," + (summitY + depth) + 'Z" fill="#eef6ff"/>';
  return { markup: out, standX: standX };
}

// Snow falls over the scene but never over a player or a name.
function drawSnow(clear) {
  const random = sceneryRandom(5);
  let out = "";
  for (let i = 0; i < 160; i++) {
    const x = Math.round(random() * 1000);
    const y = Math.round(random() * 760);
    const r = (1 + random() * 2.2).toFixed(1);
    const opacity = (0.35 + random() * 0.5).toFixed(2);
    if (clear.some(function (box) { return x > box[0] - 4 && x < box[1] + 4 && y > box[2] - 4 && y < box[3] + 4; })) {
      continue;
    }
    out += '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#fff" opacity="' + opacity + '"/>';
  }
  return out;
}

export function drawFrostPoster(save) {
  const step = SEASON_STEPS.find(function (entry) { return entry.id === "tournament2"; });
  const teams = getFrostTeams(save);
  // Each team has a peak of its own and its best player stands beside the summit: the four teams that finished last on the near peaks (the very last one furthest to the left), the next four further back.
  const rows = [
    { xs: [190, 400, 610, 820], summitY: 480, baseY: 760, half: 215, footY: 615, width: 70, color: "#3f5f88", shade: "#1b2f4d" },
    { xs: [125, 375, 625, 875], summitY: 215, baseY: 700, half: 280, footY: 365, width: 60, color: "#5d7fa8", shade: "#2d4666" }
  ];
  let peaks = "";
  let walkers = "";
  const placed = [];
  const clear = [];
  teams.forEach(function (team, index) {
    const row = rows[Math.floor(index / 4)];
    if (row === undefined) {
      return;
    }
    const column = index % 4;
    placed.push({ team: team, row: row, x: row.xs[column], side: Math.floor(index / 4) === 0 ? 1 : -1, order: index });
  });
  // The far row is drawn first so that the near peaks cover its feet.
  placed.slice().sort(function (a, b) { return b.order - a.order; }).forEach(function (entry) {
    const row = entry.row;
    const peak = drawPeak(entry.x, row.summitY, row.baseY, row.half, row.color, row.shade, entry.side, row.footY, row.width);
    peaks += peak.markup;
    const player = getBestPlayer(save, entry.team.id);
    if (player === undefined) {
      return;
    }
    const fierce = getFierceness(save, player);
    const expression = fierce > 0.8 ? "angry" : fierce > 0.55 ? "intense" : fierce > 0.3 ? "neutral" : "cold";
    const made = figure(player, entry.team, peak.standX, row.footY, { width: row.width, expression: expression, heat: fierce > 0.55 ? -1 : -2, label: true, labelSize: Math.max(11, Math.round(row.width / 5.5)), shadow: false });
    peaks += made.markup;
    clear.push([peak.standX - row.width * 0.75, peak.standX + row.width * 0.75, made.top, made.bottom + row.width * 0.45]);
  });
  return '<svg class="poster" viewBox="0 0 1000 760" role="img" aria-label="The First Frost poster">' +
    '<defs><linearGradient id="frostSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c1630"/><stop offset="0.55" stop-color="#27456f"/><stop offset="1" stop-color="#8fb6d8"/></linearGradient></defs>' +
    drawMountains() + peaks + drawSnow(clear) +
    plaque("Last year's bottom " + teams.length + " go first, and the best of them don't plan to stay down.", "#f3efe6") +
    banner(step, undefined, "#9fd8ff", "#f3efe6", "#9fd8ff", true) + "</svg>";
}
