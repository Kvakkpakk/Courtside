import { zones } from "../../data/match/zones.js";
import { toPictureY } from "../view/diagram.js";
import { DIAGRAM_MIN_X_FEET, DIAGRAM_WIDTH_FEET } from "../../data/match/diagramConfig.js";
import { COURT_TOP_ROOM_FEET, COURT_FULL_MIN_Y_FEET, COURT_LENGTH_FEET, COURT_DEFENDER_MIN_DRAW_FEET, COURT_DEFENDER_SIDE_PUSH, COURT_SPREAD_FEET, COURT_EDGE_MARGIN_FEET, COURT_SPREAD_ROUNDS, COURT_MIN_GAP_FEET, REFEREE_SPOTS, COURT_FREE_THROW, COURT_HUDDLE, COURT_BENCH, COURT_VIEW, COURT_TIP, COURT_BALL } from "../../data/match/courtViewConfig.js";

// Where everyone stands in a picture of the court (pure: no DOM, no clock). Moved out of the old court view (archive/court-v1/courtViewV1.js) unchanged in what it computes:
// the places of the ten players from an engine frame (defenders drawn clear of their men, the spread, the mirror), the free throw, the huddle, the jump ball, the benches,
// the coaches and the referees. The court model (courtTimeline.js) moves everyone between these places; the screen only draws them.

// The free throw: the shooter at the line; the other team in the spaces by the basket first, his own team in the next ones (COURT_FREE_THROW).
export function placeFreeThrow(entries, shooterId) {
  const shooter = entries.find((entry) => String(entry.id) === String(shooterId));
  const spot = (feet) => ({ x: feet[0], y: toPictureY(feet[1]) });
  shooter.place = spot(COURT_FREE_THROW.shooter);
  const others = entries.filter((entry) => entry !== shooter && entry.referee === undefined);
  const opponents = others.filter((entry) => entry.defense !== shooter.defense);
  const teammates = others.filter((entry) => entry.defense === shooter.defense);
  opponents.forEach((entry, index) => {
    entry.place = spot(COURT_FREE_THROW.opponents[index % COURT_FREE_THROW.opponents.length]);
  });
  teammates.forEach((entry, index) => {
    entry.place = spot(COURT_FREE_THROW.teammates[index % COURT_FREE_THROW.teammates.length]);
  });
}

// A timeout: the five of the team in a circle in front of its bench (COURT_BENCH, COURT_HUDDLE); the coach stands where he always stands, beside them.
export function placeHuddle(entries, teamKey, offenseKey, benchMirrored) {
  const at = { x: COURT_HUDDLE.centerX, y: toPictureY(COURT_BENCH[teamKey].y) };
  const center = benchMirrored ? { x: -at.x, y: COURT_MIRROR_Y - at.y } : at;
  const team = entries.filter((entry) => entry.referee === undefined && !entry.bench && (entry.defense ? offenseKey !== teamKey : offenseKey === teamKey));
  team.forEach((entry, index) => {
    const angle = (index / team.length) * Math.PI * 2 + Math.PI / 2;
    entry.place = { x: center.x + Math.cos(angle) * COURT_HUDDLE.radiusFeet, y: center.y + Math.sin(angle) * COURT_HUDDLE.radiusFeet };
  });
}

// A substitution: the new player takes the place of the one who goes off; the one who goes off is a bench player in the picture (his token walks to his seat, the new one's from
// his seat), see addBench.
export function applySubstitution(entries, stoppage) {
  const out = entries.find((entry) => String(entry.id) === String(stoppage.outId));
  if (out === undefined) {
    return;
  }
  entries.push({ id: stoppage.inId, place: out.place, defense: out.defense });
  entries.splice(entries.indexOf(out), 1);
}

// The benches (Ola): each team's players who are not on the court sit in a row on the bench at the right side line, and its coach stands in front of it. rosters: { home: [ids], away: [ids] }
// (everyone on the team); on: the ids that are on the court in the picture. Returns the entries (bench seats first, the coaches after).
export function createBenchEntries(context, on) {
  const result = [];
  for (const teamKey of ["home", "away"]) {
    const bench = (context.rosters === undefined ? [] : context.rosters[teamKey]).filter((id) => !on.has(String(id)));
    const centerY = toPictureY(COURT_BENCH[teamKey].y);
    bench.forEach((id, index) => {
      result.push({ id, place: { x: COURT_BENCH.seatX + (index % 2 === 0 ? -1 : 1) * COURT_BENCH.seatColumnFeet, y: centerY + (Math.floor(index / 2) - (Math.ceil(bench.length / 2) - 1) / 2) * COURT_BENCH.seatSpacingFeet }, defense: true, bench: true, teamKey, fixed: true });
    });
    const coach = context.coaches === undefined ? undefined : context.coaches[teamKey];
    if (coach !== undefined) {
      result.push({ id: "coach-" + teamKey, place: { x: COURT_BENCH.coachX, y: centerY }, defense: true, referee: coach, kit: context.kits[teamKey], teamKey, fixed: true, expression: context.coachExpression === undefined ? undefined : context.coachExpression[teamKey] });
    }
  }
  return result;
}

// Where the three referees stand for a play with the ball at a point (feet). They do not stand on the court (Ola, 24 Dec): the lead is behind the baseline, the center and the trail
// walk the side line outside it, level with the play, on the side away from the benches (outerSide: -1, or +1 in the picture that is mirrored). Spots in REFEREE_SPOTS.
export function getRefereePlaces(ball, maxY = COURT_LENGTH_FEET, outerSide = -1) {
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  const centerY = clamp(ball[1] - REFEREE_SPOTS.centerBehind, REFEREE_SPOTS.centerMin, COURT_LENGTH_FEET - 6);
  const trailY = clamp(Math.max(ball[1] + REFEREE_SPOTS.trailAhead, centerY + REFEREE_SPOTS.minGap), REFEREE_SPOTS.trailMin, maxY - 2);
  return [
    { x: outerSide * REFEREE_SPOTS.leadX, y: -REFEREE_SPOTS.behindBaseline },
    { x: outerSide * REFEREE_SPOTS.sideX, y: centerY },
    { x: outerSide * REFEREE_SPOTS.sideX, y: Math.max(trailY, centerY + REFEREE_SPOTS.minGap) },
  ];
}

// The drawn figures must not cover each other: a defender who is too close to another figure is moved out until the two fit (the attackers stay where they are;
// two defenders share the move). The room needed is wider than tall in the picture's terms: an ellipse of COURT_SPREAD_FEET around each figure. Only the drawing moves.
export function spreadFigures(entries) {
  const [halfWidth, halfHeight] = COURT_SPREAD_FEET;
  const minX = DIAGRAM_MIN_X_FEET + COURT_EDGE_MARGIN_FEET;
  const maxX = DIAGRAM_MIN_X_FEET + DIAGRAM_WIDTH_FEET - COURT_EDGE_MARGIN_FEET;
  for (let round = 0; round < COURT_SPREAD_ROUNDS; round += 1) {
    let moved = false;
    for (const entry of entries) {
      if (entry.fixed) {
        continue;
      }
      for (const other of entries) {
        // (An attacker stays where he is for a defender; two attackers on the same spot, which the set can give, share the move.)
        if (other === entry || other.fixed || (!entry.defense && other.defense)) {
          continue;
        }
        let dx = (entry.place.x - other.place.x) / halfWidth;
        let dy = (entry.place.y - other.place.y) / halfHeight;
        let distance = Math.hypot(dx, dy);
        if (distance >= 1) {
          continue;
        }
        // (Two figures on exactly the same spot: the one with the lower id steps to the left, the other to the right, a whole ellipse apart.)
        let along = distance;
        if (distance < 0.01) {
          dx = String(entry.id) < String(other.id) ? -1 : 1;
          dy = 0;
          along = 1;
          distance = 0;
        }
        // Out to the edge of the ellipse (a defender against a defender: each takes half).
        const share = other.defense === entry.defense ? 0.5 : 1;
        const gap = (1 - distance) * share;
        entry.place = {
          x: Math.min(maxX, Math.max(minX, entry.place.x + (dx / along) * gap * halfWidth)),
          y: entry.place.y + (dy / along) * gap * halfHeight,
        };
        moved = true;
      }
    }
    if (!moved) {
      break;
    }
  }
  // The spread is a soft push and one figure can be pushed into another by a third (a defender in a crowd goes back into his man): a last, hard pass keeps every two figures at least
  // COURT_MIN_GAP_FEET apart, the defender (or the one with the higher id) stepping to the side.
  for (let round = 0; round < COURT_SPREAD_ROUNDS; round += 1) {
    let moved = false;
    for (const entry of entries) {
      if (entry.fixed) {
        continue;
      }
      for (const other of entries) {
        if (other === entry || other.fixed || (!entry.defense && other.defense)) {
          continue;
        }
        const dx = entry.place.x - other.place.x;
        const dy = entry.place.y - other.place.y;
        const distance = Math.hypot(dx, dy);
        if (distance >= COURT_MIN_GAP_FEET) {
          continue;
        }
        // (Exactly on top of each other: sideways, the lower id to the left.)
        const away = distance < 0.01 ? { x: String(entry.id) < String(other.id) ? -1 : 1, y: 0 } : { x: dx / distance, y: dy / distance };
        const share = other.defense === entry.defense ? 0.5 : 1;
        const push = (COURT_MIN_GAP_FEET - distance) * share;
        entry.place = { x: Math.min(maxX, Math.max(minX, entry.place.x + away.x * push)), y: entry.place.y + away.y * push };
        moved = true;
      }
    }
    if (!moved) {
      break;
    }
  }
}

export function getDefenderPlace(frame, defender) {
  const [, realX, realY, manId] = defender;
  if (frame.positions !== undefined) {
    // Between the baskets the players are drawn where they are.
    return { x: realX, y: toPictureY(realY) };
  }
  let x = realX;
  let y = realY;
  const man = zones[frame.zones[manId]];
  if (man !== undefined) {
    const away = Math.hypot(x - man.x, y - man.y);
    if (away < COURT_DEFENDER_MIN_DRAW_FEET) {
      // Too close to show: step him out from his man, in the way he already leans, or toward the rim.
      const rim = zones.rim;
      let directionX = away > 0.1 ? (x - man.x) / away : rim.x - man.x;
      let directionY = away > 0.1 ? (y - man.y) / away : rim.y - man.y;
      // The figures are tall, so the defender is also pushed sideways (to the side he already leans, or toward the middle of the court): he is beside his man, not behind him.
      const side = Math.abs(directionX) > 0.15 ? Math.sign(directionX) : (man.x > 0 ? -1 : 1);
      directionX += side * COURT_DEFENDER_SIDE_PUSH;
      const length = Math.hypot(directionX, directionY) || 1;
      directionX /= length;
      directionY /= length;
      x = man.x + directionX * COURT_DEFENDER_MIN_DRAW_FEET;
      y = man.y + directionY * COURT_DEFENDER_MIN_DRAW_FEET;
    }
  }
  return { x, y: toPictureY(y) };
}

// The picture is wider and taller than the court (COURT_VIEW): room out of bounds for the benches, the coaches and the inbounder. The full court shows the whole length (the players of
// a frame that is further out than COURT_FULL_MIN_Y_FEET from the baseline, see courtPhase.js).
export const HALF_VIEWBOX = [COURT_VIEW.minX, COURT_VIEW.halfTop, COURT_VIEW.maxX - COURT_VIEW.minX, COURT_VIEW.halfBottom - COURT_VIEW.halfTop].join(" ");
// The picture is not turned around any more (Ola, 24 Dec): the home team attacks the near basket (bottom) and the away team the far one (top), as on a real court. A possession of the
// away team is the same drawing mirrored through the center of the court (x -> -x, y -> COURT_MIRROR_Y - y), and its half court view is the other half.
export const COURT_MIRROR_Y = 2 * toPictureY(COURT_LENGTH_FEET / 2);
// (The far half starts COURT_TOP_ROOM_FEET above the far baseline: the heads of the players under that basket need room.)
export const HALF_VIEWBOX_FAR = [COURT_VIEW.minX, COURT_MIRROR_Y - COURT_VIEW.halfBottom - COURT_TOP_ROOM_FEET, COURT_VIEW.maxX - COURT_VIEW.minX, COURT_VIEW.halfBottom - COURT_VIEW.halfTop].join(" ");
export function mirrorEntries(entries) {
  for (const entry of entries) {
    entry.place = { x: -entry.place.x, y: COURT_MIRROR_Y - entry.place.y };
  }
}
export const FULL_TOP = toPictureY(COURT_LENGTH_FEET) - COURT_TOP_ROOM_FEET;
// The view is wider on the side of the bench: with the bench on the left (it turns with the court, see turnCourt) the box is mirrored in x.
export function sideBox(box, benchMirrored) {
  if (!benchMirrored) {
    return box;
  }
  const [x, y, width, height] = box.split(" ").map(Number);
  return [-(x + width), y, width, height].join(" ");
}
export const FULL_VIEWBOX = [COURT_VIEW.minX, FULL_TOP, COURT_VIEW.maxX - COURT_VIEW.minX, COURT_VIEW.halfBottom - FULL_TOP].join(" ");

// The camera at the jump ball: the center circle with the benches at the sides, close enough to see the jump.
export const TIP_VIEWBOX = [COURT_VIEW.minX, toPictureY(COURT_TIP.centerY) - 24, COURT_VIEW.maxX - COURT_VIEW.minX, 48].join(" ");

// The jump ball (Ola): a frame with the winner's team as the "offense" and the other team as the "defense", all at the center; placeTip puts them in the circle.
// context.tip: { winnerId, loserId, ids: { home: [ids], away: [ids] } }.
export function makeTipFrame(context) {
  const tip = context.tip;
  const winnerKey = context.sideOf(tip.winnerId);
  const loserKey = winnerKey === "home" ? "away" : "home";
  const positions = {};
  for (const id of tip.ids[winnerKey]) {
    positions[id] = [0, COURT_TIP.centerY];
  }
  return { ball: tip.winnerId, positions, defenders: tip.ids[loserKey].map((id, index) => [id, 0, COURT_TIP.centerY, tip.ids[winnerKey][index]]), furthest: COURT_TIP.centerY };
}

// The two jumpers face each other in the center circle (the winner first), the others stand around it: the winner's team on one set of angles, the other team between them.
export function placeTip(entries, tip) {
  const centerY = toPictureY(COURT_TIP.centerY);
  const around = (angle) => ({ x: Math.cos((angle * Math.PI) / 180) * COURT_TIP.ringFeet, y: centerY - Math.sin((angle * Math.PI) / 180) * COURT_TIP.ringFeet });
  const people = entries.filter((entry) => entry.referee === undefined && !entry.bench);
  for (const [group, angles] of [[people.filter((entry) => !entry.defense), COURT_TIP.winnerAngles], [people.filter((entry) => entry.defense), COURT_TIP.loserAngles]]) {
    let index = 0;
    for (const entry of group) {
      const jumper = String(entry.id) === String(tip.winnerId) ? 0 : String(entry.id) === String(tip.loserId) ? 1 : -1;
      entry.place = jumper >= 0 ? { x: COURT_TIP.jumpers[jumper], y: centerY } : around(angles[index++ % angles.length]);
    }
  }
}

// The places of everyone in a frame, in feet as the engine has them (by id).
export function getNativePoints(frame) {
  const points = new Map();
  const offense = frame.positions !== undefined ? frame.positions : Object.fromEntries(Object.entries(frame.zones).map(([id, zoneId]) => [id, [zones[zoneId].x, zones[zoneId].y]]));
  for (const [id, [x, y]] of Object.entries(offense)) {
    points.set(String(id), [x, y]);
  }
  for (const defender of frame.defenders) {
    points.set(String(defender[0]), [defender[1], defender[2]]);
  }
  return points;
}

// true when this picture is the one before turned half a circle (the possession starts from where the last one left the players, seen from the other basket, see turnAround in
// js/match/courtPhase.js): they would be far from where they were, but close to where they were turned around.
export function isTurnedAround(before, now) {
  let straight = 0;
  let turned = 0;
  let count = 0;
  for (const [id, [x, y]] of now) {
    const old = before.get(id);
    if (old !== undefined) {
      straight += Math.hypot(x - old[0], y - old[1]);
      turned += Math.hypot(x + old[0], y - (COURT_LENGTH_FEET - old[1]));
      count += 1;
    }
  }
  return count >= 8 && straight / count > 12 && turned < straight * 0.5;
}

