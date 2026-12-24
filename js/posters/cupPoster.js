import { createAvatarSvg } from "../shared/avatar.js";
import { getLook } from "../generation/look.js";
import { getKits } from "../generation/kit.js";
import { getRosterPlayers } from "../league/rosters.js";
import { getStandings } from "../season/season.js";
import { getShortName } from "../shared/names.js";
import { SEASON_STEPS } from "../../data/league/seasonConfig.js";
import { POSTER } from "../../data/league/posterConfig.js";
import { FULL_BOX, SEATED_BOX, esc, place, banner } from "./posterKit.js";

// The poster of The Coronation (Ola, 24 Dec; docs/planned/cutscenes.md): the top star of each of the eight Cup teams looks up toward the throne, where the reigning Cup MVP
// sits with the crown on his head. If he did not make it, the crown sits on an empty chair. The name and the slogan of the tournament are the banner above.
// Returns an svg string drawn from the real save.


// The eight teams of the Cup: the Cup's own field when it has started, else the top eight of the circuit.
export function getCupField(save) {
  const season = save.season;
  const ids = season.cup !== null && season.cup !== undefined ? season.cup.teams : getStandings(season).slice(0, POSTER.cupTeams);
  return ids.map(function (id) { return save.teams.find(function (team) { return team.id === id; }); }).filter(function (team) { return team !== undefined; });
}

// The reigning Cup MVP: the player who still holds the crown.
export function getReigningMvp(save) {
  return save.playerDatabase.find(function (player) { return player.holds !== undefined && player.holds.includes("cup"); }) || null;
}

export function drawCrown(x, y, scale) {
  return '<g transform="translate(' + x + "," + y + ") scale(" + scale + ')"><path d="M-30,0 L-34,-34 L-16,-14 L0,-42 L16,-14 L34,-34 L30,0 Z" fill="#7b3fa0" stroke="#f2c14e" stroke-width="3" stroke-linejoin="round"/>' +
    '<rect x="-30" y="-2" width="60" height="9" rx="2" fill="#f2c14e" stroke="#7a5412" stroke-width="3"/><circle cx="0" cy="-26" r="4" fill="#f2c14e"/><circle cx="-20" cy="-16" r="3" fill="#f2c14e"/><circle cx="20" cy="-16" r="3" fill="#f2c14e"/></g>';
}

export function drawHall(bannerColor = "#6b2d8c") {
  let pillars = "";
  for (const x of [60, 260, 740, 940]) {
    pillars += '<rect x="' + (x - 26) + '" y="110" width="52" height="400" fill="url(#pillar)"/><rect x="' + (x - 34) + '" y="100" width="68" height="18" rx="4" fill="#3a3548"/><rect x="' + (x - 34) + '" y="500" width="68" height="16" rx="4" fill="#3a3548"/>';
  }
  let banners = "";
  for (const [x, color] of [[160, bannerColor], [840, bannerColor]]) {
    banners += '<path d="M' + (x - 22) + ",120 H" + (x + 22) + " V230 L" + x + " 214 L" + (x - 22) + ' 230Z" fill="' + color + '" stroke="#f2c14e" stroke-width="3"/>' +
      '<path d="M' + x + ',146 l-8,14 l8,-5 l8,5Z" fill="#f2c14e"/>';
  }
  const windows = [[350, 160], [650, 160]].map(function (spot) {
    return '<path d="M' + (spot[0] - 34) + "," + (spot[1] + 130) + " V" + (spot[1] + 40) + " Q" + spot[0] + "," + (spot[1] - 20) + " " + (spot[0] + 34) + "," + (spot[1] + 40) + " V" + (spot[1] + 130) + 'Z" fill="url(#windowGlow)" stroke="#3a3548" stroke-width="6"/>';
  }).join("");
  return '<rect width="1000" height="760" fill="url(#wall)"/>' + windows + pillars + banners;
}

function floorLines() {
  // Stone slabs in perspective: lines fan out from a vanishing point behind the throne, rows get further apart toward us.
  let out = '<g stroke="#3d3350" stroke-width="2" opacity="0.6">';
  for (const x of [-600, -380, -200, -60, 100, 250, 400, 600, 750, 900, 1060, 1200, 1380, 1600]) {
    out += '<path d="M' + (500 + (x - 500) * 0.12) + ",516 L" + x + ',760"/>';
  }
  for (const y of [532, 552, 578, 612, 656, 712]) {
    out += '<path d="M0,' + y + " H1000" + '"/>';
  }
  return out + "</g>";
}

export function drawDais() {
  // The carpet runs from the foot of the poster up the steps to the throne.
  return '<path d="M0,760 L1000,760 L1000,640 L0,640Z" fill="#17131f"/>' +
    '<path d="M-20,516 H1020 V760 H-20Z" fill="url(#floor)"/>' +
    '<path d="M300,516 H700 V540 H300Z" fill="#5a4a6e"/><path d="M330,498 H670 V516 H330Z" fill="#6a5a80"/><path d="M360,480 H640 V498 H360Z" fill="#7b6b92"/>' +
    floorLines() +
    '<path d="M450,480 H550 L650,760 H350Z" fill="url(#carpet)"/>' +
    '<path d="M450,480 H550 L650,760 H350Z" fill="none" stroke="#f2c14e" stroke-width="3" opacity="0.7"/>';
}

export function drawThrone(mvp, mvpTeam, showCrown = true) {
  let parts = '<ellipse cx="500" cy="478" rx="150" ry="14" fill="#000" opacity="0.35"/>';
  // The high back: a pointed arch in dark wood with gold edges.
  parts += '<path d="M410,470 V190 Q410,120 500,70 Q590,120 590,190 V470Z" fill="url(#throneBack)" stroke="#f2c14e" stroke-width="5" stroke-linejoin="round"/>' +
    '<path d="M430,455 V196 Q430,140 500,100 Q570,140 570,196 V455Z" fill="none" stroke="#d99a1f" stroke-width="3" opacity="0.7"/>' +
    '<circle cx="500" cy="150" r="14" fill="#6b2d8c" stroke="#f2c14e" stroke-width="4"/>';
  // Seat and arms: the seat top is at the hips, its lower edge is the line the feet stand on; the hands rest on the arms.
  parts += '<rect x="406" y="412" width="188" height="74" rx="10" fill="#5a3480" stroke="#f2c14e" stroke-width="4"/>' +
    '<rect x="408" y="388" width="36" height="98" rx="10" fill="#33204a" stroke="#f2c14e" stroke-width="4"/><rect x="556" y="388" width="36" height="98" rx="10" fill="#33204a" stroke="#f2c14e" stroke-width="4"/>';
  if (mvp !== null) {
    const kit = getKits(mvpTeam).home;
    const svg = createAvatarSvg(getLook(mvp), { expression: "smug", seated: true, age: mvp.age, kit: kit, items: mvp.holds.filter(function (item) { return item === "cup"; }), pose: "rest" });
    // Legs: the lower half of a standing avatar, hanging in front of the seat, shoes on its lower edge.
    const legs = createAvatarSvg(getLook(mvp), { expression: "neutral", pose: "crossed", age: mvp.age, kit: kit });
    parts += '<g clip-path="url(#legsClip)">' + place(legs, FULL_BOX, 420, 226, 160) + "</g>" +
      place(svg, SEATED_BOX, 420, 226, 160);
  } else {
    parts += showCrown ? drawCrown(500, 399, 1.5) : "";
  }
  return parts;
}

function drawStars(save, field, sitting) {
  // One row of eight, four on each side of the carpet, every other one a step further back so nobody covers a name or a neighbor.
  const xs = [60, 170, 280, 390, 610, 720, 830, 940];
  const width = 100;
  let out = "";
  // The reigning MVP is on the throne, so his team has no one standing.
  field.filter(function (team) { return sitting === null || team.id !== sitting.teamId; }).slice(0, 8).forEach(function (team, index) {
    const star = getRosterPlayers(save.playerDatabase, team.id)[0];
    if (star === undefined) {
      return;
    }
    const y = index % 2 === 0 ? 500 : 462;
    const height = width * FULL_BOX[3] / FULL_BOX[2];
    const svg = createAvatarSvg(getLook(star), { expression: "neutral", pose: "stand", back: true, age: star.age, kit: getKits(team).home, items: [] });
    out += place(svg, FULL_BOX, xs[index] - width / 2, y, width) +
      '<text x="' + xs[index] + '" y="' + (y + height + 16) + '" text-anchor="middle" font-family="Nunito, sans-serif" font-size="13" fill="#f3efe6" stroke="#000" stroke-width="3" paint-order="stroke">' + esc(getShortName(star)) + "</text>" +
      '<text x="' + xs[index] + '" y="' + (y + height + 31) + '" text-anchor="middle" font-family="Nunito, sans-serif" font-size="11" fill="#f2c14e" stroke="#000" stroke-width="3" paint-order="stroke">' + esc(team.nickname) + "</text>";
  });
  return out;
}

export function hallDefs() {
  return (
    '<clipPath id="legsClip"><rect x="455" y="416" width="90" height="76"/></clipPath>' +
    '<linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d0a16"/><stop offset="1" stop-color="#241a35"/></linearGradient>' +
    '<linearGradient id="pillar" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2b2638"/><stop offset="0.5" stop-color="#4a4360"/><stop offset="1" stop-color="#2b2638"/></linearGradient>' +
    '<linearGradient id="windowGlow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2d3f7a"/><stop offset="1" stop-color="#6d82c8"/></linearGradient>' +
    '<linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2238"/><stop offset="1" stop-color="#15101f"/></linearGradient>' +
    '<linearGradient id="carpet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9c1f3a"/><stop offset="1" stop-color="#5c0f24"/></linearGradient>' +
    '<linearGradient id="throneBack" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a2f7e"/><stop offset="1" stop-color="#2c1840"/></linearGradient>' +
  "");
}

export function drawCupPoster(save) {
  const step = SEASON_STEPS.find(function (entry) { return entry.id === "cup"; });
  const field = getCupField(save);
  const mvp = getReigningMvp(save);
  const mvpTeam = mvp === null ? null : save.teams.find(function (team) { return team.id === mvp.teamId; });
  // He sits only on the team he won the crown with, and only if that team is in this year's field.
  const award = mvp === null ? null : (save.awards || []).filter(function (entry) { return entry.id === "cup" && entry.playerId === mvp.id; }).sort(function (a, b) { return b.year - a.year; })[0];
  const sameTeam = award === undefined || award === null || award.teamId === mvp.teamId;
  const mvpIn = mvp !== null && sameTeam && field.some(function (team) { return team.id === mvp.teamId; });
  const sitting = mvpIn ? mvp : null;
  const plaque = mvp === null ? "The chair is empty. No one holds the crown yet." : mvpIn ? "Reigning Cup MVP: " + getShortName(mvp) + ", " + mvpTeam.nickname : "The chair is empty. " + getShortName(mvp) + " holds the crown" + (sameTeam ? ", but " + mvpTeam.nickname + " did not make it." : ", but he has left the team he won it with.");
  return '<svg class="poster" viewBox="0 0 1000 760" role="img" aria-label="The Coronation poster">' +
    "<defs>" +
    hallDefs() +
    "</defs>" +
    drawHall() + drawDais() +
    drawThrone(sitting, mvpTeam) +
    drawStars(save, field, sitting) +
    '<rect x="200" y="716" width="600" height="30" rx="8" fill="#1c1428" stroke="#f2c14e" stroke-width="3"/>' +
    '<text x="500" y="737" text-anchor="middle" font-family="Georgia, serif" font-size="15" fill="#f3efe6">' + esc(plaque) + "</text>" +
    banner(step) + "</svg>";
}
