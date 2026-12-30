import { spend } from "../core/clock.js";
import { PASS_VALUE_FACTOR } from "../../../data/match/outcomeConfig.js";
import { SHOOT_OWN_OPEN_FEET } from "../../../data/match3/driveAndKickConfig.js";
import * as timeConfig from "../../../data/match3/timeConfig.js";
import { distanceBetween, stepToward, zoneOf } from "../movers/geometry.js";
import { planChoreography, applyChoreography, writeChoreography, getClearEnd } from "../movers/choreography.js";
import { snapshotFloor } from "../movers/moverModel.js";
import { addFrame, pushEvent } from "../events/eventWriter.js";
import { getPassChances, resolvePass, canLob, getPassUnits } from "../drive/passing.js";
import { getShotOdds, getShotKindAt, SHOT_POINTS } from "./shotOdds.js";
import { getDefendersNow } from "../movers/defendersNow.js";
import { pickNext } from "./nextPick.js";
import { getSeenTeammates } from "./vision.js";
import { getRating } from "../core/ratings.js";
import { getCloseoutReach } from "../movers/closeoutTime.js";
import { distanceToRim } from "../movers/geometry.js";
import * as passConfig from "../../../data/match3/passConfig.js";

// Rules (rule-inventory): POS-28.
// The pass play (26 Dec; docs/planned/engine-v3-design.md "Pass play"). The handler passes to a teammate he sees (plays/vision.js). A pass is worth the receiver's catch-and-shoot after
// his defender has closed out (POS-15), times the chance it is completed and PASS_VALUE_FACTOR. When it is completed the receiver's defender closes out, the receiver is the handler
// from then on (`caught`, the passer gets the assist on his shot), and he picks again between his shot, his drives and another pass. There is no cap on the passes of a possession:
// every pass costs clock, and the shot clock ends the chain. A bad pass is the pass layer's (drive/passing.js): it may hit a defender in its way, or leave the court.

// The receiver's defender closes out toward him as far as his speed takes him in the time of the pass, not into anybody else; the receiver is the one he may come up to (the
// handler and his defender may be 1.0 ft apart), so he is the one ignored as a body, and the passer is a body like the rest.
function getCloseoutEnd(context, defenderId, receiverId, place, from) {
  const defender = context.defense.byId[defenderId];
  const now = context.floor.byId[defenderId];
  const reach = getCloseoutReach(defender, from, place, context.ratingContext);
  return getClearEnd(context, defenderId, stepToward(now, place, reach), [receiverId], []);
}

// What a pass to this teammate is worth, as the handler reads it (core/decide.js): `value` from the catch-and-shoot after the closeout, `own` from the same shot with nobody on him.
function getPassOption(context, receiverId, defendersNow, asLob) {
  const { handlerId } = context;
  const rc = context.ratingContext;
  const place = context.floor.byId[receiverId];
  const from = context.floor.byId[handlerId];
  const receiver = context.offense.byId[receiverId];
  const defenderId = context.matchup[receiverId];
  const defender = context.defense.byId[defenderId];
  const kind = getShotKindAt(place);
  const open = distanceBetween(getCloseoutEnd(context, defenderId, receiverId, place, from), place);
  const chance = getShotOdds(receiver, kind, { defenderDistance: open, defender, defenders: defendersNow, caught: true, zone: zoneOf(place), lob: asLob }, rc);
  const ownChance = getShotOdds(receiver, kind, { defenderDistance: SHOOT_OWN_OPEN_FEET, defender, defenders: [], caught: true, zone: zoneOf(place), lob: asLob }, rc);
  const { complete } = getPassChances(context, context.offense.byId[handlerId], from, place, defendersNow, receiverId, asLob);
  const catchShot = chance * SHOT_POINTS[kind];
  const catchDrive = getCatchDriveValue(context, receiver, defender, place, open, defendersNow);
  const worth = Math.max(catchShot, catchDrive);
  // Pass IQ (basketball-logic.md section 1): the passer sees how open the man is and how hard the pass is in the share his passIQ gives; his own strengths and the pass itself he sees in full.
  return {
    id: (asLob ? "lob:" : "pass:") + receiverId, value: complete * worth * PASS_VALUE_FACTOR, own: Math.max(worth, Math.max(chance, ownChance) * SHOT_POINTS[kind]) * PASS_VALUE_FACTOR,
    iq: getRating(context.offense.byId[handlerId], "passIQ", rc),
    cost: getPassUnits(from, place) + timeConfig.SHOT_UNITS, detail: { receiverId, kind, open: Math.round(open * 10) / 10, chance, complete, lob: asLob, drive: catchDrive > catchShot },
  };
}

// What the receiver's drive off the catch is worth, in points (his rim shot against the closing defender; see data/match3/passConfig.js).
function getCatchDriveValue(context, receiver, defender, place, open, defendersNow) {
  const reach = Math.min(1, Math.max(0, 1 - distanceToRim(place) / passConfig.CATCH_DRIVE_REACH_FEET));
  if (reach === 0) {
    return 0;
  }
  const chance = getShotOdds(receiver, "rim", { defenderDistance: open + passConfig.CATCH_DRIVE_BONUS_FEET, defender, defenders: defendersNow, caught: false, zone: "rim" }, context.ratingContext);
  return passConfig.CATCH_DRIVE_SHARE * reach * chance * SHOT_POINTS.rim;
}

function options(context) {
  const defendersNow = getDefendersNow(context);
  // A man at the rim with the lob finisher card can be thrown a lob or a regular pass (27 Dec, Ola): two options.
  return getSeenTeammates(context, context.handlerId).flatMap(function (receiverId) {
    const lobbed = canLob(context, receiverId, context.floor.byId[receiverId]);
    return lobbed ? [getPassOption(context, receiverId, defendersNow, false), getPassOption(context, receiverId, defendersNow, true)] : [getPassOption(context, receiverId, defendersNow, false)];
  });
}

// After the catch the receiver is on the ball: he picks again among every on-ball play (pickPlay.js), with the floor as the closeout left it.
function followUp(context, helpers) {
  context.step += 1;
  return pickNext(context, helpers);
}

// The pass to a teammate and his catch: the defender closes out (it runs during the pass, so the event carries the second of the pass), the ball is in the receiver's hands and he is
// the handler. Returns null when the pass was completed, else the end of the possession (a steal, a bad pass out of bounds).
export function passAndCatch(context, helpers, receiverId, asLob) {
  const passerId = context.handlerId;
  const place = { x: context.floor.byId[receiverId].x, y: context.floor.byId[receiverId].y };
  const from = { x: context.floor.byId[passerId].x, y: context.floor.byId[passerId].y };
  const chances = getPassChances(context, context.offense.byId[passerId], from, place, getDefendersNow(context), receiverId, asLob === true);
  const passed = resolvePass(context, helpers, { passerId, receiverId, from, to: place, chances });
  if (!passed.completed) {
    return passed.end === undefined ? { end: "turnover", points: 0 } : passed.end;
  }
  const defenderId = context.matchup[receiverId];
  const frameBefore = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
  const plan = planChoreography(context, [{ id: defenderId, kind: "closeout", to: getCloseoutEnd(context, defenderId, receiverId, place, from), minSeconds: getPassUnits(from, place) }], [[defenderId, receiverId]], { settle: true });
  const event = pushEvent(helpers.log, "catch", receiverId, { passerId, defenderId });
  event.fromFrameId = frameBefore;
  event.moves = writeChoreography(helpers.log, plan);
  applyChoreography(context.floor, plan);
  context.floor.ball.holder = receiverId;
  delete context.floor.ball.point;
  event.openFeet = Math.round(distanceBetween(context.floor.byId[defenderId], context.floor.byId[receiverId]) * 10) / 10;
  event.frameId = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
  context.handlerId = receiverId;
  context.caught = true;
  context.pickedUp = false;
  context.assistId = passerId;
  return null;
}

function resolve(context, optionId, helpers) {
  const lost = passAndCatch(context, helpers, Number(optionId.split(":")[1]), optionId.startsWith("lob:"));
  return lost !== null ? lost : followUp(context, helpers);
}

export const pass = {
  id: "pass",
  requires: function () {
    return true;
  },
  options,
  resolve,
  moves: function (result) {
    return result.moves || [];
  },
  events: ["pass", "catch", "turnover", "shot", "drive", "rebound"],
};
