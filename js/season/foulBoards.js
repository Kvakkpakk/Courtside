// The foul boards (Ola, 24 Dec): from the events of every game of the season, per player. Read by boards.html; they live in a folder system (Defensive > foul boards).
// season.foulStats[playerId] = { committed, ordinary, hard, flagrant, ejected, drawn, flops, gotAway, shaved }
//   committed: fouls called on him; ordinary/hard/flagrant/ejected: by the level he really committed (the referee may call it lighter); drawn: fouls he drew;
//   flops: fouls he drew that were not fouls (a fooled referee); gotAway: contact the referee missed; shaved: fouls the referee called one level lighter than they were.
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

export function addFoulStats(season, game) {
  for (const event of game.events) {
    if (event.type === "shot" && event.fouled) {
      const fouler = entryOf(season, event.defenderId);
      const drawer = entryOf(season, event.playerId);
      drawer.drawn++;
      if (event.flopped) {
        drawer.flops++;
      } else {
        fouler.committed++;
        const level = event.trueLevel === undefined ? 0 : event.trueLevel;
        levelCounts(fouler, level);
        if (event.foulLevel < level) {
          fouler.shaved++;
        }
      }
    } else if (event.type === "foul") {
      const fouler = entryOf(season, event.foulerId);
      fouler.committed++;
      const level = event.trueLevel === undefined ? 0 : event.trueLevel;
      levelCounts(fouler, level);
      if (event.level < level) {
        fouler.shaved++;
      }
      if (!event.offensive) {
        entryOf(season, event.playerId).drawn++;
      }
    } else if (event.type === "missedFoul") {
      entryOf(season, event.foulerId).gotAway++;
    }
  }
}

// The boards: id, label, what it measures, and the score of an entry (null leaves him out).
export const BOARDS = [
  { id: "merchant", label: "Foul merchants", text: "Fouls drawn, and how many of them were flops.", score: (e) => e.drawn, show: (e) => e.drawn + " drawn, " + e.flops + " flops" },
  { id: "flopper", label: "Flop kings", text: "Fouls drawn that were not fouls.", score: (e) => e.flops, show: (e) => e.flops + " flops of " + e.drawn },
  { id: "heavy", label: "Heavy hitters", text: "Hard fouls, harder ones count for more (hard 1, flagrant 3, ejection 6).", score: (e) => e.hard * HEAVY_WEIGHTS[1] + e.flagrant * HEAVY_WEIGHTS[2] + e.ejected * HEAVY_WEIGHTS[3], show: (e) => e.hard + " hard, " + e.flagrant + " flagrant, " + e.ejected + " ejected" },
  { id: "horsefly", label: "The Horseflies", text: "Many fouls, none of them hard: a horsefly keeps biting and never does real damage (the word is a literal 'klegg').", score: (e) => (e.committed >= 8 && e.hard + e.flagrant + e.ejected <= Math.max(1, e.committed * 0.05) ? e.committed : null), show: (e) => e.committed + " fouls, " + (e.hard + e.flagrant + e.ejected) + " hard" },
  { id: "ejection", label: "The ejection board", text: "Ejections.", score: (e) => (e.ejected > 0 ? e.ejected : null), show: (e) => e.ejected + " ejections" },
  { id: "whome", label: "Who, me?", text: "Contact the referee missed, and fouls called lighter than they were.", score: (e) => e.gotAway + e.shaved, show: (e) => e.gotAway + " missed, " + e.shaved + " called lighter" },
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
