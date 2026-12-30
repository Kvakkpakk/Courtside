// Rules (rule-inventory): GAME-24.
// A copy of the game machine (flow/runGame.js) at the start of a possession, and the way back to it. The human-answer interface (flow/humanGame.js) replays a possession from its
// checkpoint each time a prompt is answered, so no replay of the whole game is needed. The route cache is left out of the copy (it only holds routes, the same whoever asks); the
// log's lists are cut back to their length at the checkpoint, everything else of the machine is copied in one piece so shared parts (the clock) stay shared.

function headOf(log) {
  const head = {};
  for (const key of Object.keys(log)) {
    if (key !== "events" && key !== "frames") {
      head[key] = log[key];
    }
  }
  return head;
}

export function checkpointGame(m) {
  const { routeCache, ...state } = m.state;
  const copy = structuredClone({ state, clock: m.clock, current: m.current, last: m.last, periods: m.periods, logHead: headOf(m.log) });
  return { copy, events: m.log.events.length, frames: m.log.frames.length, done: m.done };
}

export function restoreGame(m, checkpoint) {
  const copy = structuredClone(checkpoint.copy);
  m.state = { ...copy.state, routeCache: m.state.routeCache };
  m.clock = copy.clock;
  m.current = copy.current;
  m.last = copy.last;
  m.periods = copy.periods;
  Object.assign(m.log, copy.logHead);
  m.log.events.length = checkpoint.events;
  m.log.frames.length = checkpoint.frames;
  m.done = checkpoint.done;
}
