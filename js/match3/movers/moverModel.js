import { stepToward, distanceBetween, directionToRim, distanceToRim, keepApart, toFixed, roundFeet, flipFrame } from "./geometry.js";
import { getReachInSeconds } from "./moverSpeed.js";
import { zones } from "../../../data/match/zones.js";
import * as config from "../../../data/match3/moverConfig.js";
import * as geometryConfig from "../../../data/match3/courtGeometryConfig.js";

// Rules (rule-inventory): DEF-01.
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

// How deep an off-ball defender stands against a man at `manPoint` before the rim keeps him out (DEF-02, DEF-03).
function getSagFeet(manPoint, shell) {
  if (shell === undefined) {
    return config.HELP_SAG_FEET;
  }
  const shooter = Math.min(config.GAP_MAX_FACTOR, Math.max(config.GAP_MIN_FACTOR, 1 - config.GAP_PER_SHOOTER_RATING * (shell.threePoint - config.GAP_SHOOTER_REFERENCE_RATING)));
  // A locked defender's own stance (flow/floorReaders.js): "home" stays on his man, "sag" sags as if his man could not shoot.
  if (shell.stance === "home") {
    return config.GUARD_FEET;
  }
  const leftAlone = shell.stance === "sag" || (shell.scheme.sagBelow > 0 && shell.threePoint < shell.scheme.sagBelow && distanceToRim(manPoint) >= config.THREE_ZONE_FEET);
  return Math.max(config.GUARD_FEET, config.HELP_SAG_FEET * shell.scheme.gapScale * shooter + (leftAlone ? config.SAG_EXTRA_FEET : 0) + (shell.scheme.offBallOpenFeet || 0));
}

// Where a defender stands against a man at `manPoint`: in a guarding stance between his man and the rim; a man away from the ball sags toward the rim (the help shell).
// An off-ball defender never stands closer to the rim than HELP_RIM_KEEP_FEET and never closer to his man than the guarding stance, so a man on the block is guarded
// beside him and not from under the basket.
// `shell` (optional, flow/floorReaders.js getStanceShell): { threePoint: his man's rating, scheme: the team's scheme row } for the gap and the sag.
export function getDefenderStance(manPoint, onBall, shell) {
  const toward = directionToRim(manPoint);
  const feet = onBall ? config.GUARD_FEET : Math.min(getSagFeet(manPoint, shell), Math.max(config.GUARD_FEET, distanceToRim(manPoint) - config.HELP_RIM_KEEP_FEET));
  return { x: manPoint.x + toward.x * feet, y: manPoint.y + toward.y * feet };
}

export function addDefender(floor, defenderId, manId, onBall) {
  const stance = getDefenderStance(floor.byId[manId], onBall);
  const mover = { id: defenderId, side: "defense", x: stance.x, y: stance.y, heading: 0, assignment: { kind: "man", manId } };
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

// Whether he has to turn to run toward the point: more than a quarter turn (90 degrees) between where he faces and where he is going costs the turn of the race model.
export function needsTurn(mover, point) {
  const wanted = (Math.atan2(point.y - mover.y, point.x - mover.x) * 180) / Math.PI;
  const difference = Math.abs((((wanted - mover.heading) % 360) + 540) % 360 - 180);
  return difference > 90;
}

// The share of the acceleration he already has when he sets off for the point: the steal's running start (`headStart`), or the speed he still has from his last move (`speedShare`, set by
// applyChoreography) when he is already facing that way; a man who has to turn round has lost it.
export function getRunStart(mover, point) {
  const carried = point === undefined || needsTurn(mover, point) ? 0 : mover.speedShare || 0;
  return Math.max(mover.headStart || 0, carried);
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

// The possession changes sides (26 Dec): every mover turns into the other team's frame once (flipFloor), the team that defended now attacks and the other way round. The
// men who now defend are matched to the men they guard by `matchup` ({ new offensive id: new defender id }).
// Where the ball was when the play stopped (a dead ball): the holder's place, else the loose ball's. The sideline inbound is taken at the spot nearest it (flow/inbound.js).
export function markDeadAt(floor) {
  const holder = floor.ball.holder === null || floor.ball.holder === undefined ? undefined : floor.byId[floor.ball.holder];
  const at = holder !== undefined ? holder : floor.ball.point;
  floor.deadAt = at === undefined ? undefined : { x: at.x, y: at.y };
}

export function turnFloor(floor, matchup) {
  markDeadAt(floor);
  flipFloor(floor);
  if (floor.deadAt !== undefined) {
    floor.deadAt = flipFrame(floor.deadAt);
  }
  for (const mover of floor.movers) {
    mover.side = mover.side === "offense" ? "defense" : "offense";
    mover.assignment = { kind: "ball" };
  }
  for (const offenseId of Object.keys(matchup)) {
    floor.byId[matchup[offenseId]].assignment = { kind: "man", manId: Number(offenseId) };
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
