// The foul boards (Ola, 24 Dec): from the events of every game of the season, per player. Read by boards.html; they live in a folder system (Defensive > foul boards).
// season.foulStats[playerId] = { committed, ordinary, hard, flagrant, ejected, drawn, flops, gotAway, shaved }
//   committed: fouls called on him; ordinary/hard/flagrant/ejected: by the level he really committed (the referee may call it lighter); drawn: fouls he drew;
//   flops: fouls he drew that were not fouls (a fooled referee); gotAway: contact the referee missed; shaved: fouls the referee called one level lighter than they were.
import { getPlayerValue } from "../league/value.js";

export const HEAVY_WEIGHTS = [0, 1, 3, 6];

function entryOf(season, id) {
  if (season.foulStats === undefined) {
    season.foulStats = {};
  }
  if (season.foulStats[id] === undefined) {
    season.foulStats[id] = { committed: 0, ordinary: 0, hard: 0, flagrant: 0, ejected: 0, drawn: 0, flops: 0, gotAway: 0, shaved: 0 };
  }
  return season.foulStats[id];
}

function levelCounts(entry, level) {
  entry[["ordinary", "hard", "flagrant", "ejected"][level]]++;
}

// Files the fouls of a finished game: `read` is { records, missed } (js/season/readers/gameFouls.js for a match3 result; addFoulStats below makes it from the old events).
export function addFoulRecords(season, read) {
  for (const record of read.records) {
    if (record.foulerId !== null) {
      const fouler = entryOf(season, record.foulerId);
      fouler.committed++;
      levelCounts(fouler, record.trueLevel);
      if (record.level < record.trueLevel) {
        fouler.shaved++;
      }
    }
    if (record.flopped) {
      entryOf(season, record.victimId).flops++;
    }
    if (!record.offensive) {
      entryOf(season, record.victimId).drawn++;
    }
  }
  for (const miss of read.missed) {
    entryOf(season, miss.foulerId).gotAway++;
  }
}

export function addFoulStats(season, game) {
  const records = [];
  const missed = [];
  for (const event of game.events) {
    if (event.type === "shot" && event.fouled) {
      const level = event.trueLevel === undefined ? 0 : event.trueLevel;
      records.push({ foulerId: event.flopped ? null : event.defenderId, victimId: event.playerId, flopped: event.flopped === true, level: event.foulLevel, trueLevel: level, offensive: false });
    } else if (event.type === "foul") {
      records.push({ foulerId: event.foulerId, victimId: event.playerId, flopped: false, level: event.level, trueLevel: event.trueLevel === undefined ? 0 : event.trueLevel, offensive: event.offensive === true });
    } else if (event.type === "missedFoul") {
      missed.push({ foulerId: event.foulerId });
    }
  }
  addFoulRecords(season, { records, missed });
}

// The boards: id, label, what it measures, and the score of an entry (null leaves him out).
export const BOARDS = [
  { favorite: (p) => p.foulDrawing === undefined ? 50 : p.foulDrawing, id: "merchant", label: "Foul merchants", text: "Fouls drawn, and how many of them were flops.", score: (e) => e.drawn, show: (e) => e.drawn + " drawn, " + e.flops + " flops" },
  { favorite: (p) => p.flopping === undefined ? 40 : p.flopping, id: "flopper", label: "Flop kings", text: "Fouls drawn that were not fouls.", score: (e) => e.flops, show: (e) => e.flops + " flops of " + e.drawn },
  { favorite: (p) => (p.roughness === undefined ? 50 : p.roughness) * (p.foulProneness === undefined ? 50 : p.foulProneness) / 50, id: "heavy", label: "Heavy hitters", text: "Hard fouls, harder ones count for more (hard 1, flagrant 3, ejection 6).", score: (e) => e.hard * HEAVY_WEIGHTS[1] + e.flagrant * HEAVY_WEIGHTS[2] + e.ejected * HEAVY_WEIGHTS[3], show: (e) => e.hard + " hard, " + e.flagrant + " flagrant, " + e.ejected + " ejected" },
  { favorite: (p) => (p.foulProneness === undefined ? 50 : p.foulProneness) * (100 - (p.roughness === undefined ? 50 : p.roughness)) / 50, id: "horsefly", label: "The Horseflies", text: "Many fouls, none of them hard: a horsefly keeps biting and never does real damage (the word is a literal 'klegg').", score: (e) => (e.committed >= 8 && e.hard + e.flagrant + e.ejected <= Math.max(1, e.committed * 0.05) ? e.committed : null), show: (e) => e.committed + " fouls, " + (e.hard + e.flagrant + e.ejected) + " hard" },
  { favorite: (p) => Math.pow((p.roughness === undefined ? 50 : p.roughness) * (p.foulProneness === undefined ? 50 : p.foulProneness) / 50, 1.5), id: "ejection", label: "The ejection board", text: "Ejections.", score: (e) => (e.ejected > 0 ? e.ejected : null), show: (e) => e.ejected + " ejections" },
  { favorite: (p) => p.foulProneness === undefined ? 50 : p.foulProneness, id: "whome", label: "Who, me?", text: "Contact the referee missed, and fouls called lighter than they were.", score: (e) => e.gotAway + e.shaved, show: (e) => e.gotAway + " missed, " + e.shaved + " called lighter" },
];

export function getBoard(season, board, limit) {
  const rows = [];
  for (const [id, entry] of Object.entries(season.foulStats || {})) {
    const score = board.score(entry);
    if (score !== null && score > 0) {
      rows.push({ id: Number(id), score, text: board.show(entry) });
    }
  }
  return rows.sort(function (a, b) { return b.score - a.score; }).slice(0, limit);
}

// The favorites (Ola, 24 Dec): who is likely to lead a board, from what the players are made of (the stats that drive it) and how much they play (the eight best of a team count in full,
// the rest a quarter). Returns [{ id, score }], the best first.
export function getFavorites(players, board, limit) {
  const byTeam = new Map();
  for (const player of players) {
    if (player.teamId !== null && player.teamId !== undefined) {
      if (!byTeam.has(player.teamId)) {
        byTeam.set(player.teamId, []);
      }
      byTeam.get(player.teamId).push(player);
    }
  }
  const rows = [];
  for (const roster of byTeam.values()) {
    roster.sort(function (a, b) { return getPlayerValue(b) - getPlayerValue(a); });
    roster.forEach(function (player, index) {
      rows.push({ id: player.id, score: board.favorite(player) * (index < 8 ? 1 : 0.25) });
    });
  }
  return rows.sort(function (a, b) { return b.score - a.score || a.id - b.id; }).slice(0, limit);
}
