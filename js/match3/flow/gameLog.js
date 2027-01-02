import { createEventLog, pushEvent, setPossession } from "../events/eventWriter.js";

// The one log of a game (GAME-13, docs/planned/event-schema.md): the possessions' logs are put one after the other, the event ids and the frame ids are renumbered into one
// list, and every event carries the running score. The game's own events (period start and end) are written through the same writer.

export function createGameLog(clock) {
  const log = createEventLog(clock);
  log.score = { home: 0, away: 0 };
  return log;
}

// A game-level event (periodStart, periodEnd), at the game's second, with the score now.
export function pushGameEvent(log, type, team, fields) {
  setPossession(log, log.possession, team, log.attackDir);
  const event = pushEvent(log, type, null, fields);
  event.score = { ...log.score };
  return event;
}

// Adds one possession's events and frames. The score moves on a made shot. Returns nothing.
export function appendPossession(log, possessionLog) {
  const frameOffset = log.frames.length;
  const eventOffset = log.events.length;
  for (const frame of possessionLog.frames) {
    log.frames.push({ ...frame, id: frame.id + frameOffset });
  }
  for (const event of possessionLog.events) {
    const copy = { ...event, id: log.events.length };
    if (event.frameId !== undefined && event.frameId !== null) {
      copy.frameId = event.frameId + frameOffset;
    }
    if (event.fromFrameId !== undefined && event.fromFrameId !== null) {
      copy.fromFrameId = event.fromFrameId + frameOffset;
    }
    if (event.setPlayFrameId !== undefined) {
      copy.setPlayFrameId = event.setPlayFrameId + frameOffset;
    }
    if (event.foulId !== undefined && event.foulId !== null) {
      copy.foulId = event.foulId + eventOffset;
    }
    if (event.type === "shot" && event.made) {
      log.score[event.team] += event.points;
    }
    if (event.type === "freeThrows") {
      log.score[event.team] += event.made;
    }
    copy.score = { ...log.score };
    log.events.push(copy);
  }
  log.possession = possessionLog.possession;
  log.team = possessionLog.team;
  log.attackDir = possessionLog.attackDir;
}

// A copy of the game log with a possession's log (the one a prompt stopped, possibly none) added after it, for the page to show what has been played up to a prompt. The game log is not changed.
export function copyLogWith(log, possessionLog) {
  const copy = { ...log, score: { ...log.score }, events: log.events.slice(), frames: log.frames.slice() };
  if (possessionLog !== undefined && possessionLog !== null) {
    appendPossession(copy, possessionLog);
  }
  return copy;
}

// The length and head of the game log now, and the way back to it (the human-answer interface's undo, flow/humanGame.js): the lists are cut to their length and the head put back.
export function markLog(log) {
  return { events: log.events.length, frames: log.frames.length, score: { ...log.score }, possession: log.possession, team: log.team, attackDir: log.attackDir };
}

export function cutLog(log, mark) {
  log.events.length = mark.events;
  log.frames.length = mark.frames;
  Object.assign(log, { score: { ...mark.score }, possession: mark.possession, team: mark.team, attackDir: mark.attackDir });
}
