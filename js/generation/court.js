import { COURT_FLOOR_TONES, COURT_PLANK_WIDTHS, COURT_KEY_WEIGHTS, COURT_DARK_KEY, COURT_STAIN_SHARE, COURT_OUTSIDE_WEIGHTS, COURT_DARK_OUTSIDE, COURT_LINE_COLORS, COURT_FREE_THROW_FILL_CHANCE } from "../../data/match/courtStyleConfig.js";
import { getKits } from "./kit.js";
import { hashText, createSeededRandom } from "../shared/seeded.js";

// The court of a team: floor, boards, paint and lines. Made from the team's identity (not Math.random), so a team always has the same court and old
// saves get one too. A team can later carry its own court in team.court.

function pick(random, list) {
  return list[Math.floor(random() * list.length)];
}

// A key of a weighted list ({ name: weight } or [[value, weight]]).
function pickWeighted(random, weights) {
  const entries = Array.isArray(weights) ? weights : Object.entries(weights);
  const total = entries.reduce((sum, entry) => sum + entry[1], 0);
  let roll = random() * total;
  for (const [value, weight] of entries) {
    roll -= weight;
    if (roll < 0) {
      return value;
    }
  }
  return entries[0][0];
}

function darken(hex, share) {
  return "#" + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * share).toString(16).padStart(2, "0")).join("");
}

export function createCourt(team) {
  const random = createSeededRandom(hashText("court|" + team.id + "|" + team.name));
  const kit = getKits(team).home;
  const tone = pick(random, COURT_FLOOR_TONES);
  const keyMode = pickWeighted(random, COURT_KEY_WEIGHTS);
  const outsideMode = pickWeighted(random, COURT_OUTSIDE_WEIGHTS);
  const keys = { team: kit.jersey, trim: kit.trim, dark: COURT_DARK_KEY, stain: darken(tone.floor, COURT_STAIN_SHARE) };
  const outsides = { dark: COURT_DARK_OUTSIDE, team: darken(kit.jersey, 0.8), trim: darken(kit.trim, 0.8) };
  return {
    floor: tone.floor,
    plank: tone.plank,
    plankFeet: pick(random, COURT_PLANK_WIDTHS),
    key: keys[keyMode],
    outside: outsides[outsideMode],
    lines: pickWeighted(random, COURT_LINE_COLORS),
    freeThrowFill: random() < COURT_FREE_THROW_FILL_CHANCE,
  };
}

export function getCourt(team) {
  return team === undefined || team.court === undefined ? (team === undefined ? undefined : createCourt(team)) : team.court;
}
