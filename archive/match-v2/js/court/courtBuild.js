import { createTimeline, addScene } from "./courtTimeline.js";

// Turns a game's events into the court timeline (the same steps the old screen took, worked out in one go): a picture for each event that ends a run of events sharing a frame, the
// stoppages (timeouts, substitutions) on the picture before them, and the jump ball. context: { sideOf, rosters, coaches, referees, kits, ids: { home, away } (the lineups at the start,
// for a jump ball) }. Used live too: addEvents(tl, events, from, to, context) adds the scenes of the events from..to (a possession at a time as the game is played).
export function addEvents(tl, events, from, to, context) {
  for (let index = from; index < to; index++) {
    const event = events[index];
    if (event.type === "tip") {
      addScene(tl, { kind: "tip", index, context, tip: { winnerId: event.playerId, loserId: event.loserId, ids: context.idsAt === undefined ? context.ids : context.idsAt(index), event } });
    } else if (event.frame !== undefined) {
      if (index + 1 < events.length && events[index + 1].frame === event.frame) {
        continue;
      }
      const group = [];
      let first = index;
      while (first > 0 && events[first - 1].frame === event.frame) {
        first--;
      }
      for (let other = first; other <= index; other++) {
        group.push(events[other]);
      }
      addScene(tl, { kind: "picture", index, firstIndex: first, events: group, frame: event.frame, nextEvent: events[index + 1], context });
    } else if (event.type === "timeout" || event.type === "substitution") {
      addScene(tl, { kind: event.type, index, context, stoppage: { type: event.type, team: event.team, outId: event.outId, inId: event.inId, key: index } });
    }
  }
}

export function buildTimeline(events, context) {
  const tl = createTimeline();
  addEvents(tl, events, 0, events.length, context);
  return tl;
}
