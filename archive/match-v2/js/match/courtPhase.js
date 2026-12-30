import { zones } from "../../data/match/zones.js";
import { getRaceSeconds } from "./race.js";
import { COURT_LENGTH_FEET, COURT_PHASE_STEPS, COURT_INBOUND_SPOTS, COURT_INBOUND_QUICK_FEET, COURT_PRESS_GAP_FEET, COURT_TRANSITION_GAP_FEET, COURT_TRANSITION_HUSTLE_SHARE } from "../../data/match/courtViewConfig.js";

// The way into the set, for the court view only (Ola wants to see the whole possession). The engine calculates the transition race, the carry
// and the entry pass without positions on the way; this draws them from the calculation. It uses no random numbers and changes no result.
// The positions of the possession before ({ offense, defense }, in the feet of that possession's court) are turned around: the old defense is the new
// offense and stands where it stood, seen from the other basket (x -> -x, y -> length - y).

function turnAround(entry) {
  return { id: entry.id, x: -entry.x, y: COURT_LENGTH_FEET - entry.y };
}

function round(value) {
  return Math.round(value * 10) / 10;
}

// A frame of the court: positions of the offense by id, the defenders as [id, x, y, manId], who has the ball.
export function makeCourtFrame(ballId, offense, defenders) {
  const positions = {};
  let furthest = 0;
  for (const entry of offense) {
    positions[entry.id] = [round(entry.x), round(entry.y)];
    furthest = Math.max(furthest, entry.y);
  }
  for (const entry of defenders) {
    furthest = Math.max(furthest, entry.y);
  }
  return {
    ball: ballId,
    positions,
    defenders: defenders.map(function (entry) {
      return [entry.id, round(entry.x), round(entry.y), entry.manId];
    }),
    furthest: round(furthest),
  };
}

// The frames from the start towards the set: the start and the steps before the set itself (the set is the first frame the engine takes after it).
// context: { offense, defense, zoneOf, defenders, matchup, assignment }, from: the positions of the possession before, ballId: who carries.
// screen: { screenerId, receiverId } for the inbound set play (the screener goes to the receiver's defender), or undefined.
export function createCourtPhase(context, from, ballId, inbounderId, screen) {
  const startOffense = new Map(from.defense.map((entry) => [entry.id, turnAround(entry)]));
  const startDefense = new Map(from.offense.map((entry) => [entry.id, turnAround(entry)]));
  const movers = [];
  for (const id of context.offense.assignment) {
    const target = zones[context.zoneOf[id]];
    const start = startOffense.get(id) || { id, x: target.x, y: target.y };
    // The inbounder stands behind the baseline of his own basket with the ball until he passes it in.
    const inbounding = id === inbounderId;
    const here = inbounding ? { id, x: 0, y: COURT_LENGTH_FEET - 1 } : start;
    let end = inbounding ? here : { x: target.x, y: target.y };
    if (screen !== undefined && id === screen.screenerId) {
      // The set play: he goes to the man who guards the receiver and sets the screen on him.
      const guard = context.defenders.find((defender) => defender.manId === screen.receiverId);
      if (guard !== undefined) {
        end = { x: guard.x, y: guard.y + 1.5 };
      }
    }
    movers.push({ id, offense: true, player: context.offense.playersById[id], start: here, target: end, manId: null });
  }
  for (const defender of context.defenders) {
    const defending = context.matchup[defender.manId];
    const start = startDefense.get(defending.id) || { id: defending.id, x: defender.x, y: defender.y };
    movers.push({ id: defending.id, offense: false, player: defending, start, target: { x: defender.x, y: defender.y }, manId: defender.manId });
  }
  for (const mover of movers) {
    mover.seconds = getRaceSeconds(mover.player, Math.hypot(mover.target.x - mover.start.x, mover.target.y - mover.start.y), false);
  }
  const longest = Math.max(...movers.map((mover) => mover.seconds), 0.01);

  const frames = [];
  for (let step = 0; step < COURT_PHASE_STEPS; step++) {
    const time = (step / COURT_PHASE_STEPS) * longest;
    const placed = movers.map(function (mover) {
      const progress = mover.seconds <= 0 ? 1 : Math.min(1, time / mover.seconds);
      return { ...mover, x: mover.start.x + (mover.target.x - mover.start.x) * progress, y: mover.start.y + (mover.target.y - mover.start.y) * progress };
    });
    if (context.transition) {
      // The defenders chase: each runs to a spot goal-side of his man (further out than the man, the basket is at the high y), the gap from the engine's open feet.
      const byId = new Map(placed.map((mover) => [mover.id, mover]));
      for (const mover of placed) {
        if (mover.offense) {
          continue;
        }
        const man = byId.get(mover.manId);
        const gap = COURT_TRANSITION_GAP_FEET + ((context.bonusFeet && context.bonusFeet[mover.manId]) || 0);
        const guard = { x: man.x, y: Math.min(man.y + gap, COURT_LENGTH_FEET - 2) };
        const own = mover.seconds <= 0 ? 1 : Math.min(1, time / (mover.seconds * COURT_TRANSITION_HUSTLE_SHARE));
        mover.x = mover.start.x + (guard.x - mover.start.x) * own;
        mover.y = mover.start.y + (guard.y - mover.start.y) * own;
      }
    }
    frames.push(makeCourtFrame(ballId, placed.filter((mover) => mover.offense), placed.filter((mover) => !mover.offense)));
  }
  return frames;
}

// The inbound, drawn as it goes (Ola): the team spreads out in its own end around the inbounder (setup, the ball with the inbounder), the pass goes in to the
// receiver (the frame of the inbound event), then the receiver brings it up while the others run to their places (carry). The press shows in the defense: a pressed
// man has his defender close, goal-side of him; the others are already back. Spots are in COURT_INBOUND_SPOTS. No random numbers.
// plan: from getInboundPlan, choice: { pressId, chosen }, kind: "baseline" or "sideline", pressedIds: the offense players who are pressed.
// Returns { setup: [frames with the ball on the inbounder], pass: the frame where the ball goes in, carry: [frames with the receiver bringing it up] }.
export function createInboundPhase(context, from, plan, choice, kind, pressedIds) {
  const startOffense = new Map(from.defense.map((entry) => [entry.id, turnAround(entry)]));
  const startDefense = new Map(from.offense.map((entry) => [entry.id, turnAround(entry)]));
  const spots = COURT_INBOUND_SPOTS[kind === "sideline" ? "sideline" : "baseline"];
  const side = (Number(plan.inbounderId) || 0) % 2 === 0 ? 1 : -1;
  const spot = (entry) => ({ x: entry[0] * (spots.mirror ? side : 1), y: entry[1] });
  const handlerId = plan.receiverIds[0];
  const others = context.offense.assignment.filter((id) => id !== plan.inbounderId && id !== handlerId && id !== plan.receiverIds[1] && id !== plan.runnerId);
  const setups = new Map();
  setups.set(plan.inbounderId, spot(spots.inbounder));
  setups.set(handlerId, spot(spots.handler));
  setups.set(plan.receiverIds[1], spot(spots.second));
  setups.set(plan.runnerId, spot(spots.runner));
  others.forEach((id, index) => setups.set(id, spot(spots.others[index % spots.others.length])));
  if (choice.chosen.id === "screen") {
    // The set play: the second receiver is the screener, goal-side of the handler.
    const at = setups.get(handlerId);
    setups.set(plan.receiverIds[1], { x: at.x, y: at.y - COURT_PRESS_GAP_FEET });
  }
  const receiverId = choice.chosen.receiverId;
  const pressed = new Set(pressedIds);

  // Where each defender stands at the throw: a pressed man's defender close, goal-side; the others have got back to their places.
  const defenderMovers = context.defenders.map(function (defender) {
    const defending = context.matchup[defender.manId];
    const at = setups.get(defender.manId);
    const target = pressed.has(defender.manId) ? { x: at.x, y: at.y - COURT_PRESS_GAP_FEET } : { x: defender.x, y: defender.y };
    const start = startDefense.get(defending.id) || target;
    return { id: defending.id, manId: defender.manId, player: defending, start, setup: target, end: { x: defender.x, y: defender.y } };
  });
  const offenseMovers = context.offense.assignment.map(function (id) {
    const target = zones[context.zoneOf[id]];
    const at = setups.get(id);
    let end = { x: target.x, y: target.y };
    if (choice.chosen.id === "screen" && id === plan.receiverIds[1]) {
      const guard = context.defenders.find((defender) => defender.manId === handlerId);
      if (guard !== undefined) {
        end = { x: guard.x, y: guard.y + 1.5 };
      }
    }
    return { id, player: context.offense.playersById[id], start: startOffense.get(id) || at, setup: at, end };
  });

  const frameAt = function (ballId, offensePlace, defensePlace) {
    return makeCourtFrame(
      ballId,
      offenseMovers.map((mover) => ({ id: mover.id, ...offensePlace(mover) })),
      defenderMovers.map((mover) => ({ id: mover.id, manId: mover.manId, ...defensePlace(mover) })),
    );
  };
  const between = (from, to, share) => ({ x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share });
  const setup = [0, 0.5].map((share) => frameAt(plan.inbounderId, (mover) => between(mover.start, mover.setup, share), (mover) => between(mover.start, mover.setup, share)));
  // The pass: everyone is at his spot; a quick advance has the receiver already moving up the court.
  const pass = frameAt(
    receiverId,
    (mover) => (mover.id === receiverId && choice.chosen.id === "quick" ? { x: mover.setup.x, y: mover.setup.y - COURT_INBOUND_QUICK_FEET } : mover.setup),
    (mover) => mover.setup,
  );
  // The carry: from the throw to the places (the time of each from getRaceSeconds, so the fast run ahead).
  const startOf = (mover) => (mover.id === receiverId && choice.chosen.id === "quick" ? { x: mover.setup.x, y: mover.setup.y - COURT_INBOUND_QUICK_FEET } : mover.setup);
  const seconds = (mover) => getRaceSeconds(mover.player, Math.hypot(mover.end.x - startOf(mover).x, mover.end.y - startOf(mover).y), false);
  const longest = Math.max(...offenseMovers.map(seconds), ...defenderMovers.map((mover) => getRaceSeconds(mover.player, Math.hypot(mover.end.x - mover.setup.x, mover.end.y - mover.setup.y), false)), 0.01);
  const carry = [];
  for (let step = 1; step < COURT_PHASE_STEPS; step++) {
    const time = (step / COURT_PHASE_STEPS) * longest;
    const progress = (mover, from, to, total) => (total <= 0 ? 1 : Math.min(1, time / total));
    carry.push(frameAt(
      receiverId,
      (mover) => between(startOf(mover), mover.end, progress(mover, startOf(mover), mover.end, seconds(mover))),
      (mover) => between(mover.setup, mover.end, progress(mover, mover.setup, mover.end, getRaceSeconds(mover.player, Math.hypot(mover.end.x - mover.setup.x, mover.end.y - mover.setup.y), false))),
    ));
  }
  return { setup, pass, carry };
}
