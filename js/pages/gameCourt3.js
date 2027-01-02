import { createSwitchCourt3 } from "../court3/switchCourt3.js";
import { createClock3 } from "../court3/timeline3.js";
import { createGameRecord } from "../court3/gameRecord.js";

// The court of the match3 game page (the floor is the home team's, people.style): a game log in, the court drawn by court3 out (js/court3/). One court and one clock; a log that grows (a live game, one possession more after each
// answer) is read again and the clock goes on from where the last record ended.
//   const playback = createPlayback(box, players, kits, { onTime(recordMs, record) });
//   playback.setViewMode("auto" | "full" | "half")   // the player's setting (controls.courtView)
//   playback.show(log, { from: "start" | "previousEnd" | "end", play: true, onEnd });
// How hard a man pushes on the boards (strength times weight), by id: the stronger drives the weaker back in the picture's contact (court3/gameRecord.js). A man without them (an old save) is left out.
function getPushes(list) {
  const pushes = {};
  for (const player of list) {
    if (typeof player.strength === "number" && typeof player.weight === "number") { pushes[player.id] = player.strength * player.weight; }
  }
  return pushes;
}

export function createPlayback(box, players, kits, handlers, people) {
  const court = createSwitchCourt3(box, { players, kits, coaches: people.coaches, referees: people.referees, style: people.style });
  const state = { record: null, clock: null, previousEnd: 0, ended: null, speed: 1 };

  function report(clockMs) {
    const view = state.clock.getView(clockMs);
    handlers.onTime(view.ms, state.record);
    if (state.ended !== null && clockMs >= state.clock.duration) {
      const done = state.ended;
      state.ended = null;
      done();
    }
  }

  function show(log, options) {
    if (state.clock !== null) {
      state.clock.pause();
    }
    state.record = createGameRecord(log, { home: players.home.map(function (p) { return p.id; }), away: players.away.map(function (p) { return p.id; }) }, getPushes(players.home.concat(players.away)));
    court.setRecord(state.record);
    state.clock = createClock3({ court, record: state.record, onTime: report });
    state.clock.setSpeed(state.speed);
    state.ended = options.onEnd === undefined ? null : options.onEnd;
    const start = options.from === "end" ? state.record.duration : options.from === "previousEnd" ? state.previousEnd : 0;
    state.previousEnd = state.record.duration;
    state.clock.seek(state.clock.getClockMs(start));
    if (options.play) {
      state.clock.play();
    } else if (state.ended !== null && start >= state.record.duration) {
      const done = state.ended;
      state.ended = null;
      done();
    }
  }

  return {
    show,
    court,
    setViewMode: function (mode) { court.setMode(mode); },
    setSpaceControl: function (on) { court.setSpace(on); },
    getClock: function () { return state.clock; },
    getRecord: function () { return state.record; },
    setSpeed: function (speed) { state.speed = speed; if (state.clock !== null) { state.clock.setSpeed(speed); } },
    toggle: function () { if (state.clock.playing) { state.clock.pause(); } else { state.clock.play(); } },
    pause: function () { if (state.clock !== null) { state.clock.pause(); } },
    seekRecord: function (recordMs) { state.clock.pause(); state.clock.seek(state.clock.getClockMs(recordMs)); },
    finish: function () { state.clock.pause(); state.clock.seek(state.clock.duration); },
  };
}
