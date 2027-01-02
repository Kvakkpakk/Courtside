import { getSeatSpot } from "./benchSeats3.js";
import { toSeconds } from "../match3/core/clock.js";
import { COURT_MS_PER_SECOND, COURT_MIN_SEGMENT_MS, PERIOD_WALK_FEET_PER_SECOND, SUB_WALK_FEET_PER_SECOND, SUB_BENCH_OFFSET_FEET, SUB_BENCH_SIDE, SUB_BENCH_X, SIDELINE_HALF_WIDTH_FEET } from "../../data/match3/courtReaderConfig.js";
import { COURT3_SHOT_FLIGHT as FLIGHT, COURT3_SHOT_JUMP as SHOT_JUMP, COURT3_HOOP_SHAKE as SHAKE, COURT3_FREE_THROW as FREE_THROW, COURT3_BOARD_STANCE as STANCE, COURT3_DRIBBLE as DRIBBLE, COURT3_BLOCK as BLOCK, COURT3_STEAL as STEAL, COURT3_CONTEST as CONTEST, COURT3_DUNK as DUNK, COURT3_PASS_ARC as PASS_ARC, COURT3_FOUL_SHOW as FOUL_SHOW, COURT3_BOARD_CONTACT as CONTACT, COURT3_LENGTH_FEET, COURT3_REBOUND_JUMP as JUMP, COURT3_ARC_SHAPE as ARC_SHAPE, COURT3_HOOP, COURT3_RAISED_HOOP, COURT3_BALL } from "../../data/match3/court3ViewConfig.js";
import { getPeakShare } from "./shotArc.js";
import { planShot, getDrawnFlight, getClip } from "./shotPath.js";
import { getBlockBall, getStealBall, getLooseBall, getPassHeight, getPassSpin } from "./ballPlays.js";

// court3's one provider of a game (court-model-v3-schema.md section 2): events and frames in, positions at a court time out. Vertical slice version: positions only.
// Court time is milliseconds from the start of the record. Between two frames the figures move in a straight line (the recipe curves per move kind come later).

// record: { events, frames } as the engine's log writes them. Returns { duration, keys, sample(ms), getEvents }.
// `rosters` (optional, { home: [player ids], away: [...] }): the men off the court sit on the benches: at the start in the order of the roster; a substitution walks from the seat of the
// man coming on to the spot, and the man going out walks to that seat and takes it. A sample has `seated`: [{ id, x, y }] (empty without rosters).
// A smooth step from 0 to 1.
function smooth(x) { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); }

// The free throws: the engine writes one frame for all the throws of a trip (the ball in the shooter's hands), so the record adds the frames of each throw after
// it: he stands a moment (`setMs`), the ball at the rim (`flightMs` later; made or missed by the event's results), and after a throw that is not the last the ball drops to a mate on the lane
// (`catchMs`) and he passes it back to the shooter (`passMs`). `gapMs` is the time the segment into the frame takes; the frame has the picture of the free-throw frame, only the ball moves.
function getFreeThrowFrames(record) {
  const added = new Map();
  for (const event of record.events) {
    const frame = event.type === "freeThrows" && Array.isArray(event.results) ? record.frames.find(function (f) { return f.id === event.frameId; }) : undefined;
    if (frame === undefined || frame.ball === null) { continue; }
    const rimX = frame.ball.x < COURT3_LENGTH_FEET / 2 ? COURT3_HOOP.rimX : COURT3_LENGTH_FEET - COURT3_HOOP.rimX;
    const list = [];
    event.results.forEach(function (made, index) {
      const key = "ft" + event.id + "." + index;
      const last = index === event.results.length - 1;
      list.push({ ...frame, id: key + ".set", ball: { ...frame.ball }, gapMs: FREE_THROW.setMs });
      list.push({ ...frame, id: key + ".rim", ball: { x: rimX, y: 0 }, gapMs: FREE_THROW.flightMs, throwAt: { made, actor: event.actor, id: event.id * 10 + index, last } });
      // After a throw that is not the last the ball is caught by a mate on the lane (`retrieverId`) and passed back to the shooter.
      const mate = last ? undefined : frame.players.find(function (player) { return player.id === event.retrieverId; });
      if (mate !== undefined) {
        // He walks to where the ball lies, takes it, and passes it back while he walks back to his place: a third of the way by the pass's end, home by the next set.
        const spot = { x: rimX, y: 0 };
        const walkMs = Math.hypot(mate.x - spot.x, mate.y - spot.y) / FREE_THROW.walkFeet * 1000;
        const at = function (share) { return frame.players.map(function (player) { return player.id !== mate.id ? player : { ...player, x: mate.x + (spot.x - mate.x) * share, y: mate.y + (spot.y - mate.y) * share }; }); };
        const home = FREE_THROW.passMs / (FREE_THROW.passMs + FREE_THROW.setMs);
        list.push({ ...frame, id: key + ".catch", ball: { ...spot }, players: at(1), gapMs: Math.max(FREE_THROW.catchMs, walkMs) });
        list.push({ ...frame, id: key + ".hold", ball: { ...spot }, players: at(1), gapMs: FREE_THROW.holdMs });
        list.push({ ...frame, id: key + ".back", ball: { ...frame.ball }, players: at(1 - home), gapMs: FREE_THROW.passMs });
      }
    });
    added.set(frame.id, list);
  }
  return added;
}

export function createGameRecord(record, rosters, pushes) {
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
  // The frame after a shot that is not blocked has the ball at the rim: the segment into it is the ball's flight to the raised rim (court3 draws it with a height, sampleBall).
  const freeThrowFrames = getFreeThrowFrames(record);
  const flightFrames = new Map();
  // The plays where a defender takes the ball: a blocked shot by the frame of the shot, a steal on the ball or a pass picked off in its lane by the frame where the thief has it.
  const blockFrames = new Map(), stealFrames = new Map(), passFrames = new Map();
  record.events.forEach(function (event) {
    if (event.type === "shot" && event.blocked === true && typeof event.frameId === "number" && typeof event.blockerId === "number") { blockFrames.set(event.frameId, event); }
    if (event.type === "pass" && event.completed === true && typeof event.frameId === "number" && typeof event.passKind === "string") { passFrames.set(event.frameId, event.passKind); }
    if (event.type === "turnover" && (event.cause === "stolen" || event.cause === "intercepted") && typeof event.frameId === "number" && typeof event.stealerId === "number") { stealFrames.set(event.frameId, event); }
  });
  // A missed shot comes down where the rebound says (the boardRun event that follows it, before the next shot).
  const landingByFlight = new Map();
  const grabByFlight = new Map();
  // The calls of the men on the boards (the boardRun event), by the flight's frame.
  const stanceByFlight = new Map();
  record.events.forEach(function (event, index) {
    if (event.type === "shot" && typeof event.frameId === "number" && event.blocked !== true) {
      flightFrames.set(event.frameId + 1, { made: event.made === true, kind: event.kind, id: event.id, actor: event.actor, defenderId: event.defenderId, openFeet: event.openFeet, dunk: event.dunk === true, fouled: event.fouled === true });
      if (event.made !== true) {
        for (let i = index + 1; i < record.events.length && record.events[i].type !== "shot"; i++) {
          if (record.events[i].type === "boardRun" && record.events[i].landing !== undefined) { landingByFlight.set(event.frameId + 1, record.events[i].landing); stanceByFlight.set(event.frameId + 1, record.events[i]); }
          if (record.events[i].type === "rebound") { grabByFlight.set(event.frameId + 1, record.events[i].frameId); break; }
        }
      }
    }
  });
  // The free throws: each throw's rim frame is a flight (`free`: he hardly jumps, and a miss without a rebound still goes back to him); the last one, when missed, comes down where the rebound says.
  record.events.forEach(function (event, index) {
    if (event.type !== "freeThrows" || !Array.isArray(event.results) || !freeThrowFrames.has(event.frameId)) { return; }
    freeThrowFrames.get(event.frameId).filter(function (frame) { return frame.throwAt !== undefined; }).forEach(function (frame) {
      flightFrames.set(frame.id, { made: frame.throwAt.made, kind: "mid", id: frame.throwAt.id, actor: frame.throwAt.actor, free: true });
      if (frame.throwAt.made || !frame.throwAt.last) { return; }
      for (let i = index + 1; i < record.events.length && record.events[i].type !== "shot" && record.events[i].type !== "freeThrows"; i++) {
        if (record.events[i].type === "boardRun" && record.events[i].landing !== undefined) { landingByFlight.set(frame.id, record.events[i].landing); stanceByFlight.set(frame.id, record.events[i]); }
        if (record.events[i].type === "rebound") { grabByFlight.set(frame.id, record.events[i].frameId); break; }
      }
    });
  });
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
  let afterMiss = null;
  // The frame after a rebound waits `holdMs`, so it is clear he has it before he passes.
  const reboundFrames = new Set(record.events.filter(function (event) { return event.type === "rebound" && typeof event.frameId === "number"; }).map(function (event) { return event.frameId; }));
  // The picture's standing catch is for the man who is near the rim at the shot's end (`standMaxFeet`); a heave from far away is caught where the engine has it.
  const frames = record.frames.flatMap(function (frame) { return [frame].concat(freeThrowFrames.get(frame.id) || []); });
  const frameOf = new Map(frames.map(function (frame) { return [frame.id, frame]; }));
  const reboundOf = new Map(record.events.filter(function (event) { return event.type === "rebound"; }).map(function (event) { return [event.frameId, event]; }));
  const stands = function (flightId, grabId) {
    const flight = frameOf.get(flightId), event = reboundOf.get(grabId);
    const man = flight === undefined || event === undefined || flight.ball === null ? undefined : flight.players.find(function (player) { return player.id === event.actor; });
    return man !== undefined && Math.hypot(man.x - flight.ball.x, man.y - flight.ball.y) <= JUMP.standMaxFeet;
  };
  const lateFrames = new Set([...grabByFlight.entries()].filter(function ([flightId, grabId]) { return stands(flightId, grabId); }).map(function ([, grabId]) { return grabId; }));
  // A rebound's grab frame comes at the earliest `standMs` after the flight's (the man stands until the catch, the engine's own seconds may be shorter).
  const flightOfGrab = new Map([...grabByFlight.entries()].filter(function ([, grabId]) { return lateFrames.has(grabId); }).map(function ([flightId, grabId]) { return [grabId, flightId]; }));
  for (const frame of frames) {
    let waited = false;
    // Substitutions: nobody appears from nowhere. One after the other, the man going out walks from where he stands to his bench and the man coming on walks from it to that
    // spot; the court clock runs for the longer walk (a hold key with the picture as the substitution leaves it). Then the frame's own moves go on from there.
    if (previous !== null) {
      for (const sub of subsByFrame.get(frame.id) || []) {
        const old = previous.players.find(function (player) { return player.id === sub.outId; });
        if (old === undefined) { continue; }
        // A substitution right after a rebound waits for the hold (and the rebounder's walk to his spot) first, so the man going out starts from where he is drawn.
        if (!waited && reboundFrames.has(previous.id)) { at += JUMP.holdMs + (lateFrames.has(previous.id) ? JUMP.standMs : 0); waited = true; keys.push({ ms: at, frame: previous, moves: [], seated: seatedNow() }); }
        // The man coming on leaves his seat (or the bench's middle, without rosters or without a seat) and the man going out walks to it and sits there.
        const seat = seatOf.has(sub.inId) ? seatOf.get(sub.inId) : { side: sub.side, index: freeSeat(sub.side) };
        const place = rosters === undefined ? { x: SUB_BENCH_X[sub.side], y: SUB_BENCH_SIDE * (SIDELINE_HALF_WIDTH_FEET + SUB_BENCH_OFFSET_FEET) } : getSeatSpot(seat.side, seat.index);
        const swap = { outId: sub.outId, inId: sub.inId, spot: { x: old.x, y: old.y }, bench: place };
        at += Math.max(COURT_MIN_SEGMENT_MS, (Math.hypot(swap.spot.x - swap.bench.x, swap.spot.y - swap.bench.y) / SUB_WALK_FEET_PER_SECOND) * COURT_MS_PER_SECOND);
        const walking = seatedNow().filter(function (entry) { return entry.id !== sub.inId; });
        if (rosters !== undefined) { seatOf.delete(sub.inId); seatOf.set(sub.outId, seat); }
        const held = { ...previous, players: previous.players.map(function (player) { return player.id === sub.outId ? { ...player, id: sub.inId } : player; }) };
        keys.push({ ms: at, frame: held, moves: [], swaps: [swap], seatedBefore: walking, seated: seatedNow() });
        previous = held;
      }
    }
    if (previous !== null) {
      const units = Math.max(0, frame.second - previous.second);
      const gapSeconds = toSeconds(units);
      // Two frames with nothing changed take no time (the start frame and the frame before a drive); anything that moved, the ball too (a shot in the air), takes at least the minimum.
      // A segment lasts at least until its latest move ends (the delay before he starts, a reaction, and the seconds his own speed needs), so no figure is drawn running faster than he can.
      const moves = movesByFrame.get(frame.id) || [];
      const slowest = moves.reduce(function (most, move) { return Math.max(most, (move.delay || 0) + (move.seconds || 0)); }, 0);
      const walk = setDown.has(frame.id) ? getLongestWalkMs(previous, frame) : 0;
      if (!waited && reboundFrames.has(previous.id)) { at += JUMP.holdMs + (lateFrames.has(previous.id) ? JUMP.standMs : 0); }
      at += frame.gapMs !== undefined ? frame.gapMs : units === 0 && samePicture(previous, frame) ? 0 : Math.max(COURT_MIN_SEGMENT_MS, gapSeconds * COURT_MS_PER_SECOND, slowest * COURT_MS_PER_SECOND, walk);
      if (flightOfGrab.has(frame.id)) {
        const flightKey = keys.filter(function (key) { return key.frame.id === flightOfGrab.get(frame.id); }).pop();
        at = flightKey === undefined ? at : Math.max(at, flightKey.ms + JUMP.standMs);
      }
    }
    // The frame after a missed shot's flight shows the ball where it came down (the rim to the landing is the drop of sampleBall), and the next segment starts from there.
    const shown = afterMiss === null || frame.ball === null ? frame : { ...frame, ball: { x: afterMiss.x, y: afterMiss.y } };
    afterMiss = landingByFlight.has(frame.id) ? landingByFlight.get(frame.id) : null;
    keys.push({ ms: at, frame: shown, moves: movesByFrame.get(frame.id) || [], seated: seatedNow(), flight: flightFrames.has(frame.id), made: flightFrames.has(frame.id) && flightFrames.get(frame.id).made, passKind: passFrames.get(frame.id), block: blockFrames.get(frame.id), steal: stealFrames.get(frame.id), shot: flightFrames.get(frame.id), start: previous === null ? null : previous.ball, landing: landingByFlight.get(frame.id) });
    previous = shown;
  }

  // A rebound after a missed shot: the keys from the flight to the grab carry both ends.
  keys.forEach(function (key, i) {
    const landing = landingByFlight.get(key.frame.id);
    if (key.flight !== true || landing === undefined || key.made === true || key.start === null || key.start === undefined) { return; }
    const grabId = grabByFlight.get(key.frame.id);
    for (let j = i + 1; j < keys.length && j < i + 8 && grabId !== undefined; j++) {
      if (keys[j].frame.id === grabId) {
        
        // The picture cheats: the rebounder stands where he was when the shot went off, goes up and catches the ball there `standMs` after the shot's end, then walks his engine path to the grab spot with the ball, `standMs` later than the engine has it (the clock after the rebound waits that long, on top of `holdMs`).
        const stood = lateFrames.has(grabId);
        const reb = { from: key, to: keys[j], t0: key.shot !== undefined && key.shot.dunk === true ? key.ms : keys[i - 1].ms, catchMs: stood ? key.ms + JUMP.standMs : keys[j].ms, stands: stood };
        key.rebWin = reb;
        for (let k = i + 1; k <= j; k++) { keys[k].reb = reb; }
        break;
      }
    }
  });
  // The stances: from the rim to the catch the boxers stand with their arms wide and the crashers reach up; the man who takes the ball is in neither.
  const stances = [];
  const contacts = [];
  keys.forEach(function (key) {
    const run = stanceByFlight.get(key.frame.id);
    if (key.rebWin === undefined || run === undefined) { return; }
    const taker = record.events.find(function (event) { return event.type === "rebound" && event.frameId === grabByFlight.get(key.frame.id); });
    const add = function (ids, pose) {
      ids.filter(function (id) { return (taker === undefined || id !== taker.actor) && !(key.shot !== undefined && key.shot.dunk === true && id === key.shot.actor); }).forEach(function (id) { stances.push({ id, pose, from: key.ms, to: key.rebWin.catchMs }); });
    };
    add(run.boxers, STANCE.box);
    add(run.crashers, STANCE.crash);
    contacts.push({ from: key.ms, to: key.rebWin.catchMs, boxers: run.boxers, others: run.crashers.concat(run.retreaters) });
  });
  // The contest: the man who guards a close shot has his hands up around the release, the ball leaves at the end of the key before the flight's.
  keys.forEach(function (key, i) {
    const shot = key.shot;
    if (key.flight !== true || i === 0 || shot === undefined || shot.free === true || typeof shot.defenderId !== "number" || shot.openFeet > CONTEST.maxFeet) { return; }
    stances.push({ id: shot.defenderId, pose: CONTEST.pose, from: keys[i - 1].ms - CONTEST.leadMs, to: keys[i - 1].ms + CONTEST.holdMs });
  });
  // The dunk and the shooting foul: the dunker has both hands over his head round the release; the fouled shooter is knocked off balance with his arms wide, and a referee signals.
  const staggers = [], signals = [], dunkers = [];
  const alleys = [], alleyLobs = new Set();
  keys.forEach(function (key, i) {
    const shot = key.shot;
    if (key.flight !== true || i === 0 || shot === undefined || shot.free === true) { return; }
    const release = keys[i - 1].ms, from = keys[i - 1].frame.ball, rim = key.frame.ball;
    // A dunk is a made rim shot by a dunker from close to the ring (the engine's rim shots can come from further out).
    if (shot.dunk === true && (from === null || rim === null || Math.hypot(from.x - rim.x, from.y - rim.y) > DUNK.maxFeet)) { shot.dunk = false; }
    // An alley-oop: the man who shoots a dunk had a lob thrown to him just before. The lob is in the air until his release (it arrives at his hand as he rises, `getAlleyBall`), so the
    // catch and the dunk are one jump, and the wait the engine puts between them (the defenders settling) goes on while the ball is in the air.
    if (shot.dunk === true) {
      const lobAt = keys.findLastIndex(function (k, j) { return j < i - 1 && j >= i - 6 && k.passKind === "lob" && holderOf(k.frame) === shot.actor; });
      if (lobAt > 0 && keys.slice(lobAt + 1, i).every(function (k) { return k.flight !== true && k.passKind === undefined; })) {
        const lob = keys[lobAt];
        alleys.push({ from: keys[lobAt - 1], to: keys[i - 1], flight: key, start: Math.max(keys[lobAt - 1].ms, release - DUNK.lobMs) });
        alleyLobs.add(lob);
      }
    }
    if (shot.dunk === true) { const up = release + (key.ms - release) * DUNK.raiseShare / 2; stances.push({ id: shot.actor, pose: DUNK.pose, from: up, to: key.ms + DUNK.holdMs }); dunkers.push({ id: shot.actor, from: release - SHOT_JUMP.riseMs, to: key.ms + DUNK.holdMs, step: release - (key.ms - release) / DUNK.riseShare, arrive: key.ms, rim, home: keys[i - 1].frame.players.find(function (p) { return p.id === shot.actor; }) }); }
    if (shot.fouled === true && typeof shot.defenderId === "number") {
      const contact = release - FOUL_SHOW.leadMs;
      stances.push({ id: shot.actor, pose: FOUL_SHOW.pose, from: contact + 100 + (shot.dunk === true ? key.ms + DUNK.holdMs - release : 0), to: contact + FOUL_SHOW.riseMs + FOUL_SHOW.holdMs });
      staggers.push({ id: shot.actor, by: shot.defenderId, rim, from: contact, to: contact + FOUL_SHOW.riseMs + FOUL_SHOW.holdMs + FOUL_SHOW.fallMs });
      signals.push({ id: shot.actor, from: release + FOUL_SHOW.signalLeadMs, to: release + FOUL_SHOW.signalLeadMs + FOUL_SHOW.signalHoldMs, at: release });
    }
  });
  // The key after a blocked shot has the ball where the blocker stands (the engine's landing is his place), but he does not hold it: it lies loose there.
  keys.forEach(function (key, i) { if (i > 0 && keys[i - 1].block !== undefined) { key.afterBlock = true; } });
  // The block and the steal: the blocker has his hands up round the touch, the thief has his hands out in the swipe.
  keys.forEach(function (key) {
    if (key.block !== undefined) { const hit = key.ms + BLOCK.contactMs; stances.push({ id: key.block.blockerId, pose: BLOCK.pose, from: hit - BLOCK.leadMs, to: hit + BLOCK.holdMs }); }
    if (key.steal !== undefined) { stances.push({ id: key.steal.stealerId, pose: STEAL.pose, from: key.ms - STEAL.swipeMs, to: key.ms + STEAL.holdMs }); }
  });
  // The dribble: runs of the same man holding the ball while he moves (`crosses` of a run, the bounces where his heading turns, are found when first wanted).
  const dribbles = [];
  (function () {
    let run = null;
    const close = function () { if (run !== null && run.to - run.from >= DRIBBLE.minMs) { dribbles.push(run); } run = null; };
    for (let i = 1; i < keys.length; i++) {
      const a = keys[i - 1], b = keys[i];
      const id = a.flight === true || b.flight === true || b.reb !== undefined || b.rebWin !== undefined ? null : holderOf(a.frame);
      const from = id === null ? undefined : a.frame.players.find(function (p) { return p.id === id; }), to = id === null ? undefined : b.frame.players.find(function (p) { return p.id === id; });
      const feet = from === undefined || to === undefined || holderOf(b.frame) !== id ? 0 : Math.hypot(to.x - from.x, to.y - from.y);
      if (b.ms <= a.ms || feet / ((b.ms - a.ms) / 1000) < DRIBBLE.minFeetPerSecond) { close(); continue; }
      if (run === null || run.id !== id || run.to !== a.ms) { close(); run = { id, from: a.ms, to: b.ms }; } else { run.to = b.ms; }
    }
    close();
  })();
  // The rebounds: the ball goes from the rim to the man's hand in one move, caught at the top of the jump, and the men who go up (`jumpers` of the rebound event) are lifted.
  // `jumps`: { ids, start, apex, end, feet } by court time; a key between a missed shot's flight and the grab has `reb` = { from, to } (the flight key and the grab key).
  const jumps = [];
  record.events.forEach(function (event) {
    if (event.type !== "rebound" || event.jumpers === undefined) { return; }
    const grab = keys.find(function (key) { return key.frame.id === event.frameId; });
    if (grab === undefined || grab.frame.ball === null) { return; }
    const catchMs = grab.reb !== undefined ? grab.reb.catchMs : grab.ms;
    const x = grab.frame.ball.x;
    const rimX = x < COURT3_LENGTH_FEET / 2 ? COURT3_HOOP.rimX : COURT3_LENGTH_FEET - COURT3_HOOP.rimX;
    const away = Math.hypot(x - rimX, grab.frame.ball.y);
    const feet = JUMP.maxFeet + (JUMP.minFeet - JUMP.maxFeet) * Math.min(1, Math.max(0, (away - JUMP.nearFeet) / (JUMP.farFeet - JUMP.nearFeet)));
    event.jumpers.forEach(function (id) {
      jumps.push({ id, start: catchMs - JUMP.riseMs, apex: catchMs, end: catchMs + JUMP.fallMs, feet: id === event.actor ? feet : feet * JUMP.rivalShare });
    });
  });
  // The shooters: he goes up and lets go at the top of the jump, by the shot's kind; he comes down after. A blocked shot has no flight key and no jump.
  keys.forEach(function (key, i) {
    if (key.flight !== true || key.shot === undefined || i === 0) { return; }
    const release = keys[i - 1].ms;
    // A dunker is at the top of his jump when the ball reaches the ring, not at the release.
    const top = key.shot.dunk === true ? key.ms : release;
    // A dunker has left the floor before the ball leaves his hands over his head (`riseShare` of his rise is in the flight), so he is not low when it goes up.
    const rise = key.shot.dunk === true ? (key.ms - release) / DUNK.riseShare : SHOT_JUMP.riseMs;
    jumps.push({ id: key.shot.actor, start: top - rise, apex: top, end: top + SHOT_JUMP.fallMs, rise, feet: SHOT_JUMP.feet[key.shot.free === true ? "freeThrow" : key.shot.dunk === true ? "dunk" : key.shot.kind] });
    // The man who guards a tight shot goes up with him, a little lower and a little late.
    if (key.shot.free !== true && typeof key.shot.defenderId === "number" && key.shot.openFeet <= CONTEST.jumpFeet) {
      const late = CONTEST.lateMs;
      jumps.push({ id: key.shot.defenderId, start: release - SHOT_JUMP.riseMs + late, apex: release + late, end: release + SHOT_JUMP.fallMs + late, feet: SHOT_JUMP.feet[key.shot.kind] * CONTEST.jumpShare });
    }
  });
  // A lob is caught in the air: the man who gets it is at the top of a jump when it reaches him.
  keys.forEach(function (key, i) {
    const catcher = key.passKind === "lob" && i > 0 && !alleyLobs.has(key) ? holderOf(key.frame) : null;
    if (catcher !== null) { jumps.push({ id: catcher, start: key.ms - JUMP.riseMs, apex: key.ms, end: key.ms + JUMP.fallMs, feet: PASS_ARC.lobCatchFeet }); }
  });
  // A blocked shot: the shooter is at the top of his jump at the release, the blocker at the top `contactMs` later.
  keys.forEach(function (key) {
    if (key.block === undefined) { return; }
    const feet = SHOT_JUMP.feet[key.block.kind], hit = key.ms + BLOCK.contactMs;
    jumps.push({ id: key.block.actor, start: key.ms - SHOT_JUMP.riseMs, apex: key.ms, end: key.ms + SHOT_JUMP.fallMs, feet });
    jumps.push({ id: key.block.blockerId, start: hit - SHOT_JUMP.riseMs, apex: hit, end: hit + SHOT_JUMP.fallMs, feet: feet * BLOCK.jumpShare });
  });
  // The rebounders who stand still until the catch: { id, from, catchMs, grabMs } by court time.
  const standing = [];
  record.events.forEach(function (event) {
    if (event.type !== "rebound" || event.jumpers === undefined) { return; }
    const grab = keys.find(function (key) { return key.frame.id === event.frameId; });
    if (grab === undefined || grab.reb === undefined || grab.reb.stands !== true) { return; }
    standing.push({ id: event.actor, from: grab.reb.from.ms, catchMs: grab.reb.catchMs, grabMs: grab.ms + JUMP.standMs, rim: grab.reb.from.frame.ball, to: grab });
  });
  // The rebounder's walk after the catch: a straight line from his stand point to his end spot, or a line bent round the men in the
  // way (a middle point to the side, the shortest that keeps `walkClearFeet` from every other figure at every moment of the walk). How far along he is at a time is how far his own engine
  // path has covered (by length, sampled), `standMs` late, so his pace is the engine's. Worked out once per rebound.
  function getWalk(window, raw) {
    if (window.walk !== undefined) { return window.walk; }
    const from = window.stand, start = window.stand.start;
    const man = window.to.frame.players.find(function (player) { return player.id === window.id; });
    const end = { x: man.x, y: man.y };
    const lag = window.catchMs - window.from;
    const whole = Math.max(1e-6, Math.hypot(end.x - from.x, end.y - from.y));
    const pointOn = function (via, along) {
      const points = via === null ? [from, end] : [from, via, end];
      const lengths = [];
      let total = 0;
      for (let i = 1; i < points.length; i++) { lengths.push(Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y)); total += lengths[i - 1]; }
      let left = along * total;
      for (let i = 1; i < points.length; i++) {
        if (left <= lengths[i - 1] || i === points.length - 1) {
          const t = lengths[i - 1] === 0 ? 1 : Math.min(1, left / lengths[i - 1]);
          return { x: points[i - 1].x + (points[i].x - points[i - 1].x) * t, y: points[i - 1].y + (points[i].y - points[i - 1].y) * t };
        }
        left -= lengths[i - 1];
      }
      return end;
    };
    // The others by time, and his share along the walk at each of those times.
    const times = [];
    for (let ms = window.catchMs; ms <= window.grabMs; ms += 50) { times.push(ms); }
    times.push(window.grabMs);
    // How far along he is: the share of the length his own engine path has covered (sampled, `standMs` late), so he goes at the engine's pace along the new line.
    const pace = [0];
    let last = raw(times[0] - lag) || start;
    times.slice(1).forEach(function (ms) {
      const at = raw(ms - lag) || last;
      pace.push(pace[pace.length - 1] + Math.hypot(at.x - last.x, at.y - last.y));
      last = at;
    });
    const shares = pace.map(function (covered, i) { return pace[pace.length - 1] < 1e-6 ? i / (pace.length - 1) : covered / pace[pace.length - 1]; });
    const others = times.map(function (ms) { return sampleAt(ms, false, true).players.filter(function (player) { return player.id !== window.id; }); });
    const clearance = function (via) {
      let worst = Infinity;
      times.forEach(function (ms, i) {
        const here = pointOn(via, shares[i]);
        for (const other of others[i]) { worst = Math.min(worst, Math.hypot(here.x - other.x, here.y - other.y) - JUMP.walkClearFeet); }
      });
      return worst;
    };
    const length = function (via) { return via === null ? whole : Math.hypot(via.x - from.x, via.y - from.y) + Math.hypot(end.x - via.x, end.y - via.y); };
    let via = null;
    if (clearance(null) < 0) {
      const normal = { x: -(end.y - from.y) / Math.max(1e-6, Math.hypot(end.x - from.x, end.y - from.y)), y: (end.x - from.x) / Math.max(1e-6, Math.hypot(end.x - from.x, end.y - from.y)) };
      let best = { via: null, clear: clearance(null), length: whole };
      for (const reach of [2, 3.5, 5, 7, 9]) {
        for (const side of [1, -1]) {
          for (const where of [0.5, 0.33, 0.67]) {
            const candidate = { x: from.x + (end.x - from.x) * where + normal.x * side * reach, y: from.y + (end.y - from.y) * where + normal.y * side * reach };
            const clear = clearance(candidate);
            const long = length(candidate);
            if (long > whole * JUMP.walkDetourMax + 1) { continue; }
            if (clear >= 0 ? (best.clear < 0 || long < best.length) : (best.clear < 0 && clear > best.clear)) { best = { via: candidate, clear, length: long }; }
          }
        }
        if (best.clear >= 0) { break; }
      }
      via = best.via;
    }
    // Between the sampled times his share is read from the table (the running maximum above is only for building it).
    const shareAt = function (ms) {
      if (ms <= times[0]) { return shares[0]; }
      for (let i = 1; i < times.length; i++) {
        if (ms <= times[i]) { return times[i] === times[i - 1] ? shares[i] : shares[i - 1] + (shares[i] - shares[i - 1]) * ((ms - times[i - 1]) / (times[i] - times[i - 1])); }
      }
      return shares[shares.length - 1];
    };
    window.walk = { via, at: function (ms) { return pointOn(via, shareAt(ms)); } };
    return window.walk;
  }
  // Where the rebounder catches the ball. He starts where he was at the shot's end. A man under the ring steps out first (the
  // ball cannot fall to him through it: `clearFeet` from its middle, and not behind the glass); one farther out runs toward the ring, as far as his pace gives (`runFeet`) and no nearer than
  // `clearFeet`, and stops at the furthest spot along the run that keeps `catchGapFeet` from every other man at every step of it (his own place if none does).
  function getCatchSpot(window, raw) {
    const start = raw(window.from);
    const dir = window.rim.x < COURT3_LENGTH_FEET / 2 ? 1 : -1;
    const u = (start.y - window.rim.y) * dir, v = Math.max((start.x - window.rim.x) * dir, -JUMP.glassFeet);
    const away = Math.hypot(u, v);
    const scale = away === 0 ? 0 : JUMP.clearFeet / away;
    const aim = away < JUMP.clearFeet ? { u: (u < 0 ? -1 : 1) * Math.sqrt(Math.max(0, JUMP.clearFeet * JUMP.clearFeet - v * v)), v } : { u: u * scale, v: v * scale };
    const whole = Math.hypot(aim.u - u, aim.v - v);
    const reach = away < JUMP.clearFeet ? 1 : Math.min(1, JUMP.runFeet * ((window.catchMs - window.from) * JUMP.arriveShare / 1000) / 1.5 / Math.max(1e-6, whole));
    const times = [];
    for (let k = 0; k <= 6; k++) { times.push(window.from + (window.catchMs - window.from) * JUMP.arriveShare * k / 6); }
    const others = times.map(function (time) { return sampleAt(time, false, true).players.filter(function (player) { return player.id !== window.id; }); });
    // A man under the ring may step out to any spot round the clear circle (the nearest free one to his natural spot, not behind the glass); one farther out runs along one line.
    const aims = [aim];
    if (away < JUMP.clearFeet) {
      const angle = Math.atan2(aim.u, aim.v);
      for (let turn = 1; turn <= 6; turn++) { for (const sign of [1, -1]) { aims.push({ u: JUMP.clearFeet * Math.sin(angle + sign * turn * Math.PI / 12), v: JUMP.clearFeet * Math.cos(angle + sign * turn * Math.PI / 12) }); } }
    }
    const spotFor = function (to, share) { return { x: window.rim.x + (v + (to.v - v) * share) * dir, y: window.rim.y + (u + (to.u - u) * share) * dir }; };
    // The least room any other man leaves along the run to a spot, at every step of it.
    const roomAt = function (to, share) {
      return Math.min(...times.map(function (time, k) {
        const at = spotFor(to, share * smooth(k / 6));
        return Math.min(...others[k].map(function (player) { return Math.hypot(player.x - at.x, player.y - at.y); }));
      }));
    };
    const fits = function (to, share) { return roomAt(to, share) >= JUMP.catchGapFeet; };
    for (const to of aims) {
      if (to.v < -JUMP.glassFeet) { continue; }
      for (let step = 0; step <= JUMP.catchSteps; step++) {
        const share = reach * (1 - step / (JUMP.catchSteps + 1));
        if (away < JUMP.clearFeet && step > 0) { break; }
        if (fits(to, share)) { const end = spotFor(to, share); return { x: end.x, y: end.y, start }; }
      }
    }
    // Nothing is free: a man under the ring still steps out (it cannot fall through it), to the spot with the most room; one farther out stays where he is.
    const crowded = away < JUMP.clearFeet ? aims.filter(function (to) { return to.v >= -JUMP.glassFeet; }).reduce(function (best, to) { return roomAt(to, 1) > roomAt(best, 1) ? to : best; }, aim) : aim;
    const end = spotFor(crowded, away < JUMP.clearFeet ? 1 : 0);
    return { x: end.x, y: end.y, start };
  }
  // The rebounder's place: where he was at the shot's end until the catch, then his own path from the start to the grab spot in the time that is left.
  function placeStanding(players, ms) {
    const window = standing.find(function (entry) { return ms > entry.from && ms < entry.grabMs; });
    if (window === undefined) { return players; }
    const raw = function (time) { return sampleAt(time, false, true).players.find(function (player) { return player.id === window.id; }); };
    if (window.stand === undefined) { window.stand = getCatchSpot(window, raw); }
    let own;
    if (ms <= window.catchMs) {
      const step = Math.min(1, (ms - window.from) / Math.max(1, (window.catchMs - window.from) * JUMP.arriveShare));
      const ease = step * step * (3 - 2 * step);
      own = { x: window.stand.start.x + (window.stand.x - window.stand.start.x) * ease, y: window.stand.start.y + (window.stand.y - window.stand.start.y) * ease };
    } else {
      // After the catch he walks from where he stands to his end spot (the grab frame's), at the pace of his own engine path (`standMs` late), round the men who stand there (getWalk).
      own = getWalk(window, raw).at(ms);
    }
    return players.map(function (player) { return player.id === window.id && own !== undefined ? { ...player, x: own.x, y: own.y } : player; });
  }

  // How high a man is lifted at a court time (picture feet): the biggest of his jumps (a parabola from take-off through the top at the grab to the landing).
  function liftOf(id, ms) {
    let lift = 0;
    for (const jump of jumps) {
      if (jump.id !== id || ms <= jump.start || ms >= jump.end) { continue; }
      const half = ms <= jump.apex ? (jump.rise === undefined ? JUMP.riseMs : jump.rise) : JUMP.fallMs;
      const x = ms <= jump.apex ? (jump.apex - ms) / half : (ms - jump.apex) / half;
      lift = Math.max(lift, jump.feet * (1 - x * x));
    }
    return lift;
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
    return (feet / PERIOD_WALK_FEET_PER_SECOND) * COURT_MS_PER_SECOND;
  }

  function samePicture(a, b) {
    const sameBall = a.ball === b.ball || (a.ball !== null && b.ball !== null && a.ball.x === b.ball.x && a.ball.y === b.ball.y);
    return sameBall && a.players.every(function (player) {
      const other = b.players.find(function (entry) { return entry.id === player.id; });
      return other !== undefined && player.x === other.x && player.y === other.y;
    });
  }

  function sampleAt(ms, withBall, raw) {
    if (keys.length === 0) {
      return { players: [], ball: null, seated: [] };
    }
    if (ms <= keys[0].ms) {
      return { ...copy(keys[0].frame, keys[0].flight), seated: keys[0].seated };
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
            const own = move === undefined || !(move.seconds > 0) ? share : Math.min(1, Math.max(0, (ms - a.ms - (move.delay || 0) * COURT_MS_PER_SECOND) / (move.seconds * COURT_MS_PER_SECOND)));
            if (move !== undefined && move.via !== undefined) {
              const place = alongPath([move.from, ...move.via, move.to], own);
              return { id: player.id, x: place.x, y: place.y, heading: other.heading };
            }
            return { id: player.id, x: player.x + (other.x - player.x) * own, y: player.y + (other.y - player.y) * own, heading: other.heading };
        });
        const leaving = walking.map(function (swap) { return { id: swap.outId, x: swap.spot.x + (swap.bench.x - swap.spot.x) * share, y: swap.spot.y + (swap.bench.y - swap.spot.y) * share }; });
        const placed = raw === true || standing.length === 0 ? players : placeStanding(players, ms);
        return { players: placed, ball: withBall === false ? null : sampleBall(a, b, share, placed), leaving, seated: b.swaps === undefined ? a.seated : b.seatedBefore };
      }
    }
    return { ...copy(keys[keys.length - 1].frame, keys[keys.length - 1].flight), seated: keys[keys.length - 1].seated };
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

  // Around the rim (u sideways, v toward the court) and back: the fixed frame has either basket (x about 5 or 89): out into the court is +x at the first and -x at the other (`dir`), and `u` turns with it so the picture is the same at both.
  function toLocal(rim, point) { const dir = rim.x < COURT3_LENGTH_FEET / 2 ? 1 : -1; return { u: (point.y - rim.y) * dir, v: (point.x - rim.x) * dir }; }
  function toRecord(rim, at) { const dir = rim.x < COURT3_LENGTH_FEET / 2 ? 1 : -1; return { x: rim.x + at.v * dir, y: rim.y + at.u * dir }; }
  // The 3D path of a shot (shotPath.js), made once for each flight key: `key.frame.ball` is the rim, `key.start` the ball where the shot left, `key.landing` where a miss comes down.
  function getPlan(key) {
    if (key.plan === undefined) {
      const rim = key.frame.ball;
      const start = toLocal(rim, key.start);
      const feet = Math.hypot(start.u, start.v);
      key.plan = planShot({ kind: key.shot.kind, id: key.shot.id, made: key.shot.made, dunk: key.shot.dunk, start, landing: key.landing === undefined ? null : toLocal(rim, key.landing), peak: getPeakShare(key.shot.kind, key.shot.id, feet) });
    }
    return key.plan;
  }

  // The ball of a missed shot from the rim to the hand of the man who takes it, in one move: the drop to the landing spot, then on
  // to him over the rest of the time with a couple of small hops, rising into his hand to be there when he is at the top of his jump.
  function getReboundBall(reb, ms, players) {
    const holder = holderOf(reb.to.frame);
    if (ms >= reb.catchMs) {
      // He has it: it is in his hand, with him up in the air or not, until the frame that holds it.
      const hands = players.find(function (player) { return player.id === holder; }) || reb.to.frame.ball;
      return { x: hands.x, y: hands.y, height: FLIGHT.releaseHeight + liftOf(holder, ms) / COURT3_RAISED_HOOP.lift, handShare: 1 };
    }
    if (reb.table === undefined) { reb.table = getReboundTable(reb, holder); }
    const table = reb.table;
    // One move at one speed from the shot's start to his hand: the distance along the whole path (shot, off the rim, lob into his hand) is a share of the time.
    const want = table.length * Math.min(1, Math.max(0, (ms - reb.t0) / (reb.catchMs - reb.t0)));
    let low = 0, high = table.points.length - 1;
    while (high - low > 1) {
      const mid = (low + high) >> 1;
      if (table.points[mid].at <= want) { low = mid; } else { high = mid; }
    }
    const p = table.points[low], q = table.points[high];
    const k = q.at === p.at ? 0 : (want - p.at) / (q.at - p.at);
    return { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k, height: p.height + (q.height - p.height) * k, handShare: p.handShare + (q.handShare - p.handShare) * k };
  }

  // The shot's path to the rim and the lob from the rim to his hand as one list of points with the distance along it (3D, in feet), and the time the ball is at the rim.
  // The lob from the rim to the man's hand: a parabola whose top (`rise` over the rim) is early in the path, going out to him along `s ** power`.
  function getLob(firstHeight, start, man, end, attempt, steps) {
    const top = firstHeight + attempt.rise;
    const early = 1 / (1 + Math.sqrt(Math.max(0.0001, (top - end) / attempt.rise)));
    const lob = [];
    for (let i = 1; i <= steps; i++) {
      const s = i / steps;
      const out = Math.pow(s, attempt.power);
      lob.push({ x: start.x + (man.x - start.x) * out, y: start.y + (man.y - start.y) * out, height: top - attempt.rise / (early * early) * (s - early) * (s - early), handShare: smooth((s - 0.8) / 0.2) });
    }
    return lob;
  }

  // A point of the lob at a share of it, in the shot's own space (u, v, w), for the clip test.
  function getLobAt(lob, flight, p) {
    const at = Math.min(lob.length - 1, p * (lob.length - 1));
    const low = Math.floor(at), high = Math.min(lob.length - 1, low + 1), t = at - low;
    const x = lob[low].x + (lob[high].x - lob[low].x) * t, y = lob[low].y + (lob[high].y - lob[low].y) * t;
    const local = toLocal(flight.frame.ball, { x, y });
    return { u: local.u, v: local.v, w: lob[low].height + (lob[high].height - lob[low].height) * t };
  }

  // Where a missed ball first leaves the ring or glass: on the ring where the planner tested the hit, else where the plan's rebound starts.
  function getMissStart(plan) {
    return plan.hit !== null ? plan.hit : plan.afterAt(0);
  }

  function getReboundTable(reb, holder) {
    const flight = reb.from;
    const plan = getPlan(flight);
    const points = [];
    const steps = 120;
    // A miss off the rim: the ball comes down so that the bottom of the ball sits on the top line of the drawn ring, straight above it, and bounces off there. The picture's ring is flat (an ellipse), the model's is round, so the touch is placed by what is drawn.
    // A miss off the ring meets it where the planner tested it (plan.hit); the other variants meet the rim or glass at the plan's touch.
    const onRing = plan.hit !== null;
    const hit = onRing ? plan.hit : plan.touch;
    reb.touchLocal = hit;
    const drawnFlight = getDrawnFlight(plan, hit, onRing);
    // A missed dunk is carried to the ring in his hands (`getDunkBall`), so the table starts at the ring.
    const dunked = flight.shot !== undefined && flight.shot.dunk === true;
    for (let i = 0; i <= (dunked ? 0 : steps); i++) {
      const at = dunked ? getMissStart(plan) : drawnFlight(i / steps);
      const spot = toRecord(flight.frame.ball, { u: at.u, v: at.v });
      points.push({ x: spot.x, y: spot.y, height: at.w, handShare: dunked ? 0 : 1 - i / steps });
    }
    const first = getMissStart(plan);
    const start = toRecord(flight.frame.ball, first);
    // Without a man holding the ball in the grab frame (or off the court by then) the lob ends where the grab frame has the ball.
    const man = sampleAt(reb.catchMs, false).players.find(function (player) { return player.id === holder; }) || reb.to.frame.ball;
    const end = FLIGHT.releaseHeight + liftOf(holder, reb.catchMs) / COURT3_RAISED_HOOP.lift;
    // Off the rim and up: the ball rises over the rim first, then comes down to his hand. The first of `lobTries` whose path keeps the
    // ball out of the ring's tube is the one drawn (a hand catching beside the ring may graze it by `lobGrazeFeet`).
    const touch = points.length;
    let lob;
    for (const attempt of JUMP.lobTries) {
      lob = getLob(first.w, start, man, end, attempt, steps);
      if (getClip((p) => getLobAt(lob, flight, p), 400, -JUMP.lobGrazeFeet) === null) { break; }
    }
    points.push(...lob);
    let length = 0, atTouch = 0;
    points[0].at = 0;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      length += Math.hypot(b.x - a.x, b.y - a.y, (b.height - a.height) * ARC_SHAPE.rimFeet);
      b.at = length;
      if (i === touch - 1) { atTouch = length; }
    }
    reb.touchMs = reb.t0 + (reb.catchMs - reb.t0) * (length === 0 ? 0 : atTouch / length);
    return { points, length };
  }

  // The bounces of a run across which the ball changes hand: where the man's drawn path turns `crossoverDegrees` or more, by his heading between points `turnMinFeet` apart.
  function getCrosses(run) {
    if (run.crosses !== undefined) { return run.crosses; }
    run.crosses = [];
    let last = null, heading = null;
    for (let ms = run.from; ms <= run.to; ms += DRIBBLE.turnStepMs) {
      const man = sampleAt(ms, false).players.find(function (player) { return player.id === run.id; });
      if (man === undefined || (last !== null && Math.hypot(man.x - last.x, man.y - last.y) < DRIBBLE.turnMinFeet)) { continue; }
      if (last !== null) {
        const next = Math.atan2(man.y - last.y, man.x - last.x);
        const turn = heading === null ? 0 : Math.abs(Math.atan2(Math.sin(next - heading), Math.cos(next - heading))) * 180 / Math.PI;
        const cycle = Math.floor((ms - run.from) / DRIBBLE.periodMs);
        if (turn >= DRIBBLE.crossoverDegrees && cycle < Math.floor((run.to - run.from) / DRIBBLE.periodMs) && !run.crosses.includes(cycle)) { run.crosses.push(cycle); }
        heading = next;
      }
      last = man;
    }
    return run.crosses;
  }

  // The hand he has the ball in when he is not dribbling: the one his last run ended in, for as long as he holds the ball; else the right.
  function getHandAfter(id, ms) {
    const last = dribbles.filter(function (r) { return r.to <= ms + 1e-6; }).pop();
    if (last === undefined || last.id !== id) { return 1; }
    if (last.heldUntil === undefined) {
      // He keeps the hand for as long as he keeps the ball: to the last key (from the run's end on) that still has it in his hands.
      let j = keys.findIndex(function (key) { return key.ms >= last.to - 1e-6; });
      last.heldUntil = last.to;
      while (j < keys.length && keys[j].flight !== true && holderOf(keys[j].frame) === id) { last.heldUntil = keys[j].ms; j += 1; }
    }
    return ms > last.heldUntil + 1e-6 ? 1 : getCrosses(last).length % 2 === 0 ? 1 : -1;
  }

  // The bounce of a dribble at a court time: `drop` (0 in the hand, 1 on the floor; it falls and comes back by gravity, so it is slow at the top) and `side` (1 the right hand, -1 the left, sweeping across the bounce where the hand changes).
  function getDribble(id, ms) {
    const run = dribbles.find(function (r) { return r.id === id && ms >= r.from && ms <= r.to; });
    if (run === undefined) { return getHandAfter(id, ms) === 1 ? {} : { side: getHandAfter(id, ms) }; }
    const t = (ms - run.from) / DRIBBLE.periodMs, cycle = Math.floor(t), phase = t - cycle, q = 1 - Math.abs(2 * phase - 1);
    const edge = smooth((ms - run.from) / DRIBBLE.edgeMs) * smooth((run.to - ms) / DRIBBLE.edgeMs);
    const crosses = getCrosses(run), base = crosses.filter(function (c) { return c < cycle; }).length % 2 === 0 ? 1 : -1;
    return { drop: q * q * edge, side: crosses.includes(cycle) ? base * (1 - 2 * smooth(phase)) : base };
  }

  // `height` of the ball (0 the floor, 1 the rim, as a share of the rim's lift in the half court, config COURT3_SHOT_FLIGHT): a shot's flight rises from his hand over an arc to the rim, and the ball
  // drops from the rim to the floor after it; `handShare` (1 held, 0 free) fades the hand's offset out during the flight. Both are for the picture only.
  // A dunk's flight: the ball stays in the dunker's hands over his head while he goes up to the ring (`carryShare` of the flight), then is put down into the ring's entry point.
  function getDunkBall(b, ms, share, players) {
    const plan = getPlan(b), end = b.made === true ? plan.flightAt(1) : b.rebWin !== undefined ? getMissStart(plan) : plan.afterAt(0), entry = toRecord(b.frame.ball, end), entryHeight = end.w;
    // A fouled dunker is shoved while he holds it: the ball goes with him. An alley-oop's ball is taken overhead (the lob meets his raised hands), so there is no raise left to do at his release.
    const man = addDunkStep(addStagger(players, ms), ms).find(function (player) { return player.id === b.shot.actor; });
    const lift = liftOf(b.shot.actor, ms), handFeet = -COURT3_BALL.hand.y, rise = DUNK.overheadFeet;
    const put = smooth((share - DUNK.carryShare) / (1 - DUNK.carryShare)), raise = (alleys.some(function (entry) { return entry.flight === b; }) ? 1 : smooth(share / DUNK.raiseShare)) * rise;
    // Near the ring the ball is over it (never under it and up through it): at least `clearShare` of the rim's height above the ring's plane.
    const near = Math.hypot(man.x - entry.x, man.y - entry.y) < COURT3_RAISED_HOOP.rimRx + DUNK.clearFeet;
    const carried = Math.max(lift + handFeet + raise, near ? (entryHeight + DUNK.clearShare) * COURT3_RAISED_HOOP.lift : 0);
    return { x: man.x + (entry.x - man.x) * put, y: man.y + (entry.y - man.y) * put, height: (carried + (entryHeight * COURT3_RAISED_HOOP.lift - carried) * put * put * put) / COURT3_RAISED_HOOP.lift, up: (carried - lift - handFeet) * (1 - put), handShare: 1 - put };
  }

  // An alley-oop's lob: in the passer's hand until `start`, then in the air to the catcher's hand at his release (one pass over the whole wait).
  function getAlleyBall(alley, ms, players) {
    const begin = { ...alley.from, ms: alley.start }, end = { ...alley.to, passKind: "lob", alleyLob: true };
    const share = Math.min(1, Math.max(0, (ms - alley.start) / Math.max(1, end.ms - alley.start))), ball = sampleBall(begin, end, share, players), startHeight = sampleBall(begin, end, 0, players).height;
    // It arrives where the dunk has it the moment he lets go (over his head, above the ring when he is under it): the two balls are blended over the lob, and the lob arcs `lobArc` over that line so it is still coming down when he takes it (a flat ball hovered).
    const dunk = getDunkBall(alley.flight, alley.to.ms, 0, players), mix = smooth(share);
    ball.x += (dunk.x - ball.x) * mix;
    ball.y += (dunk.y - ball.y) * mix;
    ball.height = startHeight + (dunk.height - startHeight) * mix + DUNK.lobArc * 4 * share * (1 - share);
    ball.up = dunk.up * mix;
    ball.handShare = ball.handShare + (dunk.handShare - ball.handShare) * mix;
    return ball;
  }

  function sampleBall(a, b, share, players) {
    if (a.frame.ball === null || b.frame.ball === null) {
      return b.frame.ball;
    }
    if (b.alleyLob !== true && alleys.length > 0) {
      const at = a.ms + share * (b.ms - a.ms), alley = alleys.find(function (entry) { return at > entry.from.ms && at <= entry.to.ms; });
      if (alley !== undefined) { return getAlleyBall(alley, at, players); }
    }
    // A dunk, made or missed, is carried to the ring in his hands; a miss goes on from there as any rebound does.
    if (b.flight === true && b.shot.dunk === true && b.start !== null && b.start !== undefined) {
      return getDunkBall(b, a.ms + share * (b.ms - a.ms), share, players);
    }
    // A rebound after a miss is one move from the rim to the man (also over frames that still show the shooter holding it, as after a free throw).
    const win = b.flight === true ? b.rebWin : b.reb;
    if (win !== undefined && a.ms >= win.t0 - 1e-6) {
      return getReboundBall(win, a.ms + share * (b.ms - a.ms), players);
    }
    // A blocked shot is swatted away and a steal on the ball knocks it out (ballPlays.js).
    const total = b.ms - a.ms, elapsed = share * total;
    if (a.block !== undefined && total > 0) {
      return getBlockBall(a.frame.ball, b.frame.ball, liftOf(a.block.actor, a.ms + elapsed) / COURT3_RAISED_HOOP.lift, elapsed, total);
    }
    if (b.steal !== undefined && b.steal.cause === "stolen" && total > 0 && holderOf(a.frame) === b.steal.actor && holderOf(b.frame) === b.steal.stealerId) {
      return getStealBall(a.frame.ball, b.frame.ball, elapsed, total);
    }
    // A shot's flight and the drop after it are not a hold, even when a man (a shooter at the rim) stands on the ball's point.
    const holder = a.flight === true || b.flight === true ? null : holderOf(a.frame);
    if (holder !== null && holder === holderOf(b.frame)) {
      const hands = players.find(function (player) { return player.id === holder; });
      return { x: hands.x, y: hands.y, ...getDribble(holder, a.ms + share * (b.ms - a.ms)) };
    }
    const ball = { x: a.frame.ball.x + (b.frame.ball.x - a.frame.ball.x) * share, y: a.frame.ball.y + (b.frame.ball.y - a.frame.ball.y) * share };
    if (b.flight === true && b.start !== null && b.start !== undefined) {
      const plan = getPlan(b);
      const at = plan.flightAt(share);
      const spot = toRecord(b.frame.ball, at);
      ball.x = spot.x;
      ball.y = spot.y;
      ball.height = at.w + (liftOf(b.shot.actor, a.ms) / COURT3_RAISED_HOOP.lift) * (1 - smooth(Math.min(1, share / SHOT_JUMP.fadeShare)));
      ball.handShare = 1 - share;
    } else if (a.flight === true && a.start !== null && a.start !== undefined) {
      const elapsed = share * (b.ms - a.ms);
      const plan = getPlan(a);
      // The drop takes `dropMs`, or the whole segment when that is shorter (the ball is where the next frame has it when the segment ends).
      const drop = Math.min(FLIGHT.dropMs, Math.max(1, b.ms - a.ms));
      const loose = a.shot.free === true && a.landing === undefined;
      // A free throw that is not the last falls straight down from where it met the ring, and then goes to the mate.
      const meet = plan.hit !== null ? plan.hit : plan.touch;
      const fall = Math.min(1, elapsed / drop);
      const at = loose ? { u: meet.u, v: meet.v, w: Math.max(0, meet.w * (1 - fall * fall)) } : plan.afterAt(fall);
      const spot = toRecord(a.frame.ball, at);
      ball.x = spot.x;
      ball.y = spot.y;
      ball.height = at.w;
      if ((a.made === true || loose) && elapsed > drop) {
        // A made shot has fallen to the floor under the ring: from there the ball goes on to where the next frame has it.
        const left = Math.max(1, b.ms - a.ms - drop);
        const time = Math.min(1, (elapsed - drop) / left);
        // A free throw's ball does not slide on the floor: it bounces toward the mate, slowing as it goes (`FREE_THROW.hops` hops, each lower), and rises into his hands at the end.
        const along = a.shot.free === true ? 1 - (1 - time) * (1 - time) : time;
        ball.x = spot.x + (b.frame.ball.x - spot.x) * along;
        ball.y = spot.y + (b.frame.ball.y - spot.y) * along;
        if (a.shot.free === true) {
          const hop = Math.abs(Math.sin(Math.PI * FREE_THROW.hops * time)) * FREE_THROW.hopHeight * (1 - time);
          ball.height = at.w + hop + (FLIGHT.releaseHeight - at.w - hop) * smooth((time - 0.7) / 0.3);
          ball.handShare = smooth((time - 0.7) / 0.3);
        }
      }
    } else {
      // A pass flies at the height of the hands from one hand to the other, the hand's sideways offset kept all the
      // way so the path is one straight line from hand to hand. A loose ball that a man picks up (a rebound,
      // a block) bounces and rolls to him (ballPlays.js).
      const run = (holder === null || a.afterBlock === true) && a.frame.ball !== null ? getLooseRun(a) : null;
      const catcher = holderOf(b.frame);
      if (run !== null && run.catchKey !== null) {
        // It lies loose through several keys and a man picks it up at the last: one bounce and roll over all of them.
        const ms = a.ms + share * (b.ms - a.ms), end = run.catchKey, taker = holderOf(end.frame);
        Object.assign(ball, getLooseBall(a.frame.ball, end.frame.ball, Math.min(1, Math.max(0, (ms - run.since) / Math.max(1, end.ms - run.since))), FLIGHT.releaseHeight + liftOf(taker, ms) / COURT3_RAISED_HOOP.lift));
      } else if (catcher !== null && catcher !== holder && holder !== null) {
        ball.height = getPassHeight(b.passKind, share, liftOf(catcher, a.ms + share * (b.ms - a.ms)) / COURT3_RAISED_HOOP.lift);
        ball.handShare = 1;
        ball.spin = getPassSpin(share, b.ms - a.ms);
        // It leaves the hand he had it in and goes into the catcher's right hand, in one straight line.
        ball.side = getHandAfter(holder, a.ms) * (1 - share) + share;
      }
    }
    return ball;
  }

  // A ball that lies loose at key `a` and is then picked up: `since` is the first key that shows it at that spot (nobody holds it), `catchKey` the first key after the ones that keep it
  // there, when a man holds it then (else null).
  function getLooseRun(a) {
    if (a.looseRun === undefined) {
      const isLoose = function (key) { return key.afterBlock === true || holderOf(key.frame) === null; };
      const same = function (key) { return key.flight !== true && key.frame.ball !== null && key.frame.ball.x === a.frame.ball.x && key.frame.ball.y === a.frame.ball.y; };
      let i = keys.indexOf(a), j = i;
      a.looseRun = { since: a.ms, catchKey: null };
      while (i > 0 && same(keys[i - 1]) && isLoose(keys[i - 1])) { i -= 1; a.looseRun.since = keys[i].ms; }
      while (j + 1 < keys.length && same(keys[j + 1]) && isLoose(keys[j + 1])) { j += 1; }
      const next = keys[j + 1];
      if (next !== undefined && next.flight !== true && holderOf(next.frame) !== null) { a.looseRun.catchKey = next; }
    }
    return a.looseRun;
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

  function copy(frame, atRim) {
    return { players: frame.players.map(function (player) { return { ...player }; }), ball: frame.ball === null ? null : atRim === true ? { ...frame.ball, height: 1 } : { ...frame.ball } };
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

  // The hoop's motion: every shot that reaches the rim sets the net swinging and the ring dipping, by the kind of the path it was planned with; a made shot at the ball's arrival, a miss at the touch.
  // `hoopKicks`: { ms, net, ring } by court time, worked out once.
  let hoopKicks;
  function getHoopKicks() {
    if (hoopKicks === undefined) {
      hoopKicks = [];
      for (const key of keys) {
        if (key.flight !== true || key.shot === undefined || key.start === null || key.start === undefined) { continue; }
        const base = SHAKE.strength[getPlan(key).variant], power = key.shot.dunk === true ? { net: base.net * DUNK.net, ring: DUNK.ring } : base;
        // The touch time is worked out with the rebound's ball table, the first time the window is drawn.
        if (key.made !== true && key.rebWin !== undefined && key.rebWin.touchMs === undefined) { getReboundBall(key.rebWin, key.rebWin.t0, sampleAt(key.rebWin.t0).players); }
        hoopKicks.push({ ms: key.made === true || key.rebWin === undefined ? key.ms : key.rebWin.touchMs, net: power.net, ring: power.ring });
      }
    }
    return hoopKicks;
  }
  // How far the net and the ring are from rest at a court time (signed, 1 = the full swing): a damped swing after each kick.
  function getHoopShake(ms) {
    const shake = { net: 0, ring: 0 };
    for (const kick of getHoopKicks()) {
      const age = ms - kick.ms;
      if (age < 0) { continue; }
      if (age < SHAKE.netMs) { shake.net += kick.net * Math.sin(age * SHAKE.netOmega) * (1 - age / SHAKE.netMs) ** 2; }
      if (age < SHAKE.ringMs) { shake.ring += kick.ring * Math.sin(age * SHAKE.ringOmega) * (1 - age / SHAKE.ringMs) ** 2; }
    }
    return shake;
  }

  // The contact on the boards: who leans into whom is fixed once per rebound, at the rim (each boxer, the nearest man of the other side within `pairFeet`, once).
  function getPairs(entry) {
    if (entry.pairs !== undefined) { return entry.pairs; }
    const at = sampleAt(entry.from, false).players;
    const spot = function (id) { return at.find(function (player) { return player.id === id; }); };
    const taken = new Set();
    entry.pairs = [];
    entry.boxers.forEach(function (id) {
      const a = spot(id);
      const near = entry.others.filter(function (other) { return !taken.has(other) && spot(other) !== undefined; }).map(function (other) { return { other, gap: Math.hypot(spot(other).x - a.x, spot(other).y - a.y) }; }).sort(function (p, q) { return p.gap - q.gap; })[0];
      if (a !== undefined && near !== undefined && near.gap <= CONTACT.pairFeet) { taken.add(near.other); entry.pairs.push([id, near.other]); }
    });
    return entry.pairs;
  }
  // The men of each pair at a court time, leaning into each other and (with `pushes`) the weaker driven back; the lean stops at `contactGapFeet` and the drift where another man is within `shoveClearFeet`.
  function addContact(players, ms) {
    const entry = contacts.find(function (e) { return ms > e.from && ms < e.to; });
    if (entry === undefined) { return players; }
    const pulse = smooth((ms - entry.from) / CONTACT.rampMs) * smooth((entry.to - ms) / CONTACT.rampMs);
    const moved = new Map();
    for (const [idA, idB] of getPairs(entry)) {
      const a = players.find(function (p) { return p.id === idA; }), b = players.find(function (p) { return p.id === idB; });
      if (a === undefined || b === undefined) { continue; }
      const gap = Math.hypot(b.x - a.x, b.y - a.y);
      if (gap < 1e-6) { continue; }
      const d = { x: (b.x - a.x) / gap, y: (b.y - a.y) / gap };
      const lean = Math.min(CONTACT.leanFeet, Math.max(0, gap - CONTACT.contactGapFeet) / 2) * pulse;
      const pa = pushes === undefined ? undefined : pushes[idA], pb = pushes === undefined ? undefined : pushes[idB];
      const drift = pa === undefined || pb === undefined ? 0 : CONTACT.shoveFeet * pulse * (pa - pb) / (pa + pb);
      const next = function (p, sign) { return { x: p.x + d.x * (sign * lean + drift), y: p.y + d.y * (sign * lean + drift) }; };
      let na = next(a, 1), nb = next(b, -1);
      const crowded = players.some(function (o) { return o.id !== idA && o.id !== idB && (Math.hypot(o.x - na.x, o.y - na.y) < CONTACT.shoveClearFeet || Math.hypot(o.x - nb.x, o.y - nb.y) < CONTACT.shoveClearFeet); });
      if (crowded && drift !== 0) { const still = function (p, sign) { return { x: p.x + d.x * sign * lean, y: p.y + d.y * sign * lean }; }; na = still(a, 1); nb = still(b, -1); }
      moved.set(idA, na);
      moved.set(idB, nb);
    }
    return moved.size === 0 ? players : players.map(function (player) { return moved.has(player.id) ? { ...player, ...moved.get(player.id) } : player; });
  }

  // A dunker who stands under the ring goes up in front of it, not through the net: while he jumps he is `standFeet` from the ring's middle, in front of the board, and
  // comes back to the place the engine has him as he lands.
  function addDunkStep(players, ms) {
    const entry = dunkers.find(function (d) { return ms >= d.step && ms <= d.to + DUNK.settleMs && d.home !== undefined && d.rim !== null; });
    if (entry === undefined) { return players; }
    if (entry.offset === undefined) {
      const dir = entry.rim.x < COURT3_LENGTH_FEET / 2 ? 1 : -1;
      const front = (entry.home.x - entry.rim.x) * dir, side = entry.home.y - entry.rim.y, away = Math.hypot(front, side);
      const angle = away < 0.3 ? 0 : Math.max(-1.4, Math.min(1.4, Math.atan2(side, front)));
      entry.offset = away >= DUNK.standFeet ? { x: 0, y: 0 } : { x: (DUNK.standFeet * Math.cos(angle) - front) * dir, y: DUNK.standFeet * Math.sin(angle) - side };
    }
    const pulse = ms <= entry.arrive ? smooth((ms - entry.step) / Math.max(1, entry.arrive - entry.step)) : ms <= entry.to ? 1 : 1 - smooth((ms - entry.to) / DUNK.settleMs);
    return entry.offset.x === 0 && entry.offset.y === 0 ? players : players.map(function (p) { return p.id === entry.id ? { ...p, x: p.x + entry.offset.x * pulse, y: p.y + entry.offset.y * pulse } : p; });
  }

  // The shooter driven away from the man who fouled him: up, held and back (smooth, so nobody jumps); it is left out where another man stands in the way (decided once, at the release).
  function addStagger(players, ms) {
    const entry = staggers.find(function (e) { return ms > e.from && ms < e.to; });
    if (entry === undefined) { return players; }
    const age = ms - entry.from, rise = FOUL_SHOW.riseMs, hold = FOUL_SHOW.holdMs;
    const pulse = age < rise ? smooth(age / rise) : age < rise + hold ? 1 : smooth(1 - (age - rise - hold) / FOUL_SHOW.fallMs);
    // The decision samples the record, and a sample takes a ball that may ask for this man's place again: that asking gets him where he is (no shove).
    if (entry.feet === undefined && entry.deciding === true) { return players; }
    if (entry.feet === undefined) {
      entry.deciding = true;
      const start = sampleAt(entry.from).players, a = start.find(function (p) { return p.id === entry.id; }), b = start.find(function (p) { return p.id === entry.by; });
      const gap = a === undefined || b === undefined ? 0 : Math.hypot(a.x - b.x, a.y - b.y);
      entry.feet = gap < 1e-6 ? 0 : FOUL_SHOW.feet;
      entry.dir = gap < 1e-6 ? { x: 0, y: 0 } : { x: (a.x - b.x) / gap, y: (a.y - b.y) / gap };
      const to = gap < 1e-6 ? a : { x: a.x + entry.dir.x * entry.feet, y: a.y + entry.dir.y * entry.feet };
      // Not where he is already running fast (a drive to the rim): the shove would take him over his top speed.
      let fastest = 0, last = a;
      for (let t = entry.from + FOUL_SHOW.stepMs; t <= entry.to; t += FOUL_SHOW.stepMs) {
        const now = sampleAt(t).players.find(function (p) { return p.id === entry.id; });
        if (last !== undefined && now !== undefined) { fastest = Math.max(fastest, Math.hypot(now.x - last.x, now.y - last.y) / (FOUL_SHOW.stepMs / 1000)); }
        last = now;
      }
      if (fastest > FOUL_SHOW.maxSpeed) { entry.feet = 0; }
      if (a !== undefined && start.some(function (o) { return o.id !== entry.id && o.id !== entry.by && Math.hypot(o.x - to.x, o.y - to.y) < FOUL_SHOW.clearFeet; })) { entry.feet = 0; }
      // Not behind the backboard (a man under the ring is not shoved through the glass).
      if ((to.x - entry.rim.x) * (entry.rim.x < COURT3_LENGTH_FEET / 2 ? 1 : -1) < -JUMP.glassFeet) { entry.feet = 0; }
      entry.deciding = false;
    }
    return entry.feet === 0 ? players : players.map(function (p) { return p.id === entry.id ? { ...p, x: p.x + entry.dir.x * entry.feet * pulse, y: p.y + entry.dir.y * entry.feet * pulse } : p; });
  }

  // The sample with the men's lift (a jump) added: `lift` in picture feet on the figures that are off the floor.
  function sample(ms) {
    const result = sampleAt(ms);
    result.players = addDunkStep(addStagger(addContact(result.players, ms), ms), ms).map(function (p) { return dunkers.some(function (d) { return d.id === p.id && ms >= d.from && ms <= d.to; }) ? { ...p, dunking: true } : p; });
    const signal = signals.find(function (e) { return ms >= e.from && ms <= e.to; });
    if (signal !== undefined) {
      if (signal.spot === undefined) { const a = sampleAt(signal.at).players.find(function (p) { return p.id === signal.id; }); signal.spot = a === undefined ? null : { x: a.x, y: a.y }; }
      if (signal.spot !== null) { result.signal = { pose: FOUL_SHOW.signalPose, x: signal.spot.x, y: signal.spot.y }; }
    }
    result.hoop = getHoopShake(ms);
    if (jumps.length > 0 || stances.length > 0) {
      result.players = result.players.map(function (player) {
        const lift = liftOf(player.id, ms), stance = stances.find(function (entry) { return entry.id === player.id && ms >= entry.from && ms <= entry.to; });
        return lift > 0 || stance !== undefined ? { ...player, ...(lift > 0 ? { lift } : {}), ...(stance === undefined ? {} : { pose: stance.pose }) } : player;
      });
    }
    return result;
  }

  return { duration: keys.length === 0 ? 0 : keys[keys.length - 1].ms, keys, sample, getMarks, getEvents: function () { return record.events; } };
}
