import { COURT3_TURN_MS, COURT3_TURN_WITH_POSSESSION } from "../../data/match3/court3ViewConfig.js";

// The clock of the court3 view: plays a game record (js/court3/gameRecord.js) in real time on a court (js/court3/render3.js). Play, pause, jump, speed; no engine logic.
//
//   const clock = createClock3({ court, record, onTime(ms) {}, now, request, cancel });
//   clock.play(); clock.pause(); clock.seek(ms); clock.setSpeed(2); clock.skipTo(ms)   // skipTo plays on to ms and pauses there
// `now`, `request` and `cancel` default to performance.now and requestAnimationFrame / cancelAnimationFrame (a test gives its own).
//
// The turn of the camera (Ola, 25 Dec; questions.md "court3 view", option C): when the ball changes team the court turns 180 degrees, right after the change and before the first pass. The
// attack runs to the right on the screen, so the court is turned while the away team has the ball (home attacks right in the engine). The turn takes COURT3_TURN_MS; the court clock stands
// still for it, except for the dead time the change already has (the time between the end of the possession and the start of the next, like a made basket), which the turn uses first.
// `clock.ms` is the time of this clock (the record's time plus the held turns); getClockMs(recordMs) gives the time of a mark.

// The turns of a record: { start: record ms of the first frame of the new possession, ease: how long it eases before that, hold: how long the record waits, from, to (degrees) }.
export function getTurns(record) {
  const marks = record.getMarks();
  const events = record.getEvents();
  const turns = [];
  if (!COURT3_TURN_WITH_POSSESSION) { return turns; }
  let angle = 0;
  let lastEnd = 0;
  for (const mark of marks) {
    if (mark.type === "possessionEnd") { lastEnd = mark.ms; }
    if (mark.type !== "possessionStart") { continue; }
    const to = events[mark.eventId].team === "away" ? 180 : 0;
    if (to !== angle) {
      const dead = Math.max(0, mark.ms - lastEnd);
      turns.push({ start: mark.ms, ease: Math.min(COURT3_TURN_MS, dead), hold: COURT3_TURN_MS - Math.min(COURT3_TURN_MS, dead), from: angle, to });
      angle = to;
    }
  }
  return turns;
}

function smooth(share) { return share * share * (3 - 2 * share); }

// Maps a clock time to the record time and the camera angle, and back, for the turns of a record.
export function createTurnMap(turns, duration) {
  let held = 0;
  const parts = turns.map(function (turn) {
    const clockStart = turn.start + held - turn.ease;
    const part = { ...turn, clockStart, clockEnd: clockStart + COURT3_TURN_MS, holdFrom: turn.start + held, held: held };
    held += turn.hold;
    return part;
  });
  return {
    total: duration + held,
    at(clockMs) {
      let angle = 0;
      let offset = 0;
      for (const part of parts) {
        if (clockMs < part.clockStart) { break; }
        if (clockMs < part.clockEnd) {
          const share = (clockMs - part.clockStart) / COURT3_TURN_MS;
          const waiting = Math.max(0, Math.min(part.hold, clockMs - part.holdFrom));
          return { ms: Math.max(0, clockMs - part.held - waiting), angle: part.from + (part.to - part.from) * smooth(share) };
        }
        angle = part.to;
        offset = part.held + part.hold;
      }
      return { ms: Math.max(0, clockMs - offset), angle };
    },
    toClock(recordMs) {
      let offset = 0;
      for (const part of parts) {
        if (recordMs < part.start) { break; }
        offset = part.held + part.hold;
      }
      return recordMs + offset;
    },
  };
}

export function createClock3(setup) {
  const now = setup.now || (() => performance.now());
  const request = setup.request || ((fn) => requestAnimationFrame(fn));
  const cancel = setup.cancel || ((id) => cancelAnimationFrame(id));
  const map = createTurnMap(getTurns(setup.record), setup.record.duration);
  const clock = { ms: 0, speed: 1, playing: false, stopAt: null };
  let frame = null;
  let last = 0;

  function show() {
    const view = map.at(clock.ms);
    setup.court.draw(setup.record.sample(view.ms), view.angle, view.ms);
    if (setup.onTime !== undefined) { setup.onTime(clock.ms); }
  }
  function tick() {
    frame = null;
    if (!clock.playing) { return; }
    const time = now();
    clock.ms = Math.min(map.total, clock.ms + Math.min(100, time - last) * clock.speed);
    last = time;
    if (clock.stopAt !== null && clock.ms >= clock.stopAt) {
      clock.ms = clock.stopAt;
      clock.stopAt = null;
      clock.playing = false;
    }
    if (clock.ms >= map.total) { clock.playing = false; }
    show();
    if (clock.playing) { frame = request(tick); }
  }
  function start() {
    clock.playing = true;
    last = now();
    if (frame === null) { frame = request(tick); }
  }
  return {
    get ms() { return clock.ms; },
    get duration() { return map.total; },
    get playing() { return clock.playing; },
    getClockMs: map.toClock,
    getView: map.at,
    play() { clock.stopAt = null; start(); },
    pause() { clock.playing = false; if (frame !== null) { cancel(frame); frame = null; } },
    seek(ms) { clock.ms = Math.max(0, Math.min(map.total, ms)); show(); },
    setSpeed(speed) { clock.speed = speed; },
    skipTo(ms) { clock.stopAt = Math.max(clock.ms, ms); start(); },
  };
}
