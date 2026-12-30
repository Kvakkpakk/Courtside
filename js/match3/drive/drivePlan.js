import { getSchemeRow } from "../core/schemeRow.js";
import { getRating } from "../core/ratings.js";
import { zones } from "../../../data/match/zones.js";
import { DRIVE_TARGETS } from "../../../data/match/driveConfig.js";
import * as config from "../../../data/match3/driveAndKickConfig.js";
import * as screenConfig from "../../../data/match3/ballScreenConfig.js";
import { MIN_SEPARATION_FEET, MIN_PATH_FEET } from "../../../data/match3/moverConfig.js";
import { distanceBetween, getDetourPoint, keepApart, stepToward, zoneOf } from "../movers/geometry.js";
import { getReachInSeconds, getSecondsToRun } from "../movers/moverSpeed.js";
import { planChoreography } from "../movers/choreography.js";

// Rules (rule-inventory): DRV-02, DRV-03, DRV-04, DRV-05, POS-22.
// The plan of a drive in slice 2 (docs/planned/slice2-plan.md, adjustments 1 to 3). The rules decide WHAT happens (is the drive cut off, who helps, where each man wants
// to be); the mover layer (movers/choreography.js) makes the moves of it. The plan carries those moves, so the value of an option and the drawing come from the same
// numbers: `plan.end` and the other ends are the ends of the moves, not estimates. No rolls, no changes to the floor.
//
// The defence is one record, `plan.assignments` (26 Dec): one entry per defender who has a duty, `{ id, kind, man, covers?, order?, intention }`, kind "onBall" (the handler's
// defender), "follow" (the screener's defender goes with his man), "help" (order 0) or "cover" (order 1 and up, covers the man the one before him left). The moves of the
// defence (getIntentions, linkIntention), who is free to be asked (`plan.duties`, by id) and who covers whom at the end (`plan.covering`) are all read from that record; a new
// duty (drop, hedge, switch) is a new kind in it.

export function getPlayers(context) {
  return { handler: context.offense.byId[context.handlerId], defender: context.defense.byId[context.matchup[context.handlerId]] };
}

function getTargetZone(fromZone, side) {
  const targets = DRIVE_TARGETS[fromZone];
  return targets === undefined ? undefined : targets[side];
}

// The shared piece of every screen and drive: where the defender of a man stands now, and the way round a screener (a body in the way costs feet).
export function getFarSidePoint(screenerPoint, defender, feet) {
  const dx = screenerPoint.x - defender.x;
  const dy = screenerPoint.y - defender.y;
  const length = Math.hypot(dx, dy) || 1;
  return { x: screenerPoint.x + (dx / length) * feet, y: screenerPoint.y + (dy / length) * feet };
}

function getRouteFeet(from, to, screen) {
  if (screen === undefined || screen.ice === true) {
    return distanceBetween(from, to);
  }
  const via = getDetourPoint(from, to, screen.screener, config.DRIVE_DETOUR_TRIGGER_FEET, screenConfig.SCREEN_DETOUR_FEET);
  return via === null ? distanceBetween(from, to) : distanceBetween(from, via) + distanceBetween(via, to);
}

// The defender cuts the drive off at the first point of the path (at least DRIVE_LEAD_FEET ahead of the handler) that he can reach no later than the handler does.
function findCutOff(context, target, screen, reaction) {
  const { handler, defender } = getPlayers(context);
  const handlerMover = context.floor.byId[handler.id];
  const defenderMover = context.floor.byId[defender.id];
  const rc = context.ratingContext;
  const total = distanceBetween(handlerMover, target);
  for (let feet = config.DRIVE_LEAD_FEET; feet <= total + 1e-9; feet += config.DRIVE_SAMPLE_FEET) {
    const place = stepToward(handlerMover, target, feet);
    const handlerSeconds = getSecondsToRun(handler, feet, false, rc);
    const feetToRun = Math.max(0, Math.max(0, getRouteFeet(defenderMover, place, screen) - config.DRIVE_CONTACT_FEET) + (screen === undefined ? 0 : screen.gapFeet), 0);
    if (reaction + getSecondsToRun(defender, feetToRun, true, rc) <= handlerSeconds) {
      return place;
    }
  }
  return null;
}

// Where a defender wants to stand: `feet` from his man, between the man and the rim, leaning to the ball by `lean` (0: on the line to the rim, 1: halfway between the
// rim line and the ball line, which keeps him off the line a roller runs).
export function getGuardSpot(context, man, lean, feet) {
  const ball = context.floor.byId[context.handlerId];
  const toRim = { x: zones.rim.x - man.x, y: zones.rim.y - man.y };
  const toBall = { x: ball.x - man.x, y: ball.y - man.y };
  const lengthRim = Math.hypot(toRim.x, toRim.y) || 1;
  const lengthBall = Math.hypot(toBall.x, toBall.y) || 1;
  const sum = { x: toRim.x / lengthRim + (lean * toBall.x) / lengthBall, y: toRim.y / lengthRim + (lean * toBall.y) / lengthBall };
  const length = Math.hypot(sum.x, sum.y) || 1;
  return { x: man.x + (sum.x / length) * feet, y: man.y + (sum.y / length) * feet };
}

// The duty of the defender of a man who goes somewhere (the screener setting a screen, then rolling): he goes with him (Ola, 26 Dec), toward the guard spot of the man's place,
// as far as his own speed takes him in `seconds` after his reaction. The same duty in the screen (the man walks to the screen) and in the drive (the man rolls), so one function.
// `pace` (feet per second, optional; 29 Dec, Ola: the defender must not trail slowly behind a sprinting cutter): the defender runs his way at the man's pace, not stretched over the man's whole
// time. He starts after his reaction, runs as the man runs (his own speed still limits him, the planner never lets him go faster) and is there when his way is done: a short way takes less time.
export function getFollowIntention(context, manId, manPoint, seconds, pace) {
  const defenderId = context.matchup[manId];
  const reach = getReachInSeconds(context.defense.byId[defenderId], Math.max(0, seconds - config.HELP_REACTION_SECONDS), false, context.ratingContext);
  const to = stepToward(context.floor.byId[defenderId], getGuardSpot(context, manPoint, config.FOLLOW_BALL_LEAN, config.FOLLOW_GUARD_FEET), reach);
  const available = Math.max(0, seconds - config.HELP_REACTION_SECONDS);
  const atHisPace = pace > 0 ? distanceBetween(context.floor.byId[defenderId], to) / pace : available;
  return { id: defenderId, kind: "rotate", to, delay: config.HELP_REACTION_SECONDS, minSeconds: Math.min(available, atHisPace) };
}

// Is the defender offset (Ola, 27 Dec 22:55: a drive is only open when the defender is offset)? A screen that blocks him, a defender knocked to the side of the line to the rim
// (isolation), or a defender who is not on his man (a late closeout). A defender in his stance, on the line between the handler and the rim, is not offset.
function isOffset(context, blocking) {
  if (blocking !== undefined) {
    return true;
  }
  const { handler, defender } = getPlayers(context);
  const handlerMover = context.floor.byId[handler.id];
  const defenderMover = context.floor.byId[defender.id];
  const toRim = { x: zones.rim.x - handlerMover.x, y: zones.rim.y - handlerMover.y };
  const length = Math.hypot(toRim.x, toRim.y) || 1;
  const sideways = Math.abs((defenderMover.x - handlerMover.x) * toRim.y - (defenderMover.y - handlerMover.y) * toRim.x) / length;
  return sideways >= config.DRIVE_OFFSET_SIDEWAYS_FEET || distanceBetween(handlerMover, defenderMover) >= config.DRIVE_OFFSET_GAP_FEET;
}

// Where the defender ends on a handler who has picked the ball up (28 Dec): MIN_SEPARATION_FEET from him toward `toward` (the rim side), turned round him in steps of 15 degrees, nearest
// the rim side first, until he keeps MIN_PATH_FEET from every other figure (a helper may stand right there: the end is exact, so the planner does not move it).
export function getPickedUpDefenderEnd(context, start, toward, handlerId, defenderId) {
  const others = context.floor.movers.filter(function (mover) { return mover.id !== handlerId && mover.id !== defenderId; });
  const angle = Math.atan2(toward.y - start.y, toward.x - start.x);
  let first = null;
  for (let step = 0; step <= 12; step++) {
    for (const sign of step === 0 ? [1] : [1, -1]) {
      const turned = angle + sign * step * (Math.PI / 12);
      const end = { x: start.x + Math.cos(turned) * MIN_SEPARATION_FEET, y: start.y + Math.sin(turned) * MIN_SEPARATION_FEET };
      first = first === null ? end : first;
      if (others.every(function (mover) { return distanceBetween(mover, end) >= MIN_PATH_FEET; })) {
        return end;
      }
    }
  }
  return first;
}

// What the rules want, before any move is made: the target, whether the drive is cut off, the points each man wants to reach and pass.
export function getGeometry(context, side, screen, unopposed) {
  const floor = context.floor;
  const { handler, defender } = getPlayers(context);
  const handlerMover = floor.byId[handler.id];
  const defenderMover = floor.byId[defender.id];
  const rc = context.ratingContext;
  const target = zones[getTargetZone(zoneOf(handlerMover), side)];
  const total = distanceBetween(handlerMover, target);
  const totalSeconds = getSecondsToRun(handler, total, false, rc);
  const reaction = Math.max(config.DRIVE_REACTION_MIN, config.DRIVE_REACTION_SECONDS + (getRating(handler, "ballHandling", rc) - getRating(defender, "perimeterDefense", rc)) * config.DRIVE_REACTION_PER_RATING);
  // After a switch (27 Dec) the screen is still there (the screener rolls or pops), but nobody has to get round it: the route, the gap and the detour are those of a drive without one.
  const blocking = screen !== undefined && screen.switched !== true && screen.slip !== true && screen.under !== true ? screen : undefined;
  // Not offset: he cuts every drive off at the first point he can (DRIVE_LEAD_FEET ahead); offset: the race decides.
  const cutOff = unopposed === true ? null : (isOffset(context, blocking) ? findCutOff(context, target, blocking, reaction) : stepToward(handlerMover, target, config.DRIVE_LEAD_FEET));
  const start = { x: handlerMover.x, y: handlerMover.y };
  const geometry = { side, target, targetZone: zoneOf(target), totalSeconds, reaction, screen, start, defenderStart: { x: defenderMover.x, y: defenderMover.y }, stopped: cutOff !== null };
  if (cutOff !== null) {
    // Cut off (Ola, 26 Dec): he attacks along the path (at least DRIVE_MIN_STOP_RUN_FEET), the defender backpedals in front of him, they collide, and both end back where
    // they started: no closer to the rim.
    const excursion = Math.min(total, Math.max(distanceBetween(start, cutOff), config.DRIVE_MIN_STOP_RUN_FEET));
    geometry.turn = stepToward(handlerMover, target, excursion);
    const length = distanceBetween(start, geometry.turn) || 1;
    geometry.defenderTurn = { x: geometry.turn.x + ((geometry.turn.x - start.x) / length) * MIN_SEPARATION_FEET, y: geometry.turn.y + ((geometry.turn.y - start.y) / length) * MIN_SEPARATION_FEET };
    // He ends on the handler, as close as the floor allows (Ola, 27 Dec 22:44: the handler has picked up the ball and the defender is on him), on the side toward the rim.
    geometry.defenderEnd = getPickedUpDefenderEnd(context, start, geometry.turn, handler.id, defender.id);
    return geometry;
  }
  // Beaten: the defender runs after him for the whole drive, from his reaction (a screen costs him feet), and ends at least MIN_SEPARATION_FEET from the finish.
  const defenderRun = getReachInSeconds(defender, Math.max(0, totalSeconds - reaction), true, rc) - (blocking === undefined ? 0 : blocking.gapFeet + getRouteFeet(defenderMover, target, blocking) - distanceBetween(defenderMover, target));
  geometry.defenderWish = keepApart(stepToward(defenderMover, target, Math.max(0, defenderRun)), target, MIN_SEPARATION_FEET);
  geometry.handlerVia = blocking === undefined ? getDetourPoint(handlerMover, target, defenderMover, config.DRIVE_DETOUR_TRIGGER_FEET, config.DRIVE_DETOUR_FEET) : getFarSidePoint(blocking.point, defenderMover, config.DRIVE_DETOUR_FEET);
  geometry.defenderVia = blocking === undefined ? null : getFarSidePoint(blocking.point, defenderMover, screenConfig.SCREEN_OVER_FEET);
  return geometry;
}

// The duties every drive starts with: the handler's defender (he closes out) and, with a screen, the screener's defender (he follows his man to the roll spot).
function getBaseAssignments(context, geometry) {
  const { handler, defender } = getPlayers(context);
  const screen = geometry.screen;
  const onBall = geometry.stopped
    ? { id: defender.id, kind: "closeout", to: geometry.defenderEnd, via: geometry.defenderTurn, exact: true }
    : { id: defender.id, kind: "closeout", to: geometry.defenderWish, via: geometry.defenderVia, delay: geometry.reaction, minSeconds: Math.max(0, geometry.totalSeconds - geometry.reaction) };
  const list = [{ id: defender.id, kind: "onBall", man: handler.id, intention: onBall }];
  if (screen !== undefined) {
    const rollSeconds = getSecondsToRun(context.offense.byId[screen.screenerId], distanceBetween(context.floor.byId[screen.screenerId], screen.rollSpot), false, context.ratingContext);
    // A hedge (27 Dec): his defender stepped out at the handler, so he gets back to the roller `followDelay` seconds late and ends that much farther from him.
    const follow = getFollowIntention(context, screen.screenerId, screen.rollSpot, Math.max(0, Math.max(geometry.totalSeconds, rollSeconds) - (screen.followDelay === undefined ? 0 : screen.followDelay)));
    list.push({ id: follow.id, kind: "follow", man: screen.screenerId, intention: follow });
  }
  return list;
}

// The intentions of a drive, by priority: the handler, his defender, the screener, the screener's defender. The links of the help chain are added after (extendPlan).
// The men who react stand for their reaction first (the defender his reaction to the drive, the others HELP_REACTION_SECONDS) and then run for the rest of the drive.
function getIntentions(context, geometry, assignments) {
  const { handler } = getPlayers(context);
  const screen = geometry.screen;
  const handlerIntention = geometry.stopped
    ? { id: handler.id, kind: "drive", to: geometry.start, via: geometry.turn, exact: true }
    : { id: handler.id, kind: "drive", to: geometry.target, via: geometry.handlerVia, minSeconds: geometry.totalSeconds };
  const list = [handlerIntention, assignments[0].intention];
  if (screen !== undefined) {
    list.push({ id: screen.screenerId, kind: "roll", to: screen.rollSpot }, assignments[1].intention);
  }
  return list;
}

// The moves of a link of the help chain: the helper (order 0) and the defenders who cover the man the one before him left. Each starts one HELP_CHAIN_STEP_SECONDS after
// the one before and runs for the rest of the drive.
function linkIntention(geometry, link) {
  const delay = config.HELP_REACTION_SECONDS + link.order * config.HELP_CHAIN_STEP_SECONDS;
  return { id: link.id, kind: link.kind === "help" ? "help" : "rotate", to: link.to, delay, minSeconds: Math.max(0, geometry.totalSeconds - delay) };
}

function getContacts(context, geometry) {
  const { handler, defender } = getPlayers(context);
  const contacts = [[handler.id, defender.id]];
  if (geometry.screen !== undefined) {
    // The screener and the men he screened may touch at the screen; when he goes on to another place (a roll or a pop) they only pass each other and the ends stay clear.
    const staying = geometry.screen.end === undefined || geometry.screen.end.spot === geometry.screen.point;
    contacts.push(staying ? [geometry.screen.screenerId, defender.id] : [geometry.screen.screenerId, defender.id, "brush"], staying ? [geometry.screen.screenerId, handler.id] : [geometry.screen.screenerId, handler.id, "brush"]);
    contacts.push([geometry.screen.screenerId, context.matchup[geometry.screen.screenerId], "brush"]); // the roller and his own defender brush past each other (the ends stay clear)
  }
  return contacts;
}

// The plan with its moves made, from the record of assignments. `plan.duties` is the record by id; `plan.covering` says for every offensive player who covers him when the
// drive is over (his own defender, unless a "cover" link moved over to him), which the kick-out reads; `plan.links` is the help chain of it (kind "help" or "cover") with
// where each ends and how near the handler's end.
function summarize(context, geometry, choreography, assignments, closeouts) {
  const { handler, defender } = getPlayers(context);
  const endOf = function (id) {
    const move = choreography.moves.find(function (m) { return m.id === id; });
    return move === undefined ? null : move.to;
  };
  const end = endOf(handler.id);
  const defenderEnd = endOf(defender.id);
  const covering = { ...context.matchup };
  const duties = {};
  for (const assignment of assignments) {
    duties[assignment.id] = assignment;
    if (assignment.kind === "cover") {
      covering[assignment.covers] = assignment.id;
    }
  }
  const links = assignments.filter(function (a) { return a.order !== undefined; }).map(function (a) {
    const linkEnd = endOf(a.id);
    return { id: a.id, kind: a.kind, man: a.man, covers: a.covers, order: a.order, end: linkEnd, gap: distanceBetween(linkEnd, end) };
  });
  return {
    side: geometry.side, targetZone: geometry.targetZone, assignments, duties, stopped: geometry.stopped, screen: geometry.screen, choreography, seconds: choreography.seconds,
    end, defenderEnd, separation: distanceBetween(defenderEnd, end),
    links, covering, helper: links.length === 0 ? null : links[0], closeouts,
    after: function (id) { return endOf(id); },
  };
}

// The drive with nobody helping.
export function composeNone(context, geometry) {
  const assignments = getBaseAssignments(context, geometry);
  return summarize(context, geometry, planChoreography(context, getIntentions(context, geometry, assignments), getContacts(context, geometry)), assignments, new Map());
}

// The same plan with one more link: his move is added to the choreography of the plan (a later figure never changes an earlier one's path).
export function extendPlan(context, geometry, plan, link) {
  const assignment = { id: link.id, kind: link.kind, man: link.man, covers: link.covers, order: link.order, intention: linkIntention(geometry, link) };
  const choreography = planChoreography(context, [assignment.intention], getContacts(context, geometry), undefined, plan.choreography);
  return summarize(context, geometry, choreography, plan.assignments.concat([assignment]), plan.closeouts);
}

// The off-ball defenders who could help (those with no duty yet, `plan.duties`): their man is within HELP_MAX_MAN_DISTANCE_FEET of the rim and not in the strong-side corner (the NBA rule). Where each wants to go
// is as far toward the finish as his speed takes him while the drive runs.
export function getHelperCandidates(context, geometry, plan) {
  const floor = context.floor;
  const strongSign = Math.sign(floor.byId[context.handlerId].x);
  const candidates = [];
  for (const mover of floor.movers) {
    if (mover.side !== "defense" || plan.duties[mover.id] !== undefined) {
      continue;
    }
    const man = floor.byId[mover.assignment.manId];
    const manZone = zoneOf(man);
    const strongCorner = (manZone === "cornerLeft" || manZone === "cornerRight") && Math.sign(zones[manZone].x) === strongSign;
    if (distanceBetween(man, zones.rim) > config.HELP_MAX_MAN_DISTANCE_FEET || (config.HELP_NOT_FROM_STRONG_CORNER && strongCorner)) {
      continue;
    }
    const reach = getReachInSeconds(context.defense.byId[mover.id], Math.max(0, geometry.totalSeconds - config.HELP_REACTION_SECONDS), false, context.ratingContext) * getSchemeRow(context).helpReachScale;
    candidates.push({ id: mover.id, man: man.id, kind: "help", order: 0, to: keepApart(keepApart(stepToward(mover, geometry.target, reach), geometry.target, MIN_SEPARATION_FEET), geometry.defenderWish, MIN_SEPARATION_FEET) });
  }
  return candidates;
}

// The candidates in the order they decide: the one whose wish is nearest the finish first.
export function getOrderedCandidates(context, geometry, plan) {
  return getHelperCandidates(context, geometry, plan).sort(function (a, b) { return distanceBetween(a.to, geometry.target) - distanceBetween(b.to, geometry.target); });
}
