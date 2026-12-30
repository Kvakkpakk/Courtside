import { UNITS_PER_MINUTE } from "../../../data/match3/readersConfig.js";

// The season layer's reader of a match3 result's box (layer 5): the per-player lines in the shape the season totals add up (STAT_FIELDS in season.js) with minutes
// derived from the units he was on the floor. The engine's box is { players, teams }; this reads it and adds nothing to the engine.
const FIELDS = ["points", "fgm", "fga", "tpm", "tpa", "ftm", "fta", "assists", "oreb", "dreb", "steals", "blocks", "turnovers", "fouls", "plusMinus"];

export function getMinutes(line) {
  return line.units / UNITS_PER_MINUTE;
}

// { home: { id: line }, away: { id: line } } for the men who played (units above 0); each line has every STAT_FIELDS field, `minutes` and `units`. `sides` is the result's roster lists.
export function getPlayerLines(result, sides) {
  const lines = { home: {}, away: {} };
  for (const side of ["home", "away"]) {
    for (const id of sides[side]) {
      const box = result.box.players[id];
      if (box === undefined || box.units === 0) {
        continue;
      }
      const line = { units: box.units, minutes: getMinutes(box) };
      for (const field of FIELDS) {
        line[field] = box[field] === undefined ? 0 : box[field];
      }
      lines[side][id] = line;
    }
  }
  return lines;
}
