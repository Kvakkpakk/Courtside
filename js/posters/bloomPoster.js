import { SEASON_STEPS } from "../../data/league/seasonConfig.js";
import { POSTER } from "../../data/league/posterConfig.js";
import { figure, getTeam, getBestPlayer, banner, plaque, sceneryRandom, label } from "./posterKit.js";

// The poster of The Full Bloom, tournament 3, "The Rotation Test" (Ola, 24 Dec; docs/planned/cutscenes.md): the middle of the journey and the hardest part. Each team's best player is drawn
// drained, and the flowers around him wilt as his stamina bar goes yellow. It is read from the season's real minutes: the teams that ran their stars hardest look the most battered.
// Returns an svg string drawn from the real save.

// The minutes a player has played per game this season (all games, both brackets), or null with no games yet.
export function getMinutesLoad(save, player) {
  const stats = save.season.stats[player.id];
  if (stats === undefined) {
    return null;
  }
  const games = stats.winners.games + stats.consolation.games;
  return games === 0 ? null : (stats.winners.minutes + stats.consolation.minutes) / games;
}

// 0 (fresh) to 1 (battered): relative to the other stars on the poster (Ola, 24 Dec), so the star with the fewest minutes per game is the freshest and the one with
// the most minutes the most battered, and every poster shows a spread.
export function getLoad(minutes, lowest, highest) {
  if (minutes === null || highest - lowest < 0.5) {
    return 0;
  }
  return Math.max(0, Math.min(1, (minutes - lowest) / (highest - lowest)));
}

function barColor(load) {
  return load < 0.4 ? "#4fbf4a" : load < 0.7 ? "#f2c230" : "#d84a4a";
}

// One flower: upright and bright when the star is fresh, bent over with brown petals as he tires.
function flower(x, y, height, load, colors, flip) {
  const bend = load * 12 * flip;
  const topX = x + bend;
  const topY = y - height * (1 - load * 0.5);
  const petal = load > 0.55 ? "#9a7a52" : load > 0.3 ? "#c9a46a" : colors[0];
  const centre = load > 0.55 ? "#6a4a2a" : colors[1];
  const hang = load * 7;
  let out = '<path d="M' + x + "," + y + " Q" + x + "," + (y - height * 0.7) + " " + topX + "," + topY + '" fill="none" stroke="#12301a" stroke-width="5" stroke-linecap="round"/>' +
    '<path d="M' + x + "," + y + " Q" + x + "," + (y - height * 0.7) + " " + topX + "," + topY + '" fill="none" stroke="' + (load > 0.55 ? "#6f7a3a" : "#3f9a3a") + '" stroke-width="2.6" stroke-linecap="round"/>';
  const r = 4.6 - load * 1.2;
  for (const [dx, dy] of [[0, -6], [6, -2], [4, 5], [-4, 5], [-6, -2]]) {
    out += '<circle cx="' + (topX + dx * (1 - load * 0.2)) + '" cy="' + (topY + dy + hang) + '" r="' + r.toFixed(1) + '" fill="' + petal + '" stroke="#12301a" stroke-width="1.4"/>';
  }
  return out + '<circle cx="' + topX + '" cy="' + (topY + hang) + '" r="3" fill="' + centre + '" stroke="#12301a" stroke-width="1.2"/>';
}

function drawMeadow() {
  const random = sceneryRandom(23);
  let out = '<rect width="1000" height="760" fill="url(#bloomSky)"/>' +
    '<circle cx="860" cy="170" r="46" fill="#fff3b0"/><g stroke="#ffe27a" stroke-width="5" stroke-linecap="round">';
  for (let a = 0; a < 360; a += 30) {
    out += '<path d="M' + (860 + 58 * Math.cos(a * Math.PI / 180)) + "," + (170 + 58 * Math.sin(a * Math.PI / 180)) + " L" + (860 + 74 * Math.cos(a * Math.PI / 180)) + "," + (170 + 74 * Math.sin(a * Math.PI / 180)) + '"/>';
  }
  out += "</g>" +
    '<path d="M-20,330 Q200,250 420,320 T820,300 T1020,330 V760 H-20Z" fill="#8fcf7a"/>' +
    '<path d="M-20,400 Q240,330 500,400 T1020,390 V760 H-20Z" fill="#6fbf5a"/>' +
    '<path d="M-20,470 Q300,420 600,470 T1020,460 V760 H-20Z" fill="#54a846"/>';
  for (let i = 0; i < 90; i++) {
    const x = Math.round(random() * 1000);
    const y = Math.round(340 + random() * 400);
    out += '<circle cx="' + x + '" cy="' + y + '" r="' + (1.6 + random() * 1.6).toFixed(1) + '" fill="' + ["#f4a6c8", "#f7d154", "#ffffff", "#e8798b"][Math.floor(random() * 4)] + '" opacity="0.7"/>';
  }
  return out;
}

export function drawBloomPoster(save) {
  const step = SEASON_STEPS.find(function (entry) { return entry.id === "tournament3"; });
  const cast = save.teams.map(function (team) {
    const player = getBestPlayer(save, team.id);
    return player === undefined ? null : { team: team, player: player, minutes: getMinutesLoad(save, player) };
  }).filter(function (entry) { return entry !== null; });
  const known = cast.map(function (entry) { return entry.minutes; }).filter(function (minutes) { return minutes !== null; });
  const lowest = Math.min.apply(null, known);
  const highest = Math.max.apply(null, known);
  // Rows by team order of the circuit so far: back row first.
  const rows = [cast.slice(0, 8), cast.slice(8, 16)];
  const specs = [{ foot: 486, width: 80, xs: (i) => 70 + 118 * i }, { foot: 668, width: 86, xs: (i) => 129 + 118 * i }];
  let out = "";
  let flowers = "";
  rows.forEach(function (row, rowIndex) {
    const spec = specs[rowIndex];
    row.forEach(function (entry, i) {
      const x = spec.xs(i);
      const load = getLoad(entry.minutes, lowest, highest);
      const palette = (i + rowIndex) % 2 === 0 ? ["#f4a6c8", "#f7d154"] : ["#f7d154", "#e8798b"];
      const expression = load > 0.7 ? "gassed" : load > 0.4 ? "hot" : "neutral";
      const heat = load > 0.4 ? 1 : 0;
      const gap = spec.width * 0.55;
      flowers += flower(x - gap, spec.foot, 34, load, palette, -1) + flower(x - gap * 0.6, spec.foot + 4, 24, load, palette, -1) +
        flower(x + gap, spec.foot, 34, load, palette, 1) + flower(x + gap * 0.6, spec.foot + 4, 24, load, palette, 1);
      out += figure(entry.player, entry.team, x, spec.foot, { width: spec.width, expression: expression, heat: heat }).markup;
      out += '<rect x="' + (x - 24) + '" y="' + (spec.foot + 3) + '" width="48" height="6" rx="3" fill="#1c1428" stroke="#000" stroke-width="1"/>' +
        '<rect x="' + (x - 23) + '" y="' + (spec.foot + 4) + '" width="' + Math.round(46 * (1 - load * 0.85)) + '" height="4" rx="2" fill="' + barColor(load) + '"/>' +
        label(x, spec.foot + 22, entry.player.lastName === undefined ? "" : entry.player.firstName.charAt(0) + ". " + entry.player.lastName, entry.team.nickname, 11);
    });
  });
  return '<svg class="poster" viewBox="0 0 1000 760" role="img" aria-label="The Full Bloom poster">' +
    '<defs><linearGradient id="bloomSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fc4f0"/><stop offset="1" stop-color="#d8f0ff"/></linearGradient></defs>' +
    drawMeadow() + out + flowers +
    plaque("Every star carries his team. The more minutes, the more the flowers wilt.") +
    banner(step, undefined, "#f2c14e", "#f3efe6", "#f2c14e", true) + "</svg>";
}
