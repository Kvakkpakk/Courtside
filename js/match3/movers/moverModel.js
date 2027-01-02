import { directionToRim, distanceToRim, toFixed, roundFeet, flipFrame } from "./geometry.js";
import { placeOnHex } from "../hex/hexPlace.js";
import { zones } from "../../../data/match/zones.js";
import * as config from "../../../data/match3/moverConfig.js";
import * as geometryConfig from "../../../data/match3/courtGeometryConfig.js";
import { HEX_WIDTH_FEET } from "../../../data/match3/hexConfig.js";

// Rules (rule-inventory): DEF-01.
// The ten movers on the floor (one kind for offense and defense). A mover is the engine's record of a place that changes: x, y (attacker's frame),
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
  placeOnHex(floor, mover, mover);
  return mover;
}

// How far in front of his man a guarding defender stands: GUARD_FEET, less the closer the man is to the rim (straight down to one hex, touching, from GUARD_RAMP_FEET in), because under the basket a
// defender stands chest to chest and there is no room for a full guarding distance between the man and the rim.
export function getGuardFeet(manPoint) {
  return Math.max(HEX_WIDTH_FEET, config.GUARD_FEET * Math.min(1, distanceToRim(manPoint) / config.GUARD_RAMP_FEET));
}

// How deep an off-ball defender stands against a man at `manPoint` before the rim keeps him out (DEF-02, DEF-03).
function getSagFeet(manPoint, shell) {
  if (shell === undefined) {
    return config.HELP_SAG_FEET;
  }
  const shooter = Math.min(config.GAP_MAX_FACTOR, Math.max(config.GAP_MIN_FACTOR, 1 - config.GAP_PER_SHOOTER_RATING * (shell.threePoint - config.GAP_SHOOTER_REFERENCE_RATING)));
  // A locked defender's own stance (flow/floorReaders.js): "home" stays on his man, "sag" sags as if his man could not shoot.
  if (shell.stance === "home") {
    return getGuardFeet(manPoint);
  }
  const leftAlone = shell.stance === "sag" || (shell.scheme.sagBelow > 0 && shell.threePoint < shell.scheme.sagBelow && distanceToRim(manPoint) >= config.THREE_ZONE_FEET);
  return Math.max(getGuardFeet(manPoint), config.HELP_SAG_FEET * shell.scheme.gapScale * shooter + (leftAlone ? config.SAG_EXTRA_FEET : 0) + (shell.scheme.offBallOpenFeet || 0));
}

// Where a defender stands against a man at `manPoint`: in a guarding stance between his man and the rim; a man away from the ball sags toward the rim (the help shell).
// An off-ball defender never stands closer to the rim than HELP_RIM_KEEP_FEET and never closer to his man than the guarding stance, so a man on the block is guarded
// beside him and not from under the basket.
// `shell` (optional, flow/floorReaders.js getStanceShell): { threePoint: his man's rating, scheme: the team's scheme row, cushionFeet } for the gap and the sag, and the extra feet while his man runs (movers/cushion.js).
export function getDefenderStance(manPoint, onBall, shell) {
  const toward = directionToRim(manPoint);
  const cushion = shell === undefined || shell.cushionFeet === undefined ? 0 : shell.cushionFeet;
  const feet = onBall ? getGuardFeet(manPoint) + cushion : Math.min(getSagFeet(manPoint, shell) + cushion, Math.max(getGuardFeet(manPoint), distanceToRim(manPoint) - config.HELP_RIM_KEEP_FEET));
  // The rim tile is the last point on the line from the man to the basket: a defender never aims past it, so a man who is close to the rim is met on the rim tile itself (the defender who gets
  // there first has it, and nobody else can stand on it). A man already on the rim tile is guarded from beside him, one hex toward the baseline.
  const reach = distanceToRim(manPoint) < HEX_WIDTH_FEET ? HEX_WIDTH_FEET : Math.min(feet, distanceToRim(manPoint));
  return { x: manPoint.x + toward.x * reach, y: manPoint.y + toward.y * reach };
}

export function addDefender(floor, defenderId, manId, onBall) {
  const stance = getDefenderStance(floor.byId[manId], onBall);
  const mover = { id: defenderId, side: "defense", x: stance.x, y: stance.y, heading: 0, assignment: { kind: "man", manId } };
  floor.movers.push(mover);
  floor.byId[defenderId] = mover;
  placeOnHex(floor, mover, mover);
  return mover;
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

// The possession changes sides: every mover turns into the other team's frame once (flipFloor), the team that defended now attacks and the other way round. The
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

export const COURT_LENGTH = geometryConfig.COURT_LENGTH_FEET;
