import { chooseOption } from "../core/decide.js";
import { getRating } from "../core/ratings.js";
import { roll, rollChance } from "../core/rolls.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { spend } from "../core/clock.js";
import { zones } from "../../../../../data/match/zones.js";
import { DRIVE_TARGETS } from "../../../../../data/match/driveConfig.js";
import * as pickConfig from "../../../../../data/match/outcomeConfig.js";
import * as config from "../../../data/match3/driveAndKickConfig.js";
import * as screenConfig from "../../../data/match3/ballScreenConfig.js";
import * as timeConfig from "../../../data/match3/timeConfig.js";
import * as courtGeometry from "../../../data/match3/courtGeometryConfig.js";
import { MIN_SEPARATION_FEET, GUARD_FEET } from "../../../data/match3/moverConfig.js";
import { distanceBetween, distanceToSegment, getDetourPoint, getRim, keepApart, keepInBounds, nearestOnSegment, stepToward, zoneOf } from "../movers/geometry.js";
import { getReachInSeconds, getSecondsToRun } from "../movers/moverSpeed.js";
import { advance, placeClear, snapshotFloor } from "../movers/moverModel.js";
import { planPaths } from "../movers/pathPlanner.js";
import { getShotOdds, getShotKindOfZone, SHOT_POINTS } from "./shotOdds.js";
import { addFrame, pushEvent, writePoint } from "../events/eventWriter.js";

// The slice's play (vertical slice, 25 Dec): the handler shoots from where he is or drives, and on a drive he finishes or kicks out to the man the help left open.
// Everything that decides it is a race between real movers: the handler's path against the on-ball defender's reach (cut-off by arrival time), the helper's
// reach against the finish, and the closeout against the pass. Left out of the slice on purpose: blocks, fouls and free throws, passive cards, the leap term,
// the late-clock feet and the real rebound (a stub stands in), so the numbers are not the old engine's yet.

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

function normalize(rating) {
  return clamp((rating - 25) / (99 - 25), 0, 1);
}

// ---- the plan of a drive: deterministic geometry, no rolls, no changes to the floor -------------------------------------------------------------

function getTargetZone(fromZone, side) {
  const targets = DRIVE_TARGETS[fromZone];
  return targets === undefined ? undefined : targets[side];
}

export function getPlayers(context) {
  const handler = context.offense.byId[context.handlerId];
  const defender = context.defense.byId[context.matchup[context.handlerId]];
  return { handler, defender };
}

// The nearest point to the wanted one that is at least MIN_SEPARATION_FEET from every body: the point itself, or the first clear spot on rings round it
// (every 30 degrees, every 0.5 ft out). Two bodies closer than twice the gap leave no spot between them on their line, but one beside it.
function findClearSpot(point, bodies) {
  const clear = function (candidate) {
    return bodies.every(function (body) {
      return distanceBetween(candidate, body) >= MIN_SEPARATION_FEET - 1e-9;
    });
  };
  if (clear(point)) {
    return { x: point.x, y: point.y };
  }
  for (let radius = 0.5; radius <= 6; radius += 0.5) {
    let best = null;
    for (let degrees = 0; degrees < 360; degrees += 30) {
      const candidate = { x: point.x + Math.cos((degrees * Math.PI) / 180) * radius, y: point.y + Math.sin((degrees * Math.PI) / 180) * radius };
      if (clear(candidate) && (best === null || degrees < best.degrees)) {
        best = { candidate, degrees };
      }
    }
    if (best !== null) {
      return best.candidate;
    }
  }
  return { x: point.x, y: point.y };
}

// A point moved out of the bodies of everyone who stands still in this play (all but the ones named), and out of the extra points: bodies take space also at the
// finish of a drive.
export function clearOfOthers(point, floor, skipIds, extraBodies) {
  const bodies = floor.movers.filter(function (mover) {
    return !skipIds.includes(mover.id);
  }).concat(extraBodies || []);
  return findClearSpot(point, bodies);
}

// The detour point for a walk from one point to another round the nearest body that stands in the way (null when the way is clear).
export function getViaAround(from, to, bodies) {
  let nearest = null;
  for (const body of bodies) {
    const gap = distanceToSegment(body, from, to);
    if (gap < config.DRIVE_DETOUR_TRIGGER_FEET && (nearest === null || gap < nearest.gap)) {
      nearest = { body, gap };
    }
  }
  return nearest === null ? null : getDetourPoint(from, to, nearest.body, config.DRIVE_DETOUR_TRIGGER_FEET, config.DRIVE_DETOUR_FEET);
}

// The point on the far side of a screener from the defender, where the handler passes him.
export function getFarSidePoint(screenerPoint, defender, feet) {
  const dx = screenerPoint.x - defender.x;
  const dy = screenerPoint.y - defender.y;
  const length = Math.hypot(dx, dy) || 1;
  return keepInBounds({ x: screenerPoint.x + (dx / length) * feet, y: screenerPoint.y + (dy / length) * feet }, courtGeometry.COURT_KEEP_IN_FEET);
}

// The feet a defender runs from a point to another: straight, or round the screener's body when he stands in the way.
function getRouteFeet(from, to, screen) {
  if (screen === undefined) {
    return distanceBetween(from, to);
  }
  const via = getDetourPoint(from, to, screen.screener, config.DRIVE_DETOUR_TRIGGER_FEET, screenConfig.SCREEN_DETOUR_FEET);
  return via === null ? distanceBetween(from, to) : distanceBetween(from, via) + distanceBetween(via, to);
}

// The screener's defender follows the roll (a drop at least; found 26 Dec: he stood where he was while the screener rolled to the rim past him): he goes to the spot
// between the roller and the rim, as far as his own speed takes him in the time the roll takes. Null without a screen.
function planRollDefender(context, screen, driveSeconds, avoid) {
  if (screen === undefined) {
    return null;
  }
  const floor = context.floor;
  const rc = context.ratingContext;
  const defenderId = context.matchup[screen.screenerId];
  const mover = floor.byId[defenderId];
  const screenerMover = floor.byId[screen.screenerId];
  const rollSeconds = getSecondsToRun(context.offense.byId[screen.screenerId], distanceBetween(screen.point, screenerMover), false, rc);
  const seconds = Math.max(driveSeconds, rollSeconds);
  const wanted = stepToward(screenerMover, zones.rim, GUARD_FEET);
  const reach = getReachInSeconds(context.defense.byId[defenderId], Math.max(0, seconds - config.HELP_REACTION_SECONDS), false, rc);
  const end = clearOfOthers(stepToward(mover, wanted, reach), floor, [defenderId, context.handlerId, context.matchup[context.handlerId]], avoid);
  return { id: defenderId, end };
}

// Plans a drive from the handler's place toward the zone on this side. Returns where the handler ends, what the defender and the helper do, in seconds and feet.
// An optional screen { screener (a mover), gapFeet } is a body in the on-ball defender's way (he runs round it) and costs him gapFeet more feet: see ballScreen.js.
export function planDrive(context, side, screen, unopposed) {
  const floor = context.floor;
  const { handler, defender } = getPlayers(context);
  const handlerMover = floor.byId[handler.id];
  const defenderMover = floor.byId[defender.id];
  const target = zones[getTargetZone(zoneOf(handlerMover), side)];
  const rc = context.ratingContext;
  const total = distanceBetween(handlerMover, target);
  const totalSeconds = getSecondsToRun(handler, total, false, rc);
  const reaction = Math.max(config.DRIVE_REACTION_MIN, config.DRIVE_REACTION_SECONDS + (getRating(handler, "ballHandling", rc) - getRating(defender, "perimeterDefense", rc)) * config.DRIVE_REACTION_PER_RATING);

  // The defender cuts the drive off at the first point of the path (at least DRIVE_LEAD_FEET ahead of the handler) that he can reach no later than the handler does.
  let stoppedAt = null;
  for (let feet = config.DRIVE_LEAD_FEET; feet <= total + 1e-9; feet += config.DRIVE_SAMPLE_FEET) {
    const place = stepToward(handlerMover, target, feet);
    const handlerSeconds = getSecondsToRun(handler, feet, false, rc);
    const feetToRun = Math.max(0, getRouteFeet(defenderMover, place, screen) - config.DRIVE_CONTACT_FEET) + (screen === undefined ? 0 : screen.gapFeet);
    if (reaction + getSecondsToRun(defender, feetToRun, true, rc) <= handlerSeconds) {
      stoppedAt = { seconds: handlerSeconds, place };
      break;
    }
  }

  if (unopposed === true) {
    stoppedAt = null; // what the drive is worth if he gets past: the part of its value he always sees (core/decide.js)
  }
  if (stoppedAt !== null) {
    // A drive that is cut off (Ola, 26 Dec): he attacks along the path (at least DRIVE_MIN_STOP_RUN_FEET, the defender backpedals in front of him), they collide, and both end back
    // where they started: no closer to the rim. The way out and back is the move of each (`turn` is the handler's turning point, `defenderTurn` the defender's).
    const start = { x: handlerMover.x, y: handlerMover.y };
    const excursion = Math.min(total, Math.max(distanceBetween(start, stoppedAt.place), config.DRIVE_MIN_STOP_RUN_FEET));
    const turn = stepToward(handlerMover, target, excursion);
    const length = distanceBetween(start, turn) || 1;
    const along = { x: (turn.x - start.x) / length, y: (turn.y - start.y) / length };
    const defenderTurn = clearOfOthers({ x: turn.x + along.x * MIN_SEPARATION_FEET, y: turn.y + along.y * MIN_SEPARATION_FEET }, floor, [handler.id, defender.id]);
    const defenderStart = { x: defenderMover.x, y: defenderMover.y };
    const seconds = getSecondsToRun(handler, 2 * length, false, rc);
    const rollDefender = planRollDefender(context, screen, totalSeconds, [start, defenderStart]);
    return { side, targetZone: zoneOf(target), stopped: true, seconds, end: start, turn, defenderTurn, defenderEnd: defenderStart, helper: null, rollDefender, separation: MIN_SEPARATION_FEET, screen };
  }

  // Beaten: the defender runs after him for the whole drive, from his reaction.
  const defenderRun = Math.max(0, getReachInSeconds(defender, Math.max(0, totalSeconds - reaction), true, rc) - (screen === undefined ? 0 : screen.gapFeet + getRouteFeet(defenderMover, target, screen) - distanceBetween(defenderMover, target)));
  // Bodies take space: the defender ends at least MIN_SEPARATION_FEET from the handler, so a drive he all but kept up with is a contested finish and not a shared spot.
  const finish = clearOfOthers(target, floor, [handler.id, defender.id]);
  const defenderEnd = clearOfOthers(keepApart(clearOfOthers(stepToward(defenderMover, finish, defenderRun), floor, [handler.id, defender.id]), finish, MIN_SEPARATION_FEET), floor, [handler.id, defender.id], [finish]);
  const separation = distanceBetween(defenderEnd, finish);
  const rollDefender = planRollDefender(context, screen, totalSeconds, [finish, defenderEnd]);

  // The helpers: every off-ball defender whose man is within reach of the rim and who is not in the strong-side corner (the NBA rule: no help out of the strong-side
  // corner). Whether one of them helps is his own choice, by value (chooseHelper, Ola 26 Dec).
  const candidates = [];
  const strongSign = Math.sign(handlerMover.x);
  for (const mover of floor.movers) {
    if (mover.side !== "defense" || mover.id === defender.id || (rollDefender !== null && mover.id === rollDefender.id)) {
      continue;
    }
    const man = floor.byId[mover.assignment.manId];
    if (distanceBetween(man, zones.rim) > config.HELP_MAX_MAN_DISTANCE_FEET) {
      continue;
    }
    const manZone = zoneOf(man);
    if (config.HELP_NOT_FROM_STRONG_CORNER && (manZone === "cornerLeft" || manZone === "cornerRight") && Math.sign(zones[manZone].x) === strongSign) {
      continue;
    }
    const player = context.defense.byId[mover.id];
    const reach = getReachInSeconds(player, Math.max(0, totalSeconds - config.HELP_REACTION_SECONDS), false, rc);
    const end = clearOfOthers(keepApart(keepApart(clearOfOthers(stepToward(mover, finish, reach), floor, [handler.id, defender.id, mover.id]), finish, MIN_SEPARATION_FEET), defenderEnd, MIN_SEPARATION_FEET), floor, [handler.id, defender.id, mover.id], rollDefender === null ? [finish, defenderEnd] : [finish, defenderEnd, rollDefender.end]);
    candidates.push({ id: mover.id, end, gap: distanceBetween(end, finish), man: man.id });
  }
  const base = { side, targetZone: zoneOf(target), stopped: false, seconds: totalSeconds, end: finish, defenderEnd, helper: null, rollDefender, separation, screen };
  const helper = chooseHelper(context, base, candidates);
  return { ...base, helper };
}

// Help is a defender's choice (Ola, 26 Dec; docs/planned/basketball-logic.md section 6). The nearest candidates first, each decides help or stay by the one decision rule
// (core/decide.js): the value of an option is minus the points the offense then gets (the finish, or the kick-out if that is worth more); his own part is minus the finish
// alone, what his help does to the shot, which he always sees. The man he leaves open is the situation, seen in proportion to his defensiveIQ. The first to help is the helper.
function chooseHelper(context, base, candidates) {
  if (candidates.length === 0) {
    return null;
  }
  const rc = context.ratingContext;
  const none = getPlanValue(context, base);
  const ordered = candidates.slice().sort(function (a, b) { return a.gap - b.gap; });
  for (const candidate of ordered) {
    const withHelp = getPlanValue(context, { ...base, helper: candidate });
    const list = [
      { id: "help", value: -withHelp.value, own: -withHelp.finish.value },
      { id: "stay", value: -none.value, own: -none.finish.value },
    ];
    const iq = getRating(context.defense.byId[candidate.id], "defensiveIQ", rc);
    if (chooseOption(list, { seed: context.seed, possession: context.possession, actorId: candidate.id, step: context.step, iq, rollName: ROLL_NAMES.HELP_DECISION }).id === "help") {
      return candidate;
    }
  }
  return null;
}

// ---- values -----------------------------------------------------------------------------------------------------------------------------------------------

function getOpenFeetAtFinish(plan) {
  if (plan.stopped) {
    return plan.separation;
  }
  return plan.helper !== null && plan.helper.gap <= config.HELP_CONTEST_FEET ? Math.min(plan.separation, plan.helper.gap) : plan.separation;
}

function floorDefendersAfter(context, plan) {
  // Everyone stands where he is, except the on-ball defender and the helper, who stand where the drive left them.
  const { defender } = getPlayers(context);
  return context.floor.movers.filter(function (mover) {
    return mover.side === "defense";
  }).map(function (mover) {
    let place = mover;
    if (mover.id === defender.id) {
      place = plan.defenderEnd;
    } else if (plan.helper !== null && mover.id === plan.helper.id) {
      place = plan.helper.end;
    } else if (plan.rollDefender !== null && plan.rollDefender !== undefined && mover.id === plan.rollDefender.id) {
      place = plan.rollDefender.end;
    }
    return { x: place.x, y: place.y, player: context.defense.byId[mover.id], id: mover.id };
  });
}

export function getFinishValue(context, plan, caught) {
  const { handler, defender } = getPlayers(context);
  const kind = getShotKindOfZone(zoneOf(plan.end));
  const open = getOpenFeetAtFinish(plan);
  const chance = getShotOdds(handler, kind, { defenderDistance: open, defender, defenders: floorDefendersAfter(context, plan), caught }, context.ratingContext);
  return { kind, open, chance, value: chance * SHOT_POINTS[kind] };
}

// The best pass from the end of the drive to a teammate: the closeout is a race against the pass, and the lane is checked for a defender who can reach it.
export function getKickOptions(context, plan) {
  const { handler } = getPlayers(context);
  const floor = context.floor;
  const defendersNow = floorDefendersAfter(context, plan);
  const rc = context.ratingContext;
  const options = [];
  for (const mover of floor.movers) {
    if (mover.side !== "offense" || mover.id === handler.id) {
      continue;
    }
    const receiver = context.offense.byId[mover.id];
    const defender = context.defense.byId[context.matchup[mover.id]];
    const defenderNow = defendersNow.find(function (entry) {
      return entry.id === defender.id;
    });
    const closeout = getReachInSeconds(defender, timeConfig.PASS_UNITS, false, rc);
    // He closes out on his man, but not into the handler's finish or into anyone else (the roller of a screen stands close to the handler).
    const defenderEnd = clearOfOthers(stepToward(defenderNow, mover, closeout), floor, [defender.id, handler.id], [{ x: plan.end.x, y: plan.end.y }]);
    const open = distanceBetween(defenderEnd, mover);
    const kind = getShotKindOfZone(zoneOf(mover));
    const chance = getShotOdds(receiver, kind, { defenderDistance: open, defender, defenders: defendersNow, caught: true }, rc);
    const laneDanger = getLaneDanger(context, plan.end, mover, defendersNow);
    const failChance = clamp(config.PASS_BASE_FAIL - (getRating(handler, "passing", rc) - 55) * config.PASS_FAIL_PER_RATING, 0, 1);
    const complete = (1 - laneDanger.chance) * (1 - failChance);
    options.push({ receiverId: mover.id, kind, open, chance, laneDanger, complete, value: complete * chance * SHOT_POINTS[kind] * pickConfig.PASS_VALUE_FACTOR, defenderEnd });
  }
  return options;
}

// The pass lane: a defender who can reach the lane within PASS_INTERCEPT_SECONDS may take it. The chance is the share of his reach that crosses the lane.
function getLaneDanger(context, from, to, defendersNow) {
  const rc = context.ratingContext;
  let chance = 0;
  let by = null;
  for (const entry of defendersNow) {
    if (entry.id === context.matchup[to.id]) {
      // The receiver's own man is in the pass lane only by accident; he is counted like the others.
    }
    const reach = getReachInSeconds(entry.player, config.PASS_INTERCEPT_SECONDS, false, rc);
    const gap = distanceToSegment(entry, from, to);
    if (reach > 0 && gap < reach) {
      const here = config.PASS_INTERCEPT_MAX_CHANCE * (1 - gap / reach) * (0.5 + normalize(getRating(entry.player, "defensiveIQ", rc)));
      if (here > chance) {
        chance = here;
        by = entry.id;
      }
    }
  }
  return { chance, by };
}

// ---- options ---------------------------------------------------------------------------------------------------------------------------------------------

// The value of a drive plan: the finish, or the best kick-out if that is worth more.
export function getPlanValue(context, plan) {
  const finish = getFinishValue(context, plan, false);
  const kicks = plan.stopped ? [] : getKickOptions(context, plan);
  const bestKick = kicks.reduce(function (best, kick) { return best === null || kick.value > best.value ? kick : best; }, null);
  return { finish, bestKick, value: bestKick !== null && bestKick.value > finish.value ? bestKick.value : finish.value };
}

function getShootOption(context) {
  const { handler, defender } = getPlayers(context);
  const mover = context.floor.byId[handler.id];
  const kind = getShotKindOfZone(zoneOf(mover));
  const defenders = context.floor.movers.filter(function (m) { return m.side === "defense"; }).map(function (m) { return { x: m.x, y: m.y, player: context.defense.byId[m.id] }; });
  const open = distanceBetween(context.floor.byId[defender.id], mover);
  const chance = getShotOdds(handler, kind, { defenderDistance: open, defender, defenders, caught: context.caught }, context.ratingContext);
  // What the shot is worth from his own strengths, with nobody on him; the contest is the situation part (core/decide.js).
  const ownChance = getShotOdds(handler, kind, { defenderDistance: config.SHOOT_OWN_OPEN_FEET, defender, defenders: [], caught: context.caught }, context.ratingContext);
  return { id: "shoot", value: chance * SHOT_POINTS[kind], own: Math.max(chance, ownChance) * SHOT_POINTS[kind], cost: timeConfig.SHOT_UNITS, detail: { kind, chance, open } };
}

function options(context) {
  const list = [getShootOption(context)];
  const handlerMover = context.floor.byId[context.handlerId];
  const fromZone = zoneOf(handlerMover);
  const targets = DRIVE_TARGETS[fromZone];
  if (targets === undefined) {
    return list;
  }
  for (const side of Object.keys(targets)) {
    const targetZone = targets[side];
    const occupied = context.floor.movers.some(function (mover) {
      return mover.side === "offense" && mover.id !== context.handlerId && zoneOf(mover) === targetZone;
    });
    if (occupied) {
      continue;
    }
    const plan = planDrive(context, side);
    const { finish, bestKick, value: best } = getPlanValue(context, plan);
    const own = plan.stopped ? Math.max(best, getPlanValue(context, planDrive(context, side, undefined, true)).value) : best;
    list.push({ id: "drive:" + side, value: best, own, cost: Math.max(timeConfig.MIN_ACTION_UNITS, Math.round(plan.seconds)), detail: { side, stopped: plan.stopped, separation: plan.separation, helper: plan.helper === null ? null : plan.helper.id, finish: finish.value, kick: bestKick === null ? null : bestKick.value } });
  }
  return list;
}

// The pick goes through the one decision rule (core/decide.js): the handler sees his own strengths in full and the situation in proportion to his onBallIQ.
export function pickOption(context, list) {
  const handler = context.offense.byId[context.handlerId];
  return chooseOption(list, { seed: context.seed, possession: context.possession, actorId: context.handlerId, step: context.step, iq: getRating(handler, "onBallIQ", context.ratingContext) });
}

// ---- resolution ------------------------------------------------------------------------------------------------------------------------------------------

// The seconds a player needs for a move along its real way (round a via point if it has one), not less than the base.
export function getMoveSeconds(player, from, via, to, base, rc) {
  const feet = via === null || via === undefined ? distanceBetween(from, to) : distanceBetween(from, via) + distanceBetween(via, to);
  return Math.max(base, getSecondsToRun(player, feet, false, rc));
}

export function moveLine(log, mover, to, seconds, kind, via) {
  const line = { playerId: mover.id, kind, from: writePoint(log, { x: mover.x, y: mover.y }), to: writePoint(log, to), seconds };
  if (via !== undefined && via !== null) {
    line.via = [writePoint(log, via)];
  }
  return line;
}

function takeShot(context, shooterId, kind, open, defenderPlayer, defenders, caught, assistId, helpers) {
  const { log, clock } = helpers;
  const shooter = context.offense.byId[shooterId];
  spend(clock, timeConfig.SHOT_UNITS);
  const chance = getShotOdds(shooter, kind, { defenderDistance: open, defender: defenderPlayer, defenders, caught }, context.ratingContext);
  context.step += 1;
  const made = rollChance(context.seed, context.possession, ROLL_NAMES.SHOT_MAKE, shooterId, chance, context.step);
  const frameId = addFrame(log, snapshotFloor(context.floor, log.attackDir));
  const event = pushEvent(log, "shot", shooterId, { kind, made, points: made ? SHOT_POINTS[kind] : 0, defenderId: defenderPlayer.id, openFeet: Math.round(open * 10) / 10, chance: Math.round(chance * 1000) / 1000, assistId: made ? assistId : null });
  event.frameId = frameId;
  // The ball goes to the rim: a frame with the ball there, so the court shows the shot in the air and the make or the miss.
  context.floor.ball.holder = null;
  context.floor.ball.point = { x: getRim().x, y: getRim().y };
  addFrame(log, snapshotFloor(context.floor, log.attackDir));
  return made;
}

function reboundStub(context, helpers) {
  const { log } = helpers;
  const rc = context.ratingContext;
  context.step += 1;
  const offensive = rollChance(context.seed, context.possession, ROLL_NAMES.REBOUND_SIDE, null, config.SLICE_OFFENSIVE_REBOUND_CHANCE, context.step);
  const side = offensive ? context.offense : context.defense;
  const stat = offensive ? "offensiveRebounding" : "defensiveRebounding";
  const weights = side.players.map(function (p) { return getRating(p, stat, rc); });
  const total = weights.reduce(function (s, w) { return s + w; }, 0);
  let draw = roll(context.seed, context.possession, ROLL_NAMES.REBOUND_WHO, null, context.step) * total;
  let who = side.players[side.players.length - 1];
  for (let i = 0; i < weights.length; i++) {
    draw -= weights[i];
    if (draw <= 0) {
      who = side.players[i];
      break;
    }
  }
  // The ball comes off the rim to a spot 3 to 7 feet out; the rebounder runs for it for the time the ball is in the air (one unit) and holds it.
  const rim = getRim();
  const angle = (20 + 140 * roll(context.seed, context.possession, ROLL_NAMES.REBOUND_SPOT, null, context.step)) * Math.PI / 180;
  const distance = 3 + 4 * roll(context.seed, context.possession, ROLL_NAMES.REBOUND_SPOT, null, context.step + 1);
  const spot = { x: rim.x + Math.cos(angle) * distance, y: rim.y + Math.sin(angle) * distance };
  const mover = context.floor.byId[who.id];
  const from = { x: mover.x, y: mover.y };
  advance(mover, who, spot, timeConfig.PASS_UNITS, false, rc);
  const clearSpot = clearOfOthers({ x: mover.x, y: mover.y }, context.floor, [mover.id]);
  mover.x = clearSpot.x;
  mover.y = clearSpot.y;
  // The stub decides who gets it: the ball is in his hands in the frame, wherever his run got him.
  context.floor.ball.holder = who.id;
  const event = pushEvent(log, "rebound", who.id, { offensive });
  // The run goes round the bodies in his way (paths take space).
  const others = context.floor.movers.filter(function (m) { return m !== mover; }).map(function (m) { return { id: m.id, x: m.x, y: m.y }; });
  const detour = planPaths([{ id: who.id, from, to: { x: mover.x, y: mover.y }, via: null }], others, [])[0].via;
  event.moves = [moveLine(log, { id: who.id, x: from.x, y: from.y }, mover, getMoveSeconds(who, from, detour, mover, timeConfig.PASS_UNITS, rc), "rebound", detour)];
  event.frameId = addFrame(log, snapshotFloor(context.floor, log.attackDir));
  return offensive;
}

function resolve(context, optionId, helpers) {
  const { log, clock } = helpers;
  const { handler, defender } = getPlayers(context);
  const rc = context.ratingContext;
  const floor = context.floor;
  const handlerMover = floor.byId[handler.id];

  if (optionId === "shoot") {
    const kind = getShotKindOfZone(zoneOf(handlerMover));
    const defenders = floor.movers.filter(function (m) { return m.side === "defense"; }).map(function (m) { return { x: m.x, y: m.y, player: context.defense.byId[m.id] }; });
    const open = distanceBetween(floor.byId[defender.id], handlerMover);
    const made = takeShot(context, handler.id, kind, open, defender, defenders, context.caught, null, helpers);
    return finishShot(context, helpers, made, kind);
  }

  return resolveDrive(context, optionId.split(":")[1], helpers);
}

// A drive: the plan, the moves, then the finish or the kick-out. A screen (see ballScreen.js) is already set when it is given.
export function resolveDrive(context, side, helpers, screen) {
  const { log, clock } = helpers;
  const { handler, defender } = getPlayers(context);
  const rc = context.ratingContext;
  const floor = context.floor;
  const handlerMover = floor.byId[handler.id];
  // With a screen the screener is planned for at his roll spot (the drive and the kick-out are decided with him there) but stands at the screen until the drive starts.
  const screenerMover = screen === undefined ? null : floor.byId[screen.screenerId];
  if (screen !== undefined) {
    screenerMover.x = screen.rollSpot.x; screenerMover.y = screen.rollSpot.y;
  }
  const plan = planDrive(context, side, screen);
  if (screen !== undefined) {
    screenerMover.x = screen.point.x; screenerMover.y = screen.point.y;
  }
  const frameBefore = addFrame(log, snapshotFloor(floor, log.attackDir));
  // A contained handler is not walked round the defender: the defender backs up in front of him (see planDrive).
  // Off a screen the handler goes by the screener's far side; the defender runs round him on the outside.
  let detour = null;
  let defenderDetour = null;
  if (plan.stopped) {
    detour = plan.turn;
  } else {
    detour = screen === undefined ? getDetourPoint(handlerMover, plan.end, floor.byId[defender.id], config.DRIVE_DETOUR_TRIGGER_FEET, config.DRIVE_DETOUR_FEET) : getFarSidePoint(screen.point, floor.byId[defender.id], config.DRIVE_DETOUR_FEET);
  }
  if (plan.stopped) {
    defenderDetour = plan.defenderTurn;
  } else if (screen !== undefined) {
    defenderDetour = getFarSidePoint(screen.point, floor.byId[defender.id], screenConfig.SCREEN_OVER_FEET);
  }
  // Paths take space: everyone who moves in the drive, by priority, and the ones who stand still as bodies. Contact on purpose: the handler and his defender (a stopped
  // drive, a trailing defender), and the screener with both of them.
  const entries = [{ id: handler.id, from: { x: handlerMover.x, y: handlerMover.y }, to: plan.end, via: detour }, { id: defender.id, from: { x: floor.byId[defender.id].x, y: floor.byId[defender.id].y }, to: plan.defenderEnd, via: defenderDetour }];
  if (screen !== undefined) {
    entries.push({ id: screen.screenerId, from: { x: screenerMover.x, y: screenerMover.y }, to: screen.rollSpot, via: null });
  }
  if (plan.rollDefender !== null) {
    entries.push({ id: plan.rollDefender.id, from: { x: floor.byId[plan.rollDefender.id].x, y: floor.byId[plan.rollDefender.id].y }, to: plan.rollDefender.end, via: null });
  }
  if (plan.helper !== null) {
    entries.push({ id: plan.helper.id, from: { x: floor.byId[plan.helper.id].x, y: floor.byId[plan.helper.id].y }, to: plan.helper.end, via: null });
  }
  const movingIds = entries.map(function (entry) { return entry.id; });
  const contacts = [[handler.id, defender.id]];
  if (screen !== undefined) {
    contacts.push([screen.screenerId, defender.id], [screen.screenerId, handler.id]);
  }
  const planned = planPaths(entries, floor.movers.filter(function (m) { return !movingIds.includes(m.id); }).map(function (m) { return { id: m.id, x: m.x, y: m.y }; }), contacts);
  const viaOf = function (id) { return planned.find(function (entry) { return entry.id === id; }).via; };
  // Every move takes the time his own speed needs for the way he really goes (a detour is longer than the straight line, and the screener's roll is longer than a
  // cut-off drive); the action takes as long as its slowest move (found 26 Dec: a roll of 16 ft in 0.7 s, detours up to 1.6 times faster than the speed model).
  const wayFeet = function (from, via, to) { return via === null ? distanceBetween(from, to) : distanceBetween(from, via) + distanceBetween(via, to); };
  const moveSeconds = function (id, from, to, base) {
    const player = context.offense.byId[id] || context.defense.byId[id];
    return Math.max(base, getSecondsToRun(player, wayFeet(from, viaOf(id), to), false, rc));
  };
  const handlerFrom = { x: handlerMover.x, y: handlerMover.y };
  const defenderMover = floor.byId[defender.id];
  const defenderFrom = { x: defenderMover.x, y: defenderMover.y };
  const driveMoves = [
    moveLine(log, handlerMover, plan.end, moveSeconds(handler.id, handlerFrom, plan.end, plan.seconds), "drive", viaOf(handler.id)),
    moveLine(log, defenderMover, plan.defenderEnd, moveSeconds(defender.id, defenderFrom, plan.defenderEnd, plan.seconds), "closeout", viaOf(defender.id)),
  ];
  if (screen !== undefined) {
    driveMoves.push(moveLine(log, screenerMover, screen.rollSpot, moveSeconds(screen.screenerId, { x: screenerMover.x, y: screenerMover.y }, screen.rollSpot, plan.seconds), "roll", viaOf(screen.screenerId)));
  }
  if (plan.helper !== null) {
    const helperMover = floor.byId[plan.helper.id];
    driveMoves.push(moveLine(log, helperMover, plan.helper.end, moveSeconds(plan.helper.id, { x: helperMover.x, y: helperMover.y }, plan.helper.end, plan.seconds), "help", viaOf(plan.helper.id)));
  }
  if (plan.rollDefender !== null) {
    const followMover = floor.byId[plan.rollDefender.id];
    driveMoves.push(moveLine(log, followMover, plan.rollDefender.end, moveSeconds(plan.rollDefender.id, { x: followMover.x, y: followMover.y }, plan.rollDefender.end, plan.seconds), "rotate", viaOf(plan.rollDefender.id)));
  }
  const spent = spend(clock, Math.max(timeConfig.MIN_ACTION_UNITS, Math.round(Math.max(...driveMoves.map(function (m) { return m.seconds; })))));
  // The movers stand where the plan left them.
  if (screen !== undefined) {
    screenerMover.x = screen.rollSpot.x; screenerMover.y = screen.rollSpot.y;
  }
  handlerMover.x = plan.end.x; handlerMover.y = plan.end.y;
  floor.byId[defender.id].x = plan.defenderEnd.x; floor.byId[defender.id].y = plan.defenderEnd.y;
  if (plan.helper !== null) {
    floor.byId[plan.helper.id].x = plan.helper.end.x; floor.byId[plan.helper.id].y = plan.helper.end.y;
  }
  if (plan.rollDefender !== null) {
    floor.byId[plan.rollDefender.id].x = plan.rollDefender.end.x; floor.byId[plan.rollDefender.id].y = plan.rollDefender.end.y;
  }
  const driveFrame = addFrame(log, snapshotFloor(floor, log.attackDir));
  const driveEvent = pushEvent(log, "drive", handler.id, { side, stopped: plan.stopped, separationFeet: Math.round(plan.separation * 10) / 10, helperId: plan.helper !== null && plan.helper.gap <= config.HELP_CONTEST_FEET ? plan.helper.id : null });
  driveEvent.frameId = driveFrame;
  driveEvent.moves = driveMoves;
  driveEvent.fromFrameId = frameBefore;

  const defendersNow = floor.movers.filter(function (m) { return m.side === "defense"; }).map(function (m) { return { x: m.x, y: m.y, player: context.defense.byId[m.id], id: m.id }; });
  const finish = getFinishValue(context, plan, false);
  const kicks = plan.stopped || spent.cutOff ? [] : getKickOptions(context, plan);
  const bestKick = kicks.reduce(function (best, kick) { return best === null || kick.value > best.value ? kick : best; }, null);
  context.step += 1;
  const sees = bestKick !== null && bestKick.value > finish.value && rollChance(context.seed, context.possession, ROLL_NAMES.PICK_PASS_TARGET, handler.id, Math.min(config.KICK_READ_MAX, Math.max(config.KICK_READ_MIN, config.KICK_READ_BASE + (getRating(handler, "onBallIQ", rc) - 60) * config.KICK_READ_PER_RATING)), context.step);

  if (!sees) {
    const made = takeShot(context, handler.id, finish.kind, finish.open, plan.helper !== null && plan.helper.gap < plan.separation && plan.helper.gap <= config.HELP_CONTEST_FEET ? context.defense.byId[plan.helper.id] : defender, defendersNow, false, null, helpers);
    return finishShot(context, helpers, made, finish.kind);
  }

  // The kick-out: the pass is one unit in the air; the lane may be taken.
  const kick = bestKick;
  const receiverMover = floor.byId[kick.receiverId];
  spend(clock, timeConfig.PASS_UNITS);
  context.step += 1;
  const intercepted = kick.laneDanger.chance > 0 && rollChance(context.seed, context.possession, ROLL_NAMES.PASS_STEAL, kick.laneDanger.by, kick.laneDanger.chance, context.step);
  context.step += 1;
  const completed = !intercepted && rollChance(context.seed, context.possession, ROLL_NAMES.PASS_COMPLETE, handler.id, kick.complete / (1 - kick.laneDanger.chance), context.step);
  const passFrame = addFrame(log, snapshotFloor(floor, log.attackDir));
  const passEvent = pushEvent(log, "pass", handler.id, { receiverId: kick.receiverId, completed, intercepted, interceptorId: intercepted ? kick.laneDanger.by : null });
  passEvent.frameId = passFrame;
  passEvent.ball = [{ kind: "pass", from: writePoint(log, plan.end), to: writePoint(log, receiverMover), seconds: timeConfig.PASS_UNITS }];
  if (!completed) {
    // The ball ends in the interceptor's hands, at the point of the lane he reached, or goes loose near the receiver.
    const lost = pushEvent(log, "turnover", handler.id, { cause: intercepted ? "intercepted" : "badPass", stealerId: intercepted ? kick.laneDanger.by : null });
    if (intercepted) {
      const thief = floor.byId[kick.laneDanger.by];
      const stop = nearestOnSegment(thief, plan.end, receiverMover);
      lost.moves = [moveLine(log, thief, stop, timeConfig.PASS_UNITS, "intercept")];
      thief.x = stop.x; thief.y = stop.y;
      floor.ball.holder = thief.id;
    } else {
      floor.ball.holder = null;
      floor.ball.point = { x: receiverMover.x, y: receiverMover.y };
    }
    lost.frameId = addFrame(log, snapshotFloor(floor, log.attackDir));
    return { end: "turnover", points: 0 };
  }
  // The receiver's defender has closed out as far as he could.
  const defenderOfReceiver = floor.byId[context.matchup[kick.receiverId]];
  // He runs out round the bodies in his way (paths take space); the move is declared on the shot, whose frame he arrives in.
  const closeoutFrom = { x: defenderOfReceiver.x, y: defenderOfReceiver.y };
  const closeoutPath = planPaths([{ id: defenderOfReceiver.id, from: closeoutFrom, to: kick.defenderEnd, via: null }], floor.movers.filter(function (m) { return m !== defenderOfReceiver; }).map(function (m) { return { id: m.id, x: m.x, y: m.y }; }), [])[0];
  defenderOfReceiver.x = kick.defenderEnd.x; defenderOfReceiver.y = kick.defenderEnd.y;
  floor.ball.holder = kick.receiverId;
  const defendersAfter = floor.movers.filter(function (m) { return m.side === "defense"; }).map(function (m) { return { x: m.x, y: m.y, player: context.defense.byId[m.id] }; });
  const made = takeShot(context, kick.receiverId, kick.kind, kick.open, context.defense.byId[context.matchup[kick.receiverId]], defendersAfter, true, handler.id, helpers);
  log.events.filter(function (event) { return event.type === "shot"; }).slice(-1)[0].moves = [moveLine(log, { id: defenderOfReceiver.id, x: closeoutFrom.x, y: closeoutFrom.y }, kick.defenderEnd, getMoveSeconds(context.defense.byId[defenderOfReceiver.id], closeoutFrom, closeoutPath.via, kick.defenderEnd, timeConfig.PASS_UNITS, context.ratingContext), "closeout", closeoutPath.via)];
  return finishShot(context, helpers, made, kick.kind);
}

function finishShot(context, helpers, made, kind) {
  if (made) {
    return { end: "made", points: SHOT_POINTS[kind] };
  }
  const offensive = reboundStub(context, helpers);
  return { end: offensive ? "offensiveRebound" : "defensiveRebound", points: 0 };
}

export const driveAndKick = {
  id: "driveAndKick",
  requires: function (context) {
    return DRIVE_TARGETS[zoneOf(context.floor.byId[context.handlerId])] !== undefined;
  },
  options,
  resolve,
  moves: function (result) {
    return result.moves || [];
  },
  events: ["drive", "pass", "turnover", "shot", "rebound"],
};
