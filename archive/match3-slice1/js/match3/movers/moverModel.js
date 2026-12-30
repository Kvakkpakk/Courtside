import { stepToward, distanceBetween, directionToRim, distanceToRim, keepApart, toFixed, roundFeet, flipFrame } from "./geometry.js";
import { getReachInSeconds } from "./moverSpeed.js";
import { zones } from "../../../../../data/match/zones.js";
import * as config from "../../../data/match3/moverConfig.js";
import * as geometryConfig from "../../../data/match3/courtGeometryConfig.js";

// The ten movers on the floor (decided 25 Dec: one kind for offense and defense). A mover is the engine's record of a place that changes: x, y (attacker's frame),
// heading (degrees, 0 = toward the right of the frame's x axis, counter-clockwise), and an assignment. Referees, coaches, bench, crowd are not movers.

// The floor holds the ten movers of a possession, in the attacker's frame. Build it with addAttacker for the five on offense, then addDefender for each man.
export function createFloor() {
  return { movers: [], byId: {}, ball: { holder: null } };
}

export function addAttacker(floor, id, zoneId) {
  const zone = zones[zoneId];
  const mover = { id, side: "offense", x: zone.x, y: zone.y, heading: 0, assignment: { kind: "ball" } };
  floor.movers.push(mover);
  floor.byId[id] = mover;
  return mover;
}

// A defender stands in a guarding stance between his man and the rim; a man away from the ball sags toward the rim (the help shell).
export function addDefender(floor, defenderId, manId, onBall) {
  const man = floor.byId[manId];
  const toward = directionToRim(man);
  // An off-ball defender sags toward the rim, but never closer to it than HELP_RIM_KEEP_FEET and never closer to his man than the guarding stance, so a man on the block
  // is guarded beside him and not from under the basket.
  const feet = onBall ? config.GUARD_FEET : Math.min(config.HELP_SAG_FEET, Math.max(config.GUARD_FEET, distanceToRim(man) - config.HELP_RIM_KEEP_FEET));
  const mover = { id: defenderId, side: "defense", x: man.x + toward.x * feet, y: man.y + toward.y * feet, heading: 0, assignment: { kind: "man", manId } };
  floor.movers.push(mover);
  floor.byId[defenderId] = mover;
  return mover;
}

// Moves a mover toward a target for this many seconds, limited by what his speed allows (race.js numbers through the accessor). A mover that cannot
// arrive ends up where his speed took him: "late" is a real state (decided 25 Dec). Returns the feet covered and whether he arrived.
export function advance(mover, player, target, seconds, mustTurn, context) {
  const wanted = distanceBetween(mover, target);
  const reach = getReachInSeconds(player, seconds, mustTurn, context);
  const arrived = reach >= wanted;
  const to = stepToward(mover, target, reach);
  mover.heading = (Math.atan2(to.y - mover.y, to.x - mover.x) * 180) / Math.PI;
  mover.x = to.x;
  mover.y = to.y;
  return { feet: Math.min(reach, wanted), arrived };
}

// The positions of all ten and the ball in the fixed court frame, rounded, for the frame writer. attackDir is +1 or -1 (home or away attacking).
export function snapshotFloor(floor, attackDir) {
  const players = floor.movers.map(function (mover) {
    const fixed = toFixed(attackDir, mover);
    return { id: mover.id, x: roundFeet(fixed.x), y: roundFeet(fixed.y), heading: Math.round(attackDir === 1 ? mover.heading : mover.heading + 180) % 360 };
  });
  const holder = floor.ball.holder === null ? null : floor.byId[floor.ball.holder];
  const ball = holder === null ? floor.ball.point === undefined ? null : toFixed(attackDir, floor.ball.point) : toFixed(attackDir, holder);
  return { players, ball: ball === null ? null : { x: roundFeet(ball.x), y: roundFeet(ball.y) } };
}

// The possession changes: every mover turns into the other team's frame once.
export function flipFloor(floor) {
  for (const mover of floor.movers) {
    const flipped = flipFrame(mover);
    mover.x = flipped.x;
    mover.y = flipped.y;
    mover.heading = (mover.heading + 180) % 360;
  }
  if (floor.ball.point !== undefined) {
    floor.ball.point = flipFrame(floor.ball.point);
  }
}

// Puts a mover at the point, then moves him out of everyone else's body (bodies take space), twice over so two neighbours do not push him into a third.
export function placeClear(floor, mover, point) {
  let place = { x: point.x, y: point.y };
  for (let pass = 0; pass < 2; pass++) {
    for (const other of floor.movers) {
      if (other !== mover) {
        place = keepApart(place, other, config.MIN_SEPARATION_FEET);
      }
    }
  }
  mover.x = place.x;
  mover.y = place.y;
}

// Two movers never share a spot at a decision (a small deterministic separation pass). Movers closer than MIN_SEPARATION_FEET are pushed apart along the line between them, the later one in the list moves.
export function separate(floor) {
  for (let i = 0; i < floor.movers.length; i++) {
    for (let j = i + 1; j < floor.movers.length; j++) {
      const a = floor.movers[i];
      const b = floor.movers[j];
      const distance = distanceBetween(a, b);
      if (distance < config.MIN_SEPARATION_FEET) {
        const push = config.MIN_SEPARATION_FEET - distance;
        const dx = distance === 0 ? 1 : (b.x - a.x) / distance;
        const dy = distance === 0 ? 0 : (b.y - a.y) / distance;
        b.x += dx * push;
        b.y += dy * push;
      }
    }
  }
}

export const COURT_LENGTH = geometryConfig.COURT_LENGTH_FEET;
