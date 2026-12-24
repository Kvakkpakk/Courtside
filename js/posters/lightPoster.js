import { SEASON_STEPS } from "../../data/league/seasonConfig.js";
import { POSTER } from "../../data/league/posterConfig.js";
import { CIRCUIT_POINTS_TOP, CIRCUIT_POINTS_STEP, CUP_TEAMS } from "../../data/league/seasonConfig.js";
import { figure, getTeam, getBestPlayer, banner, plaque, sceneryRandom } from "./posterKit.js";

// The poster of The Last Light, tournament 4, "Eight Will Enter" (Ola, 24 Dec; docs/planned/cutscenes.md): dusk on a castle on a mountain top. The teams that have secured a place in the Cup are at the gate
// at the top, the teams still competing for a spot are further down the mountain, each by its best player, and the teams that can no longer get in watch from the foot of the mountain.
// Returns an svg string drawn from the real save.

// Who has secured a Cup place, who is still competing and who is out, from the circuit points before the last tournament (the best a team can still win is 160, the least 10).
export function getLightGroups(save) {
  const points = save.season.points;
  const ids = Object.keys(points).map(Number);
  const best = CIRCUIT_POINTS_TOP;
  const least = Math.max(0, CIRCUIT_POINTS_TOP - (ids.length - 1) * CIRCUIT_POINTS_STEP);
  const groups = { in: [], fighting: [], out: [] };
  for (const id of ids) {
    const canPass = ids.filter(function (other) { return other !== id && points[other] + best > points[id] + least; }).length;
    const canBeCaught = ids.filter(function (other) { return other !== id && points[other] + least > points[id] + best; }).length;
    if (canPass < CUP_TEAMS) {
      groups.in.push(id);
    } else if (canBeCaught >= CUP_TEAMS) {
      groups.out.push(id);
    } else {
      groups.fighting.push(id);
    }
  }
  const byPoints = function (a, b) { return points[b] - points[a]; };
  groups.in.sort(byPoints);
  groups.fighting.sort(byPoints);
  groups.out.sort(byPoints);
  return groups;
}

// The path down the mountain, from the gate to the foot (the climbers stand on it in the order of the circuit points).
const PATH = [[500, 342], [330, 410], [690, 478], [310, 546], [700, 614], [290, 682], [640, 726], [540, 790]];

function getPathPoint(distance) {
  let left = distance;
  for (let i = 0; i < PATH.length - 1; i++) {
    const a = PATH[i];
    const b = PATH[i + 1];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (left <= length) {
      return { x: a[0] + (b[0] - a[0]) * left / length, y: a[1] + (b[1] - a[1]) * left / length };
    }
    left -= length;
  }
  return { x: PATH[PATH.length - 1][0], y: PATH[PATH.length - 1][1] };
}

function getPathLength() {
  let total = 0;
  for (let i = 0; i < PATH.length - 1; i++) {
    total += Math.hypot(PATH[i + 1][0] - PATH[i][0], PATH[i + 1][1] - PATH[i][1]);
  }
  return total;
}

// The scene: a red dusk, one big mountain with its top cut off flat and the castle standing on that flat top, and the path winding down.
function drawCastle() {
  const random = sceneryRandom(31);
  let out = '<rect width="1000" height="760" fill="url(#lightSky)"/>' +
    '<circle cx="500" cy="300" r="190" fill="#ff7a3c" opacity="0.25"/><circle cx="500" cy="300" r="100" fill="#ffb060" opacity="0.35"/>';
  for (let i = 0; i < 40; i++) {
    out += '<circle cx="' + Math.round(random() * 1000) + '" cy="' + Math.round(random() * 190) + '" r="' + (0.6 + random() * 1.2).toFixed(1) + '" fill="#fff" opacity="' + (0.25 + random() * 0.4).toFixed(2) + '"/>';
  }
  // The far ridges, then the big mountain: flat top 320 wide (the castle is 240 wide), growing wide toward the foot.
  out += '<path d="M-20,470 L120,380 L260,450 L380,370 L620,370 L780,440 L900,370 L1020,450 V760 H-20Z" fill="#7a2c34" opacity="0.8"/>' +
    '<path d="M340,340 H660 L1160,760 H-160Z" fill="#3b151d"/>' +
    '<path d="M500,340 H660 L1160,760 H640Z" fill="#2a0e15" opacity="0.55"/>';
  // The castle: walls, towers, a gate arch and lit windows, stretched to 320 wide to sit on the flat top of the mountain.
  out += '<g transform="translate(500,340) scale(1.3333,1.1) translate(-500,-340)"><g fill="#240b12" stroke="#10040a" stroke-width="3">' +
    '<rect x="395" y="215" width="210" height="125"/><rect x="380" y="150" width="50" height="190"/><rect x="570" y="150" width="50" height="190"/><rect x="465" y="120" width="70" height="220"/>' +
    '<path d="M375,150 L405,100 L435,150Z M565,150 L595,100 L625,150Z M460,120 L500,60 L540,120Z"/></g>' +
    '<g fill="#240b12" stroke="#10040a" stroke-width="3">';
  for (const x of [395, 425, 455, 545, 575, 605]) {
    out += '<rect x="' + (x - 6) + '" y="205" width="14" height="14"/>';
  }
  out += "</g>" +
    '<path d="M470,340 V285 Q500,250 530,285 V340Z" fill="#ffc86a" stroke="#10040a" stroke-width="3"/>' +
    '<g fill="#ffc86a"><rect x="391" y="190" width="10" height="20" rx="4"/><rect x="409" y="190" width="10" height="20" rx="4"/><rect x="581" y="190" width="10" height="20" rx="4"/><rect x="599" y="190" width="10" height="20" rx="4"/><rect x="490" y="160" width="20" height="30" rx="8"/><rect x="490" y="215" width="20" height="30" rx="8"/></g></g>';
  // The winding path.
  out += '<path d="M' + PATH.map(function (point) { return point[0] + "," + point[1]; }).join(" L") + '" fill="none" stroke="#e8b27a" stroke-width="14" stroke-linecap="round" stroke-linejoin="round" opacity="0.55"/>';
  return out;
}

export function drawLightPoster(save) {
  const step = SEASON_STEPS.find(function (entry) { return entry.id === "tournament4"; });
  const groups = getLightGroups(save);
  let out = "";
  const twoRows = groups.in.length > 4;
  // The foot of the mountain: the teams that watch, dimmed, in the corners.
  groups.out.slice(0, 4).forEach(function (id, index) {
    const team = getTeam(save, id);
    const player = team === undefined ? undefined : getBestPlayer(save, id);
    if (player === undefined) {
      return;
    }
    const left = index % 2 === 0;
    const x = left ? 60 + Math.floor(index / 2) * 66 : 940 - Math.floor(index / 2) * 66;
    out += figure(player, team, x, 726, { width: 52, back: true, expression: "neutral", heat: -1, label: true, labelSize: 10 }).markup;
  });
  // The climbers stand on the path in the order of the circuit points: the team closest to a place is highest, the one furthest behind lowest.
  // The climbers stand on the path in the order of the circuit points (the closest to a place highest). Each is put at the first spot down the path where he
  // does not cover another climber or his name; if they do not all fit, the spacing is tightened a little and tried again.
  const count = groups.fighting.length;
  const total = getPathLength();
  let spots = [];
  for (let spacing = 1.7; spacing > 0.4; spacing -= 0.05) {
    spots = [];
    for (let index = 0; index < count; index++) {
      let distance = index === 0 ? (twoRows ? 150 : 90) : spots[index - 1].distance + 8;
      let found = null;
      for (; distance < total - 10; distance += 4) {
        const point = getPathPoint(distance);
        if (point.y > 688) {
          break;
        }
        const clear = spots.every(function (other) {
          return Math.pow((point.x - other.x) / (78 * spacing), 2) + Math.pow((point.y - other.y) / (64 * spacing), 2) >= 1;
        });
        if (clear) {
          found = { x: point.x, y: point.y, distance: distance };
          break;
        }
      }
      if (found === null) {
        break;
      }
      spots.push(found);
    }
    if (spots.length === count) {
      break;
    }
  }
  groups.fighting.forEach(function (id, index) {
    const team = getTeam(save, id);
    const player = team === undefined ? undefined : getBestPlayer(save, id);
    const spot = spots[index];
    if (player === undefined || spot === undefined) {
      return;
    }
    const width = 30 + 22 * ((spot.y - 342) / 340);
    out += figure(player, team, spot.x, spot.y, { width: width, back: true, expression: "intense", label: true, labelSize: Math.max(9, Math.round(width / 5)), shadowOpacity: 0.3 }).markup;
  });
  // The gate: the teams that have secured a place, in two rows in front of the castle, cheering, with their names.
  const columns = twoRows ? Math.ceil(groups.in.length / 2) : groups.in.length;
  groups.in.forEach(function (id, index) {
    const team = getTeam(save, id);
    const player = team === undefined ? undefined : getBestPlayer(save, id);
    if (player === undefined) {
      return;
    }
    const column = twoRows ? Math.floor(index / 2) : index;
    const x = 500 + (column - (columns - 1) / 2) * 74;
    out += figure(player, team, x, twoRows && index % 2 === 1 ? 408 : 352, { width: 36, expression: "celebrating", shadowOpacity: 0.3, label: true, labelSize: 10 }).markup;
  });
  return '<svg class="poster" viewBox="0 0 1000 760" role="img" aria-label="The Last Light poster">' +
    '<defs><linearGradient id="lightSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a0f1e"/><stop offset="0.4" stop-color="#8f2a2e"/><stop offset="0.75" stop-color="#e0583a"/><stop offset="1" stop-color="#ffb060"/></linearGradient></defs>' +
    drawCastle() + out +
    plaque(groups.in.length + " have won a place at the gate, " + groups.fighting.length + " are still climbing, " + groups.out.length + " can only watch.", "#f3efe6") +
    banner(step, undefined, "#ff6a55", "#f3efe6", "#ff6a55", true) + "</svg>";
}
