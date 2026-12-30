import { getSeatSpot } from "./benchSeats3.js";
import { COURT_MS_PER_UNIT, COURT_MIN_SEGMENT_MS, PERIOD_WALK_FEET_PER_SECOND, SUB_WALK_FEET_PER_SECOND, SUB_BENCH_OFFSET_FEET, SUB_BENCH_SIDE, SUB_BENCH_X, SIDELINE_HALF_WIDTH_FEET } from "../../data/match3/courtReaderConfig.js";

// court3's one provider of a game (court-model-v3-schema.md section 2): events and frames in, positions at a court time out. Vertical slice version: positions only.
// Court time is milliseconds from the start of the record. Between two frames the figures move in a straight line (the recipe curves per move kind come later).

// record: { events, frames } as the engine's log writes them. Returns { duration, keys, sample(ms), getEvents() }.
// `rosters` (optional, { home: [player ids], away: [...] }): the men off the court sit on the benches (31 Dec, Ola): at the start in the order of the roster; a substitution walks from the seat of the
// man coming on to the spot, and the man going out walks to that seat and takes it. A sample has `seated`: [{ id, x, y }] (empty without rosters).
export function createGameRecord(record, rosters) {
  const keys = [];
  let at = 0;
  let previous = null;
  // The moves of the events, by the frame they end in: a move with via points is drawn along its polyline, not in a straight line.
  const movesByFrame = new Map();
  for (const event of record.events) {
    if (event.moves !== undefined && event.frameId !== null) {
      movesByFrame.set(event.frameId, event.moves);
    }
    // The screen of the set play after a timeout (inbound.setPlay) is a frame of its own: its moves are drawn in it, and it lasts as long as the slowest needs (at the end of a period no clock is left).
    if (event.setPlay !== undefined && event.setPlayFrameId !== undefined) {
      movesByFrame.set(event.setPlayFrameId, event.setPlay);
    }
  }
  // The first frame after a period starts has the ten set down for the tip-off or the throw-in (flow/runGame.js); in the break between the periods they walk there.
  // The substitutions of each stop, in the order they were made, by the first frame after them (a man can go out and come on again in one stop: the energy stage sends him off, the late one
  // brings him back for another). A forced one has a frame of its own (the walk goes there).
  const subsByFrame = new Map();
  {
    let pending = [];
    const seen = new Set();
    for (const event of record.events) {
      if (event.type === "substitution") {
        pending.push(event);
        // A forced change (foul-out, ejection, injury) has a frame of its own, with the new man on the court: the walk belongs to that frame.
        if (typeof event.frameId === "number" && !seen.has(event.frameId)) {
          seen.add(event.frameId);
          subsByFrame.set(event.frameId, pending);
          pending = [];
        }
      } else if (typeof event.frameId === "number" && !seen.has(event.frameId)) {
        seen.add(event.frameId);
        if (pending.length > 0) {
          subsByFrame.set(event.frameId, pending);
          pending = [];
        }
      }
    }
  }
  const setDown = new Set();
  let waiting = false;
  for (const event of record.events) {
    if (event.type === "periodStart") { waiting = true; }
    else if (waiting && typeof event.frameId === "number") { setDown.add(event.frameId); waiting = false; }
  }
  // Who sits where: a Map player id -> { side, index }, set at the first frame (the roster's order) and changed by each substitution.
  const seatOf = new Map();
  if (rosters !== undefined) {
    const onCourt = new Set(record.frames.length === 0 ? [] : record.frames[0].players.map(function (p) { return p.id; }));
    for (const side of ["home", "away"]) {
      rosters[side].filter(function (id) { return !onCourt.has(id); }).forEach(function (id, index) { seatOf.set(id, { side, index }); });
    }
  }
  const seatedNow = function () { return [...seatOf.entries()].map(function ([id, seat]) { return { id, ...getSeatSpot(seat.side, seat.index) }; }); };
  const freeSeat = function (side) { let index = 0; while ([...seatOf.values()].some(function (seat) { return seat.side === side && seat.index === index; })) { index += 1; } return index; };
  for (const frame of record.frames) {
    // Substitutions: nobody appears from nowhere (Ola, 27 Dec). One after the other, the man going out walks from where he stands to his bench and the man coming on walks from it to that
    // spot; the court clock runs for the longer walk (a hold key with the picture as the substitution leaves it). Then the frame's own moves go on from there.
    if (previous !== null) {
      for (const sub of subsByFrame.get(frame.id) || []) {
        const old = previous.players.find(function (player) { return player.id === sub.outId; });
        if (old === undefined) { continue; }
        // The man coming on leaves his seat (or the bench's middle, without rosters or without a seat) and the man going out walks to it and sits there.
        const seat = seatOf.has(sub.inId) ? seatOf.get(sub.inId) : { side: sub.side, index: freeSeat(sub.side) };
        const place = rosters === undefined ? { x: SUB_BENCH_X[sub.side], y: SUB_BENCH_SIDE * (SIDELINE_HALF_WIDTH_FEET + SUB_BENCH_OFFSET_FEET) } : getSeatSpot(seat.side, seat.index);
        const swap = { outId: sub.outId, inId: sub.inId, spot: { x: old.x, y: old.y }, bench: place };
        at += Math.max(COURT_MIN_SEGMENT_MS, (Math.hypot(swap.spot.x - swap.bench.x, swap.spot.y - swap.bench.y) / SUB_WALK_FEET_PER_SECOND) * COURT_MS_PER_UNIT);
        const walking = seatedNow().filter(function (entry) { return entry.id !== sub.inId; });
        if (rosters !== undefined) { seatOf.delete(sub.inId); seatOf.set(sub.outId, seat); }
        const held = { ...previous, players: previous.players.map(function (player) { return player.id === sub.outId ? { ...player, id: sub.inId } : player; }) };
        keys.push({ ms: at, frame: held, moves: [], swaps: [swap], seatedBefore: walking, seated: seatedNow() });
        previous = held;
      }
    }
    if (previous !== null) {
      const units = Math.max(0, frame.second - previous.second);
      // Two frames with nothing changed take no time (the start frame and the frame before a drive); anything that moved, the ball too (a shot in the air), takes at least the minimum.
      // A segment lasts at least until its latest move ends (the delay before he starts, a reaction, and the seconds his own speed needs), so no figure is drawn running faster than he can.
      const moves = movesByFrame.get(frame.id) || [];
      const slowest = moves.reduce(function (most, move) { return Math.max(most, (move.delay || 0) + (move.seconds || 0)); }, 0);
      const walk = setDown.has(frame.id) ? getLongestWalkMs(previous, frame) : 0;
      at += units === 0 && samePicture(previous, frame) ? 0 : Math.max(COURT_MIN_SEGMENT_MS, units * COURT_MS_PER_UNIT, slowest * COURT_MS_PER_UNIT, walk);
    }
    keys.push({ ms: at, frame, moves: movesByFrame.get(frame.id) || [], seated: seatedNow() });
    previous = frame;
  }

  // The time the farthest figure needs to walk from where the period ended to his place for the start (PERIOD_WALK_FEET_PER_SECOND), in court milliseconds.
  function getLongestWalkMs(a, b) {
    let feet = 0;
    for (const player of b.players) {
      const was = a.players.find(function (p) { return p.id === player.id; });
      if (was !== undefined) {
        feet = Math.max(feet, Math.hypot(player.x - was.x, player.y - was.y));
      }
    }
    return (feet / PERIOD_WALK_FEET_PER_SECOND) * COURT_MS_PER_UNIT;
  }

  function samePicture(a, b) {
    const sameBall = a.ball === b.ball || (a.ball !== null && b.ball !== null && a.ball.x === b.ball.x && a.ball.y === b.ball.y);
    return sameBall && a.players.every(function (player) {
      const other = b.players.find(function (entry) { return entry.id === player.id; });
      return other !== undefined && player.x === other.x && player.y === other.y;
    });
  }

  function sample(ms) {
    if (keys.length === 0) {
      return { players: [], ball: null, seated: [] };
    }
    if (ms <= keys[0].ms) {
      return { ...copy(keys[0].frame), seated: keys[0].seated };
    }
    // The first key strictly after this time: frames that share a time (no time between them) are skipped over, and a time at or after the last frame shows the last frame.
    for (let i = 1; i < keys.length; i++) {
      if (ms < keys[i].ms) {
        const a = keys[i - 1];
        const b = keys[i];
        const share = b.ms === a.ms ? 1 : (ms - a.ms) / (b.ms - a.ms);
        const walking = b.swaps === undefined ? [] : b.swaps;
        const players = a.frame.players.map(function (player) {
            const swap = walking.find(function (entry) { return entry.outId === player.id; });
            const other = b.frame.players.find(function (entry) { return entry.id === (swap === undefined ? player.id : swap.inId); });
            if (swap !== undefined) {
              return { id: swap.inId, x: swap.bench.x + (swap.spot.x - swap.bench.x) * share, y: swap.bench.y + (swap.spot.y - swap.bench.y) * share, heading: other.heading };
            }
            const move = b.moves.find(function (entry) { return entry.playerId === player.id; });
            // A figure with a move runs it on his own clock: he stands for his delay, then covers his way in his own seconds (the moves are in seconds, the court in ms per second).
            const own = move === undefined || !(move.seconds > 0) ? share : Math.min(1, Math.max(0, (ms - a.ms - (move.delay || 0) * COURT_MS_PER_UNIT) / (move.seconds * COURT_MS_PER_UNIT)));
            if (move !== undefined && move.via !== undefined) {
              const place = alongPath([move.from, ...move.via, move.to], own);
              return { id: player.id, x: place.x, y: place.y, heading: other.heading };
            }
            return { id: player.id, x: player.x + (other.x - player.x) * own, y: player.y + (other.y - player.y) * own, heading: other.heading };
        });
        const leaving = walking.map(function (swap) { return { id: swap.outId, x: swap.spot.x + (swap.bench.x - swap.spot.x) * share, y: swap.spot.y + (swap.bench.y - swap.spot.y) * share }; });
        return { players, ball: sampleBall(a, b, share, players), leaving, seated: b.swaps === undefined ? a.seated : b.seatedBefore };
      }
    }
    return { ...copy(keys[keys.length - 1].frame), seated: keys[keys.length - 1].seated };
  }

  // The ball between two frames: held by the same player at both ends (a dribble, a drive), it stays in his hands wherever his path goes; otherwise (a pass, a shot, a
  // loose ball) it flies in a straight line.
  function holderOf(frame) {
    if (frame.ball === null) {
      return null;
    }
    const holder = frame.players.find(function (player) { return Math.hypot(player.x - frame.ball.x, player.y - frame.ball.y) < 0.05; });
    return holder === undefined ? null : holder.id;
  }

  function sampleBall(a, b, share, players) {
    if (a.frame.ball === null || b.frame.ball === null) {
      return b.frame.ball;
    }
    const holder = holderOf(a.frame);
    if (holder !== null && holder === holderOf(b.frame)) {
      const hands = players.find(function (player) { return player.id === holder; });
      return { x: hands.x, y: hands.y };
    }
    return { x: a.frame.ball.x + (b.frame.ball.x - a.frame.ball.x) * share, y: a.frame.ball.y + (b.frame.ball.y - a.frame.ball.y) * share };
  }

  // A point a share (0 to 1) of the way along a polyline, by length.
  function alongPath(points, share) {
    let total = 0;
    for (let i = 1; i < points.length; i++) {
      total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    }
    let left = total * share;
    for (let i = 1; i < points.length; i++) {
      const length = Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
      if (left <= length || i === points.length - 1) {
        const part = length === 0 ? 1 : Math.min(1, left / length);
        return { x: points[i - 1].x + (points[i].x - points[i - 1].x) * part, y: points[i - 1].y + (points[i].y - points[i - 1].y) * part };
      }
      left -= length;
    }
    return points[points.length - 1];
  }

  function copy(frame) {
    return { players: frame.players.map(function (player) { return { ...player }; }), ball: frame.ball === null ? null : { ...frame.ball } };
  }

  // The court time of every event (the log line shows then): an event with a frame at that frame's time, any other (a foul, a timeout, a substitution, a period end) at the time of the
  // last frame before it. Events come in the engine's order, so the marks never go back.
  function getMarks() {
    const msOfFrame = new Map();
    for (const key of keys) {
      if (!msOfFrame.has(key.frame.id)) { msOfFrame.set(key.frame.id, key.ms); }
    }
    let last = 0;
    return record.events.map(function (event) {
      if (typeof event.frameId === "number" && msOfFrame.has(event.frameId)) {
        last = Math.max(last, msOfFrame.get(event.frameId));
      }
      return { eventId: event.id, type: event.type, ms: last };
    });
  }

  return { duration: keys.length === 0 ? 0 : keys[keys.length - 1].ms, keys, sample, getMarks, getEvents: function () { return record.events; } };
}
