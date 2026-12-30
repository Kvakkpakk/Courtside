import { createAvatarSvg, AVATAR_BOX_FULL, AVATAR_BOX_SEATED } from "../shared/avatar.js";
import { getLook } from "../generation/look.js";
import { getKits } from "../generation/kit.js";
import { getShortName } from "../shared/names.js";
import { getPlayerValue } from "../league/value.js";
import { getRosterPlayers } from "../league/rosters.js";
import { createCoachSvg } from "../shared/coachAvatar.js";
import { getCoachLook } from "../generation/look.js";

// What the tournament posters share (docs/planned/cutscenes.md): the avatar boxes, a figure placed in the scene with its name, the banner and the plaque.

export const FULL_BOX = AVATAR_BOX_FULL;
export const SEATED_BOX = AVATAR_BOX_SEATED;

export function esc(text) {
  return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;");
}

// An avatar svg with its own position and width inside the poster (the outer svg tag is rewritten).
export function place(svg, box, x, y, width) {
  const height = (width * box[3]) / box[2];
  return svg.replace(/<svg class="avatar" viewBox="[^"]*"/, '<svg class="avatar" x="' + x + '" y="' + y + '" width="' + width + '" height="' + height + '" viewBox="' + box.join(" ") + '"');
}

export function getTeam(save, teamId) {
  return save.teams.find(function (team) { return team.id === teamId; });
}

// The best player of a team by value.
export function getBestPlayer(save, teamId) {
  const roster = getRosterPlayers(save.playerDatabase, teamId).slice();
  roster.sort(function (a, b) { return getPlayerValue(b) - getPlayerValue(a); });
  return roster[0];
}

// A player in the scene. x is the center, footY the line his shoes stand on. Options: width, expression, pose, back, heat, prop, items, label (true: name and team under him), labelSize.
// Returns the markup and the top and bottom of the figure.
export function figure(player, team, x, footY, options = {}) {
  const width = options.width === undefined ? 90 : options.width;
  const height = (width * FULL_BOX[3]) / FULL_BOX[2];
  const kit = getKits(team).home;
  const svg = createAvatarSvg(getLook(player), {
    expression: options.expression === undefined ? "neutral" : options.expression,
    pose: options.pose === undefined ? "stand" : options.pose,
    back: options.back === true,
    heat: options.heat,
    prop: options.prop,
    age: player.age,
    kit: kit,
    items: options.items === undefined ? [] : options.items,
  });
  let out = "";
  if (options.shadow !== false) {
    out += '<ellipse cx="' + x + '" cy="' + (footY - height * 0.04) + '" rx="' + width * 0.36 + '" ry="' + Math.max(3, width * 0.06) + '" fill="#000" opacity="' + (options.shadowOpacity === undefined ? 0.4 : options.shadowOpacity) + '"/>';
  }
  out += place(svg, FULL_BOX, x - width / 2, footY - height, width);
  if (options.label === true) {
    const size = options.labelSize === undefined ? 13 : options.labelSize;
    out += label(x, footY + size + 3, getShortName(player), team.nickname, size);
  }
  return { markup: out, top: footY - height, bottom: footY };
}

export function label(x, y, name, team, size = 13) {
  return '<text x="' + x + '" y="' + y + '" text-anchor="middle" font-family="Nunito, sans-serif" font-size="' + size + '" fill="#f3efe6" stroke="#000" stroke-width="3" paint-order="stroke">' + esc(name) + "</text>" +
    (team === undefined ? "" : '<text x="' + x + '" y="' + (y + size) + '" text-anchor="middle" font-family="Nunito, sans-serif" font-size="' + (size - 2) + '" fill="#f2c14e" stroke="#000" stroke-width="3" paint-order="stroke">' + esc(team) + "</text>");
}

// Lines with a small diamond on each side of the slogan.
function sloganOrnament(text, color) {
  const half = text.length * 7.2 + 26;
  let out = "";
  for (const side of [-1, 1]) {
    out += '<path d="M' + (500 + side * half) + ",75 h" + side * 70 + '" stroke="' + color + '" stroke-width="2"/>';
  }
  return out;
}

export function banner(step, slogan, titleColor = "#f2c14e", sloganColor = "#f3efe6", outline = "#f2c14e", ornament = false) {
  return '<path d="M120,18 H880 L900,56 L880,94 H120 L100,56Z" fill="#1c1428" stroke="' + outline + '" stroke-width="4"/>' +
    '<text x="500" y="56" text-anchor="middle" font-family="Georgia, \'Times New Roman\', serif" font-size="40" font-weight="700" letter-spacing="6" fill="' + titleColor + '">' + esc(step.name.replace(/^The /, "THE ").toUpperCase()) + "</text>" +
    '<text x="500" y="82" text-anchor="middle" font-family="Georgia, serif" font-size="19" letter-spacing="5" fill="' + sloganColor + '">' + esc((slogan === undefined ? step.slogan : slogan).toUpperCase()) + "</text>" +
    (ornament ? sloganOrnament((slogan === undefined ? step.slogan : slogan), sloganColor) : "");
}

export function plaque(text, outline = "#f2c14e") {
  return '<rect x="200" y="716" width="600" height="30" rx="8" fill="#1c1428" stroke="' + outline + '" stroke-width="3"/>' +
    '<text x="500" y="737" text-anchor="middle" font-family="Georgia, serif" font-size="15" fill="#f3efe6">' + esc(text) + "</text>";
}

// A small deterministic random for scenery (snow, flowers): the same poster every time.
export function sceneryRandom(seed) {
  let state = seed >>> 0 || 1;
  return function () {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

// A coach or an owner in the scene (the suit, the tie in the team color).
export function personFigure(person, team, x, footY, width = 90, expression = "neutral") {
  const height = (width * FULL_BOX[3]) / FULL_BOX[2];
  const svg = createCoachSvg(getCoachLook(person), { expression: expression, age: person.age, tieColor: getKits(team).home.jersey, clipboard: false });
  return '<ellipse cx="' + x + '" cy="' + (footY - height * 0.04) + '" rx="' + width * 0.36 + '" ry="' + Math.max(3, width * 0.06) + '" fill="#000" opacity="0.4"/>' + place(svg, FULL_BOX, x - width / 2, footY - height, width);
}
