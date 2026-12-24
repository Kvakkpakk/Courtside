import { SEASON_STEPS } from "../../data/league/seasonConfig.js";
import { getReign, getStepSlogan } from "../season/seasonNames.js";
import { getRosterPlayers } from "../league/rosters.js";
import { getShortName } from "../shared/names.js";
import { drawHall, drawDais, drawThrone, hallDefs, getReigningMvp } from "./cupPoster.js";
import { figure, personFigure, getTeam, banner, plaque, label, esc, sceneryRandom } from "./posterKit.js";
import { POSTER } from "../../data/league/posterConfig.js";

// The poster of The Evergreen, tournament 1 (Ola, 24 Dec; docs/planned/cutscenes.md): the journey begins at the throne. The reigning champion stands around it, the roster with the staff and the owner,
// the trophy held by one of them (after several in a row, earlier years' trophies are held by others), the crown on the player who won the Cup MVP. The other teams leave the castle.
// Returns an svg string drawn from the real save.

function drawIvy() {
  const random = sceneryRandom(7);
  let out = "";
  for (const x of [60, 260, 740, 940]) {
    for (let y = 130; y < 500; y += 16) {
      const side = random() < 0.5 ? -1 : 1;
      const swing = Math.sin(y / 38 + x) * 12;
      const green = ["#2f7a3a", "#3f8f3a", "#5aa845", "#276b30"][Math.floor(random() * 4)];
      out += '<path d="M0,0 q7,-12 16,0 q-7,12 -16,0z" transform="translate(' + (x + swing + side * 18) + "," + y + ") rotate(" + (side * 30 + random() * 40 - 20) + ')" fill="' + green + '" stroke="#12301a" stroke-width="1.5"/>';
    }
  }
  return out;
}

export function drawEvergreenPoster(save) {
  const step = SEASON_STEPS.find(function (entry) { return entry.id === "tournament1"; });
  const reign = getReign(save);
  const team = reign.teamId === null ? undefined : getTeam(save, reign.teamId);
  const crowned = getReigningMvp(save);
  const sitting = team !== undefined && crowned !== null && crowned.teamId === team.id ? crowned : null;
  let row = "";
  let text = "The throne is open. No team has been crowned yet.";
  if (team !== undefined) {
    const roster = getRosterPlayers(save.playerDatabase, team.id).filter(function (player) { return sitting === null || player.id !== sitting.id; }).slice(0, POSTER.reignPlayers);
    const coach = save.coaches.find(function (entry) { return entry.teamId === team.id; });
    const owner = (save.staff || []).find(function (entry) { return entry.role === "owner" && entry.teamId === team.id; });
    const trophies = Math.min(reign.count, POSTER.maxTrophies);
    // The captain holds this year's trophy; for a streak, the next players hold the earlier ones.
    const people = [];
    if (coach !== undefined) {
      people.push({ kind: "coach", entity: coach });
    }
    roster.forEach(function (player, index) {
      people.push({ kind: "player", entity: player, trophy: index < trophies });
    });
    if (owner !== undefined) {
      people.push({ kind: "owner", entity: owner });
    }
    const spacing = 1000 / people.length;
    people.forEach(function (person, index) {
      const x = spacing * (index + 0.5);
      const width = Math.min(92, spacing - 6);
      if (person.kind === "player") {
        const made = figure(person.entity, team, x, 690, { width: width, expression: "celebrating", pose: person.trophy ? "hold" : "stand", prop: person.trophy ? "trophy" : undefined });
        row += made.markup + label(x, 706, getShortName(person.entity), undefined, 12);
      } else {
        row += personFigure(person.entity, team, x, 690, width, person.kind === "owner" ? "smug" : "neutral") + label(x, 706, getShortName(person.entity), person.kind === "owner" ? "Owner" : "Coach", 12);
      }
    });
    text = "Reigning champions: " + team.name + (reign.count > 1 ? ", " + reign.count + " in a row" : "") + (sitting === null && crowned !== null ? ". The crown is on an empty chair: " + getShortName(crowned) + " has left." : "");
  }
  return '<svg class="poster" viewBox="0 0 1000 760" role="img" aria-label="The Evergreen poster">' +
    "<defs>" + hallDefs() + "</defs>" +
    drawHall("#2f7a3a") + drawIvy() + drawDais() +
    drawThrone(sitting, sitting === null ? undefined : team, crowned !== null) +
    row +
    plaque(text, "#f3efe6").replace('y="716"', 'y="722"').replace('y="737"', 'y="743"') +
    banner(step, getStepSlogan(save, step), "#6fd27a", "#f3efe6", "#6fd27a", true) + "</svg>";
}
