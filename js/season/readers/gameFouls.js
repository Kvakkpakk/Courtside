// The season layer's reader of the fouls of a match3 result (layer 5): one record per foul called, plus the contact the referees missed. The foul boards
// (js/season/foulBoards.js) and the referee ratings (js/league/referees.js) file these.
// A record: { foulerId, victimId, flopped, level (as called), trueLevel, offensive }. A flop has no fouler charged (the referee was fooled).
export function readFoulRecords(result) {
  const records = [];
  let missed = [];
  for (const event of result.log.events) {
    if (event.type === "foul") {
      records.push({ foulerId: event.flopped ? null : event.actor, victimId: event.victimId, flopped: event.flopped === true, level: event.level, trueLevel: event.trueLevel === undefined ? event.level : event.trueLevel, offensive: event.offensive === true, actor: event.actor });
    } else if (event.type === "missedFoul") {
      missed.push({ foulerId: event.actor, victimId: event.victimId });
    }
  }
  return { records, missed };
}

// What a game says about its referees: calls that stood, mistakes (contact missed, a foul called lighter than it was, a flop that fooled him).
export function getResultCalls(result) {
  const read = readFoulRecords(result);
  let calls = 0;
  let shaved = 0;
  let fooled = 0;
  for (const record of read.records) {
    if (record.flopped) {
      fooled++;
    } else {
      calls++;
      if (record.level < record.trueLevel) {
        shaved++;
      }
    }
  }
  return { calls: calls + fooled + read.missed.length, missed: read.missed.length, shaved, fooled };
}
