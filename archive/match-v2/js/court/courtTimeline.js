import { toPictureY } from "../view/diagram.js";
import { HOOP_Y_FEET } from "../../data/match/diagramConfig.js";
import { zones } from "../../data/match/zones.js";
import { COURT_LENGTH_FEET, COURT_FULL_MIN_Y_FEET, COURT_BALL, COURT_MOTION, COURT_WHISTLE, COURT_FREE_THROW, COURT_MOVE, COURT_TIP, COURT_CAMERA, COURT_MOVE_SECONDS, COURT_ONE_WAY, COURT_TURN, COURT_TRANSITION_GLIDE_MS, COURT_PHASE_STEP_MILLISECONDS, COURT_TRANSITION_STEP_MILLISECONDS, COURT_STOPPAGE_STEP_MILLISECONDS, COURT_HOOP, COURT_BENCH } from "../../data/match/courtViewConfig.js";
import {
  placeFreeThrow, placeHuddle, applySubstitution, createBenchEntries, getRefereePlaces, spreadFigures, getDefenderPlace, mirrorEntries, sideBox, makeTipFrame, placeTip,
  getNativePoints, isTurnedAround, HALF_VIEWBOX, HALF_VIEWBOX_FAR, FULL_VIEWBOX, TIP_VIEWBOX, COURT_MIRROR_Y,
} from "./courtLayout.js";
import { playEvent, getMotionMs, isMoveEvent } from "./courtMotion.js";
import { hashNumber, distance, unit, makeWalk, walkPlace, curve, getPassArc, flightAt } from "./courtPaths.js";

// The court model (Ola, 25 Dec: compute the motion, then draw it). Everything that moves on the court is worked out here, from the engine's events, as paths over one clock; the
// screen only asks where each figure and the ball is at a time t (courtSample.js). Nothing here touches a page, so the whole game can be checked in Node.
//
// A timeline is a list of scenes, one after the other on the clock. A scene is one picture of the court (an engine frame, which may serve a few events in a row), a jump ball, a
// timeout or a substitution. Each scene starts exactly where the one before ended (the state is carried here, not in a running animation), so nothing is restarted from a half-
// finished motion. A figure has walks (a path in time) and effects (a jump, a shake, a lunge, drawn on top of the walk); the ball has pieces (held by a figure, a flight, at rest).
// A ball that is held is wherever its holder is at that moment, so it cannot be left behind or be passed to the man who holds it.

const OFFSET = { x: COURT_BALL.offsetXFeet, y: COURT_BALL.offsetYFeet };
const key = (id) => String(id);

export function createTimeline() {
  return {
    scenes: [],
    endT: 0,
    figures: new Map(),
    ball: { pieces: [] },
    camera: [],
    turns: [],
    state: { places: undefined, ball: undefined, offenseKey: undefined, benchMirrored: true, lastNative: undefined, lastWasPlay: false, lastFrame: undefined, court: [], cameraTarget: undefined, cameraFull: false, cameraNow: undefined, built: 0 },
    sceneOfEvent: new Map(),
  };
}

function figureOf(tl, id) {
  let figure = tl.figures.get(id);
  if (figure === undefined) {
    figure = { walks: [], effects: [], start: undefined };
    tl.figures.set(id, figure);
  }
  return figure;
}

// Where a figure is at a time, from what is committed (walks of the scenes before). Used while a scene is built, to aim a pass at where the receiver will be.
const side0 = (handler, from) => (from.x >= handler.x ? 1 : -1);

export function figurePlace(tl, id, time) {
  const figure = tl.figures.get(key(id));
  if (figure === undefined) {
    return undefined;
  }
  const walks = figure.walks;
  let low = 0;
  let high = walks.length - 1;
  let found = -1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (walks[mid].t0 <= time) {
      found = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  if (found < 0) {
    return figure.start;
  }
  return walkPlace(walks[found], time);
}

// The ball at a time (committed pieces).
export function ballPlace(tl, time) {
  const pieces = tl.ball.pieces;
  let low = 0;
  let high = pieces.length - 1;
  let found = -1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (pieces[mid].t0 <= time) {
      found = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  if (found < 0) {
    return undefined;
  }
  return ballOfPiece(tl, pieces[found], time);
}

// Where the ball sits on its holder. When the court turns, the ball in his hands is seen on the other side of him until the turn is over, then it swings round to its usual side.
function heldOffset(piece, time) {
  if (piece.flip === undefined || time >= piece.flip.until + piece.flip.blend) {
    return OFFSET;
  }
  if (time <= piece.flip.until) {
    return { x: -OFFSET.x, y: -OFFSET.y };
  }
  const u = (time - piece.flip.until) / piece.flip.blend;
  return { x: -OFFSET.x + 2 * OFFSET.x * u, y: -OFFSET.y + 2 * OFFSET.y * u };
}

export function ballOfPiece(tl, piece, time) {
  if (piece.kind === "held") {
    const holder = figurePlace(tl, piece.id, time);
    const bounce = piece.bounce ? 1 + 0.3 * Math.abs(Math.sin(Math.min(1, Math.max(0, (time - piece.t0) / (piece.t1 - piece.t0 || 1))) * Math.PI * 4)) : 1;
    const off = heldOffset(piece, time);
    return holder === undefined ? undefined : { x: holder.x + off.x, y: holder.y + off.y, scale: bounce };
  }
  if (piece.kind === "rest") {
    return { x: piece.at.x, y: piece.at.y, scale: piece.scale || 1 };
  }
  const u = Math.min(1, Math.max(0, (time - piece.t0) / (piece.t1 - piece.t0 || 1)));
  return piece.f(u);
}

function hoopPlace(mirrored, flip) {
  const lift = COURT_HOOP.lift[COURT_HOOP.design] || 0;
  return { x: 0, y: mirrored ? COURT_MIRROR_Y - toPictureY(HOOP_Y_FEET) - lift : toPictureY(HOOP_Y_FEET) + lift, flip };
}

// Builds one scene and adds it to the timeline. spec: { kind: "picture" | "tip" | "timeout" | "substitution", index (the last event of the scene), events (the events that share the picture,
// the last one is the main one), nextEvent, frame (a picture), tip ({ winnerId, loserId, ids, event }), stoppage ({ type, team, outId, inId, key }), context }.
// context: { sideOf(id), rosters: { home: [ids], away: [ids] }, coaches: { home, away }, referees: [persons], kits }.
export function addScene(tl, spec) {
  const state = tl.state;
  const context = spec.context;
  const T0 = tl.endT;
  const tip = spec.kind === "tip" ? spec.tip : undefined;
  const stoppage = spec.kind === "timeout" || spec.kind === "substitution" ? spec.stoppage : undefined;
  const events = spec.events || [];
  const event = tip !== undefined ? spec.tip.event : stoppage !== undefined ? undefined : events[events.length - 1];
  const first = state.places === undefined;
  const frame = tip !== undefined ? makeTipFrame({ sideOf: context.sideOf, tip }) : stoppage !== undefined || spec.frame === undefined ? state.lastFrame : spec.frame;
  if (frame === undefined) {
    return undefined;
  }
  const playFull = frame.furthest !== undefined && frame.furthest > COURT_FULL_MIN_Y_FEET;
  const offenseKey = context.sideOf(frame.ball);
  const defenseKey = offenseKey === "home" ? "away" : "home";
  const mirrored = tip === undefined && (COURT_ONE_WAY || offenseKey === "away");
  // A timeout or a substitution is always shown from the full court (Ola, 25 Dec): both benches and the huddle are in view, and the banner says what happened.
  const full = playFull || stoppage !== undefined;
  const nativeNow = getNativePoints(frame);
  const turnStarts = COURT_TURN && COURT_ONE_WAY && spec.kind === "picture" && state.lastWasPlay === true && state.lastNative !== undefined && isTurnedAround(state.lastNative, nativeNow);
  if (turnStarts) {
    state.benchMirrored = !state.benchMirrored;
  }
  const benchMirrored = state.benchMirrored;
  // Where everyone starts: where the scene before left them (turned half a circle when the court turns: the new picture is the old one seen from the other basket).
  const startOf = new Map();
  if (!first) {
    for (const [id, place] of state.places) {
      if (turnStarts) {
        startOf.set(id, id.startsWith("referee-") ? { x: place.x, y: COURT_MIRROR_Y - place.y } : { x: -place.x, y: COURT_MIRROR_Y - place.y });
      } else {
        startOf.set(id, place);
      }
    }
  }
  const instant = state.offenseKey !== offenseKey;

  // ---- the places of everyone in this scene ----
  let entries;
  let freeThrow = false;
  let holderPoint;
  const offensePoints = frame.positions !== undefined ? frame.positions : Object.fromEntries(Object.entries(frame.zones).map(([id, zoneId]) => [id, [zones[zoneId].x, zones[zoneId].y]]));
  if (stoppage !== undefined) {
    // A timeout or a substitution: everyone stays where he was, only the ones it is about move.
    entries = state.court.map((entry) => ({ id: entry.id, place: state.places.get(key(entry.id)), defense: entry.defense }));
    for (const referee of context.referees || []) {
      entries.push({ id: "referee-" + referee.id, place: state.places.get("referee-" + referee.id), defense: true, referee, fixed: true });
    }
    if (stoppage.type === "timeout") {
      // Both teams take the break: each five huddles at its own bench (Ola).
      placeHuddle(entries, "home", offenseKey, benchMirrored);
      placeHuddle(entries, "away", offenseKey, benchMirrored);
    } else {
      applySubstitution(entries, stoppage);
    }
  } else {
    entries = [];
    for (const defender of frame.defenders) {
      entries.push({ id: defender[0], place: getDefenderPlace(frame, defender), defense: true });
    }
    for (const [id, [x, y]] of Object.entries(offensePoints)) {
      entries.push({ id, place: { x, y: toPictureY(y) }, defense: false });
    }
    freeThrow = tip === undefined && event !== undefined && event.type === "freeThrows" && entries.some((entry) => key(entry.id) === key(event.playerId));
    holderPoint = tip !== undefined ? [0, COURT_TIP.centerY] : freeThrow ? COURT_FREE_THROW.shooter : offensePoints[frame.ball];
    const refSpots = getRefereePlaces(holderPoint, full ? COURT_LENGTH_FEET : 38, (benchMirrored ? 1 : -1) * (mirrored ? -1 : 1)).map((place) => ({ x: place.x, y: toPictureY(place.y) }));
    const refs = context.referees || [];
    // The referees keep to the side away from the benches; each takes the spot that is the shortest way from where he stood (the order along the court is kept after a half turn).
    const seenRefs = refs.map((person) => {
      const seen = state.places === undefined ? undefined : state.places.get("referee-" + person.id);
      if (seen === undefined) {
        return undefined;
      }
      return turnStarts ? { x: -seen.x, y: COURT_MIRROR_Y - seen.y } : { x: seen.x, y: seen.y };
    });
    let order = refs.map((person, index) => index);
    if (refs.length === 3 && refSpots.length === 3 && seenRefs.every((seen) => seen !== undefined)) {
      const drawn = refSpots.map((spot) => (mirrored ? { x: -spot.x, y: COURT_MIRROR_Y - spot.y } : spot));
      let best = Infinity;
      if (turnStarts) {
        const bySeen = [0, 1, 2].sort((a, b) => seenRefs[a].y - seenRefs[b].y);
        const bySpot = [0, 1, 2].sort((a, b) => drawn[a].y - drawn[b].y);
        order = [0, 1, 2];
        bySeen.forEach((person, rank) => { order[person] = bySpot[rank]; });
        best = -Infinity;
      }
      for (const permutation of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) {
        const total = permutation.reduce((sum, spot, index) => sum + Math.hypot(seenRefs[index].x - drawn[spot].x, seenRefs[index].y - drawn[spot].y), 0);
        if (total < best - 0.01) {
          best = total;
          order = permutation;
        }
      }
    }
    refs.forEach((person, index) => {
      entries.push({ id: "referee-" + person.id, place: refSpots[order[index]], defense: true, referee: person, fixed: true });
    });
    if (freeThrow) {
      placeFreeThrow(entries, event.playerId);
    }
    if (tip !== undefined) {
      placeTip(entries, tip);
    }
    if (!freeThrow && tip === undefined) {
      spreadFigures(entries);
    }
    if (mirrored) {
      mirrorEntries(entries);
    }
  }
  const onCourt = new Set(entries.filter((entry) => entry.referee === undefined).map((entry) => key(entry.id)));
  const benchEntries = createBenchEntries(context, onCourt);
  if (benchMirrored) {
    mirrorEntries(benchEntries);
  }
  entries.push(...benchEntries);
  const target = new Map(entries.map((entry) => [key(entry.id), entry.place]));
  if (first) {
    for (const [id, place] of target) {
      startOf.set(id, place);
    }
  }
  for (const [id, place] of target) {
    if (!startOf.has(id)) {
      startOf.set(id, place);
    }
  }

  // ---- the clock of this scene ----
  const delay = turnStarts ? COURT_CAMERA.turnHoldMs + COURT_CAMERA.turnMs + COURT_CAMERA.afterTurnMs : 0;
  const S = T0 + delay;
  const glideMs = full && stoppage === undefined ? COURT_TRANSITION_GLIDE_MS : COURT_MOVE_SECONDS * 1000;
  const easing = full && stoppage === undefined ? "linear" : "inOut";
  const walks = new Map();
  const effects = [];
  const pieces = [];
  let ends = S;
  const noteEnd = (time) => {
    ends = Math.max(ends, time);
  };
  const setWalk = (id, points, ms, startTime = S, wait = 0, how = "inOut") => {
    const walk = makeWalk(points, startTime, ms, how, wait);
    walks.set(key(id), walk);
    noteEnd(walk.t1);
    return walk;
  };
  // Everyone walks on to his place in the picture.
  for (const [id, place] of target) {
    const from = startOf.get(id);
    if (distance(from, place) > 0.001) {
      if (id.startsWith("referee-") && turnStarts) {
        // A referee does not turn with the court: he is out of sight while it turns, then runs on from where he stood (the court turned end for end).
        setWalk(id, [from, place], glideMs, S);
      } else {
        setWalk(id, [from, place], glideMs, S, 0, easing);
      }
    }
  }
  const was = (id) => (instant || tip !== undefined || stoppage !== undefined || id === undefined || id === null ? undefined : startOf.get(key(id)));
  const now = (id) => (id === undefined || id === null ? undefined : target.get(key(id)));
  const moved = (id) => was(id) !== undefined && now(id) !== undefined && distance(was(id), now(id)) >= COURT_MOVE.minMoveFeet;
  const walkEndOf = (id) => (walks.has(key(id)) ? walks.get(key(id)).t1 : S);
  // Where a figure is at a time in this scene (its walk here, or where it stands).
  const placeAt = (id, time) => {
    const walk = walks.get(key(id));
    if (walk !== undefined) {
      return walkPlace(walk, time);
    }
    return target.get(key(id)) || startOf.get(key(id));
  };
  const follow = (id, ms, wait) => {
    if (moved(id)) {
      setWalk(id, [was(id), now(id)], ms, S, wait);
    }
  };
  const effect = (id, type, startTime, ms, data) => {
    const item = { id: key(id), type, t0: startTime, t1: startTime + ms, ...data };
    effects.push(item);
    noteEnd(item.t1);
    return item;
  };
  const jump = (id, feet, startTime = S) => {
    if (target.has(key(id))) {
      effect(id, "jump", startTime, COURT_MOTION.jumpMs, { feet });
    }
  };

  // ---- the ball ----
  const ballId = freeThrow ? event.playerId
    : event !== undefined && event.type === "rebound" && tip === undefined && stoppage === undefined && entries.some((entry) => key(entry.id) === key(event.playerId)) ? event.playerId
    : event !== undefined && event.type === "turnover" && event.stealerId !== undefined && event.stealerId !== null && tip === undefined && stoppage === undefined && entries.some((entry) => key(entry.id) === key(event.stealerId)) ? event.stealerId
    : stoppage !== undefined && stoppage.type === "substitution" && key(stoppage.outId) === key(frame.ball) ? stoppage.inId
    : frame.ball;
  // The ball as the scene before left it (a turn mirrors a ball that lies somewhere: x to -x, y to the mirror).
  const carryState = state.ball;
  const mapPoint = (point) => (turnStarts ? { x: -point.x, y: COURT_MIRROR_Y - point.y } : { x: point.x, y: point.y });
  const carryPiece = (t0, t1) => {
    if (carryState !== undefined && carryState.id !== undefined) {
      return { kind: "held", id: key(carryState.id), t0, t1, bounce: false, flip: turnStarts ? { until: T0 + COURT_CAMERA.turnHoldMs + COURT_CAMERA.turnMs, blend: COURT_CAMERA.afterTurnMs } : undefined };
    }
    if (carryState !== undefined && carryState.at !== undefined) {
      const at = mapPoint(carryState.at);
      return { kind: "rest", at, t0, t1, scale: carryState.scale || 1 };
    }
    return undefined;
  };
  const ballNow = (time) => (first ? undefined : ballPlaceInScene(time));
  // The ball at a time, with this scene's pieces so far (they continue the committed ones).
  const pending = [];
  const T1Guess = Infinity;
  function ballPlaceInScene(time) {
    for (let index = pending.length - 1; index >= 0; index--) {
      if (pending[index].t0 <= time) {
        return pieceBall(pending[index], time);
      }
    }
    const carried = carryPiece(T0, T1Guess);
    return carried === undefined ? ballPlace(tl, time) : pieceBall(carried, time);
  }
  function pieceBall(piece, time) {
    if (piece.kind === "held") {
      const holder = placeAt(piece.id, time);
      const off = heldOffset(piece, time);
      const bounce = piece.bounce ? 1 + 0.3 * Math.abs(Math.sin(Math.min(1, Math.max(0, (time - piece.t0) / (piece.t1 - piece.t0 || 1))) * Math.PI * 4)) : 1;
      return { x: holder.x + off.x, y: holder.y + off.y, scale: bounce };
    }
    return ballOfPiece(tl, piece, time);
  }
  const addPiece = (piece) => {
    pending.push(piece);
    noteEnd(piece.t1);
    return piece;
  };
  const held = (id, t0, t1, bounce = false) => addPiece({ kind: "held", id: key(id), t0, t1, bounce });
  const rest = (at, t0, t1, scale = 1) => addPiece({ kind: "rest", at: { x: at.x, y: at.y }, t0, t1, scale });
  const flight = (from, to, arcFeet, scale, t0, ms) => addPiece({ kind: "flight", t0, t1: t0 + ms, f: (u) => flightAt(from, to, arcFeet, scale, u) });
  // The place a figure holds the ball at when he is at a place.
  const withBall = (place) => ({ x: place.x + OFFSET.x, y: place.y + OFFSET.y });
  // A pass from where the ball is at a time to a figure: aimed at where he will be when the ball gets there, and then on with him.
  const throwTo = (receiverId, startTime, minMs = COURT_MOTION.passMs) => {
    const from = ballNow(startTime) || withBall(placeAt(receiverId, startTime));
    let ms = minMs;
    let meet = withBall(placeAt(receiverId, startTime + ms));
    for (let round = 0; round < 4; round++) {
      ms = Math.max(minMs, (distance(from, meet) / COURT_MOTION.passFeetPerSecond) * 1000);
      meet = withBall(placeAt(receiverId, startTime + ms));
    }
    const arc = getPassArc(from, meet);
    flight(from, meet, arc.arcFeet, arc.scale, startTime, ms);
    held(receiverId, startTime + ms, startTime + ms);
    return startTime + ms;
  };

  const expect = [];
  const motionEvent = event;
  const canMove = !instant && tip === undefined && stoppage === undefined;

  const hoop = hoopPlace(mirrored, mirrored ? -1 : 1);
  const flip = hoop.flip;
  const nextEvent = spec.nextEvent;
  const m = { tl, S, first, entries, target, walks, canMove, hoop, flip, nextEvent, carryState, tip, stoppage, now, was, moved, placeAt, walkEndOf, follow, setWalk, effect, jump, ballNow, addPiece, held, rest, flight, withBall, throwTo, carryPiece, pieceBall, expect, ballProgram: false };
  const doEvent = (ev, main) => playEvent(m, ev, main);
  if (tip !== undefined) {
    doEvent(spec.tip.event, true);
  } else if (stoppage === undefined) {
    doEvent(motionEvent, true);
    // The events that share this picture: their drives, cuts and screens are what moved the players since the last picture.
    for (const other of events) {
      if (other !== motionEvent && isMoveEvent(other)) {
        const before = new Set(walks.keys());
        const saved = new Map(walks);
        doEvent(other, false);
        // (The main event's moves win over the others'.)
        for (const id of before) {
          walks.set(id, saved.get(id));
        }
      }
    }
  }
  // The ball: another man has it than in the scene before and nothing threw it: it is passed to him.
  const lastBall = state.ball;
  if (!m.ballProgram && !first && tip === undefined && stoppage === undefined && !freeThrow && lastBall !== undefined && !(lastBall.id !== undefined && key(lastBall.id) === key(ballId))) {
    throwTo(ballId, S);
    m.ballProgram = true;
  }

  // ---- the length of the scene ----
  const motionMs = spec.kind === "picture" ? Math.max(
    motionEvent === undefined ? 0 : getMotionMs(motionEvent, nextEvent),
    ...events.filter((other) => other !== motionEvent && isMoveEvent(other)).map((other) => getMotionMs(other)),
  ) : 0;
  noteEnd(S + motionMs);
  const minMs = stoppage !== undefined ? COURT_STOPPAGE_STEP_MILLISECONDS : tip !== undefined ? COURT_TIP.ms + 300 : full ? COURT_TRANSITION_STEP_MILLISECONDS : COURT_PHASE_STEP_MILLISECONDS;
  const T1 = Math.max(ends, T0 + delay + Math.min(minMs, minMs), T0 + minMs);

  // ---- commit ----
  for (const [id, place] of startOf) {
    const figure = figureOf(tl, id);
    if (figure.start === undefined) {
      figure.start = place;
    }
  }
  // Every figure that is in the scene has a walk that starts at T0 (a hold at the start place during a turn); the committed walks keep the figure's path continuous from scene to scene.
  const newPlaces = new Map();
  for (const [id, place] of target) {
    const figure = figureOf(tl, id);
    const from = startOf.get(id);
    const walk = walks.get(id);
    // A figure stands at his start place from the scene's start until his walk begins (the turn, a waiting defender), so his place at any time is one lookup.
    const standUntil = walk === undefined ? T1 : Math.min(T1, walk.t0);
    if (standUntil > T0) {
      figure.walks.push({ t0: T0, t1: standUntil, points: [from, from], lengths: [0, 0], total: 0, easing: "linear", wait: 0 });
    }
    if (walk !== undefined) {
      figure.walks.push(walk);
      newPlaces.set(id, walkPlace(walk, walk.t1));
    } else {
      newPlaces.set(id, from);
    }
    if (walk === undefined && distance(from, place) > 0.001) {
      newPlaces.set(id, place);
    }
  }
  for (const item of effects) {
    if (item.id === "rim" || item.id === "whistle") {
      tl.scenesEffects = tl.scenesEffects || [];
      tl.scenesEffects.push(item);
    } else {
      figureOf(tl, item.id).effects.push(item);
    }
  }
  // The ball: the pieces of this scene, then held by its holder (or at rest where it ended).
  let at = T0;
  const sorted = pending.slice().sort((a, b) => a.t0 - b.t0 || a.t1 - b.t1);
  const committedBall = [];
  const startBall = first ? undefined : carryPiece(T0, T0);
  let lastEnd = T0;
  for (const piece of sorted) {
    if (piece.t0 > lastEnd + 0.5) {
      // A gap before this piece: the ball stays as it was (held by the same man, or at rest where it ended).
      committedBall.push(fillPiece(tl, committedBall, lastEnd, piece.t0, startBall, ballId, first));
    }
    committedBall.push(piece);
    lastEnd = Math.max(lastEnd, piece.t1);
  }
  if (committedBall.length === 0 || lastEnd < T1) {
    committedBall.push(fillPiece(tl, committedBall, lastEnd, T1, startBall, ballId, first, true));
  }
  void at;
  for (const piece of committedBall) {
    if (piece.t1 > piece.t0 || piece.kind !== "flight") {
      tl.ball.pieces.push(piece);
    }
  }
  const lastPiece = committedBall[committedBall.length - 1];
  state.ball = lastPiece.kind === "held" ? { id: lastPiece.id } : { at: lastPiece.at, scale: lastPiece.scale };

  // The camera: moves between the half court and the full court; the court turning first holds it back (Ola's rules of 24 Dec, as in the old court view).
  const wantBox = sideBox(tip !== undefined ? TIP_VIEWBOX : full ? FULL_VIEWBOX : mirrored ? HALF_VIEWBOX_FAR : HALF_VIEWBOX, benchMirrored);
  let cameraMs = COURT_CAMERA.moveMs;
  if (tip !== undefined && !first) {
    // The camera goes to the circle with the players, not ahead of them.
    let runEnd = S;
    for (const walk of walks.values()) {
      runEnd = Math.max(runEnd, walk.t1);
    }
    cameraMs = Math.max(cameraMs, runEnd - T0);
  }
  cameraStep(tl, wantBox, full, turnStarts, T0, benchMirrored, cameraMs);
  if (turnStarts) {
    tl.turns.push({ t0: T0 + COURT_CAMERA.turnHoldMs, t1: T0 + COURT_CAMERA.turnHoldMs + COURT_CAMERA.turnMs, tScene: T0, benchMirrored });
  }

  // The roles of everyone in the scene (who attacks, who sits on the bench) for the screen.
  const roles = new Map();
  for (const entry of entries) {
    roles.set(key(entry.id), { defense: entry.defense, bench: entry.bench === true, referee: entry.referee, teamKey: entry.teamKey, fixed: entry.fixed === true, kit: entry.kit, expression: entry.expression });
  }
  const scene = {
    number: tl.scenes.length,
    kind: spec.kind,
    index: spec.index,
    firstIndex: spec.firstIndex === undefined ? spec.index : spec.firstIndex,
    possession: event === undefined ? (state.lastPossession === undefined ? 0 : state.lastPossession) : event.possession,
    type: tip !== undefined ? "tip" : stoppage !== undefined ? stoppage.type : event === undefined ? "picture" : event.type,
    event,
    t0: T0,
    t1: T1,
    delay,
    turnStarts,
    full,
    mirrored,
    freeThrow,
    offenseKey,
    defenseKey,
    benchMirrored,
    frame,
    ballId: key(ballId),
    roles,
    places: newPlaces,
    expect,
    stoppage,
    hoop,
    effects: effects.filter((item) => item.id === "rim" || item.id === "whistle"),
  };
  tl.scenes.push(scene);
  tl.endT = T1;
  state.places = newPlaces;
  state.offenseKey = offenseKey;
  state.lastFrame = frame;
  state.lastNative = stoppage !== undefined || tip !== undefined ? state.lastNative : nativeNow;
  state.lastWasPlay = tip === undefined && stoppage === undefined;
  if (event !== undefined && event.possession !== undefined) {
    state.lastPossession = event.possession;
  }
  state.court = entries.filter((entry) => entry.referee === undefined && !entry.bench).map((entry) => ({ id: entry.id, defense: entry.defense }));
  if (spec.index !== undefined) {
    for (let index = scene.firstIndex; index <= spec.index; index++) {
      tl.sceneOfEvent.set(index, scene);
    }
  }
  return scene;
}

function fillPiece(tl, committed, t0, t1, startBall, ballId, first, last = false) {
  const previous = committed.length > 0 ? committed[committed.length - 1] : undefined;
  if (previous !== undefined && previous.kind === "held") {
    return { kind: "held", id: previous.id, t0, t1, bounce: false };
  }
  if (previous !== undefined && previous.kind === "rest") {
    return { kind: "rest", at: previous.at, t0, t1, scale: previous.scale };
  }
  if (previous !== undefined && previous.kind === "flight") {
    const end = previous.f(1);
    if (last) {
      return { kind: "held", id: key(ballId), t0, t1, bounce: false };
    }
    return { kind: "rest", at: { x: end.x, y: end.y }, t0, t1, scale: end.scale };
  }
  if (first || startBall === undefined) {
    return { kind: "held", id: key(ballId), t0, t1, bounce: false };
  }
  if (startBall !== undefined) {
    return { ...startBall, t0, t1 };
  }
  return { kind: "held", id: key(ballId), t0, t1, bounce: false };
}

// The camera is a list of moves of the picture's box: { t0, t1, from, to }. Coming in from the full court to the half court it waits for the players to arrive first; the court turning
// holds it back until the turn begins and sends it out to the full court, and after the turn it comes back in.
function cameraStep(tl, wantBox, full, turnStarts, T0, benchMirrored, moveMs = COURT_CAMERA.moveMs) {
  const state = tl.state;
  const toBox = (box) => box.split(" ").map(Number);
  const move = (box, isFull, extraWait, startT) => {
    if (state.cameraTarget === box) {
      return;
    }
    const coming = state.cameraFull === true && !isFull;
    const from = state.cameraNow === undefined ? toBox(box) : state.cameraNow;
    const t0 = startT + (coming ? COURT_CAMERA.waitMs : 0) + extraWait;
    state.cameraTarget = box;
    state.cameraFull = isFull;
    if (state.cameraNow === undefined) {
      state.cameraNow = toBox(box);
      tl.camera.push({ t0: 0, t1: 0, from: toBox(box), to: toBox(box) });
      return;
    }
    tl.camera.push({ t0, t1: t0 + moveMs, from, to: toBox(box) });
    state.cameraNow = toBox(box);
  };
  if (turnStarts) {
    move(sideBox(FULL_VIEWBOX, benchMirrored), true, COURT_CAMERA.turnHoldMs, T0);
    // After the turn (endTurn): back to the box the picture wants, which waits (coming in) for the players to reach their places.
    const turnEnd = T0 + COURT_CAMERA.turnHoldMs + COURT_CAMERA.turnMs;
    if (state.cameraTarget !== wantBox) {
      move(wantBox, full, 0, turnEnd);
    }
    return;
  }
  move(wantBox, full, 0, T0);
}
