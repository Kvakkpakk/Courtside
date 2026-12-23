import { zones } from "../../data/match/zones.js";
import { getRaceSeconds } from "./race.js";
import { COURT_LENGTH_FEET, COURT_PHASE_STEPS } from "../../data/match/courtViewConfig.js";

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
    frames.push(makeCourtFrame(ballId, placed.filter((mover) => mover.offense), placed.filter((mover) => !mover.offense)));
  }
  return frames;
}
