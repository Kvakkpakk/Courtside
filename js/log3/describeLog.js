import { getShortName } from "../shared/names.js";
import { LINE_TABLE } from "./lineTable.js";
import { getLateLines } from "./lateLine.js";

// All lines of a match3 game: [{ index (of the event in result.log.events), period, text, score, team }]. `sides` is { home: { name, players }, away: { name, players } } (the
// players of both rosters, benches included, so a substitute has a name); options.showQuality adds "Wide open, 41%." to the shots.
// A type with no row in LINE_TABLE is an error for the table check (tools/logTableCheck.mjs), and here it is left out.
export function describeLog(result, sides, options) {
  const names = {};
  for (const key of ["home", "away"]) {
    for (const player of sides[key].players) {
      names[player.id] = getShortName(player);
    }
  }
  const text = {
    name: function (id) {
      return names[id] === undefined ? "Someone" : names[id];
    },
    teamName: function (side) {
      return sides[side].name;
    },
    showQuality: options !== undefined && options.showQuality === true,
  };
  const lines = [];
  const late = new Map(getLateLines(result.log, text).map(function (line) { return [line.index, line.text]; }));
  result.log.events.forEach(function (event, index) {
    const write = LINE_TABLE[event.type];
    const line = typeof write === "function" ? write(event, text) : null;
    if (line !== null) {
      lines.push({ index, period: event.period, text: line, score: event.score, team: event.team });
    }
    if (late.has(index)) {
      lines.push({ index, period: event.period, text: late.get(index), score: event.score, team: event.team });
    }
  });
  return lines;
}
