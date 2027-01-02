import { toSeconds } from "../core/clock.js";
import { getOpenFeet } from "../hex/hexGrid.js";
import { getContestFeet } from "../movers/contestFeet.js";
import { PASS_VALUE_FACTOR } from "../../../data/match/outcomeConfig.js";
import { SHOOT_OWN_OPEN_FEET } from "../../../data/match3/driveAndKickConfig.js";
import * as timeConfig from "../../../data/match3/timeConfig.js";
import { zoneOf } from "../movers/geometry.js";
import { getTileToward } from "../movers/tileToward.js";
import { planChoreography, applyChoreography, writeChoreography } from "../movers/choreography.js";
import { snapshotFloor } from "../movers/moverModel.js";
import { addFrame, pushEvent } from "../events/eventWriter.js";
import { getPassChances, resolvePass, canLob, getPassUnits } from "../drive/passing.js";
import { getShotOdds, getShotKindAt, SHOT_POINTS } from "./shotOdds.js";
import { getDefendersNow } from "../movers/defendersNow.js";
import { pickNext } from "./nextPick.js";
import { getSeenTeammates } from "./vision.js";
import { getCatchDriveValue } from "./catchDrive.js";
import { getZoneCardValue } from "./zoneValue.js";
import { getShotWorth } from "./shotWorth.js";
import { getRating } from "../core/ratings.js";
import { getCloseoutReach } from "../movers/closeoutTime.js";

// Rules (rule-inventory): POS-28.
// The pass play. The handler passes to a teammate he sees (plays/vision.js). A pass is worth the better of the receiver's catch-and-shoot, his catch-drive and what his card opens from his zone (plays/zoneValue.js), after
// his defender has closed out (POS-15), times the chance it is completed and PASS_VALUE_FACTOR. When it is completed the receiver's defender closes out, the receiver is the handler
// from then on (`caught`, the passer gets the assist on his shot), and he picks again between his shot, his drives and another pass. There is no cap on the passes of a possession:
// every pass costs clock, and the shot clock ends the chain. A bad pass is the pass layer's (drive/passing.js): it may hit a defender in its way, or leave the court.

// The receiver's defender closes out toward him as far as his speed takes him in the time of the pass, not into anybody else; the receiver is the one he may come up to (the
// handler and his defender may be 1.0 ft apart), so he is the one ignored as a body, and the passer is a body like the rest.
function getCloseoutEnd(context, defenderId, place, from) {
  const reach = getCloseoutReach(context.defense.byId[defenderId], from, place, context.ratingContext);
  return getTileToward(context, context.floor.byId[defenderId], place, reach);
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
  const closeout = getCloseoutEnd(context, defenderId, place, from);
  const open = getContestFeet(closeout, place);
  const chance = getShotOdds(receiver, kind, { defenderDistance: open, defender, defenders: defendersNow, caught: true, place, zone: zoneOf(place), lob: asLob, passer: context.offense.byId[handlerId] }, rc);
  const ownChance = getShotOdds(receiver, kind, { defenderDistance: SHOOT_OWN_OPEN_FEET, defender, defenders: [], caught: true, zone: zoneOf(place), lob: asLob, passer: context.offense.byId[handlerId] }, rc);
  const { complete } = getPassChances(context, context.offense.byId[handlerId], from, place, defendersNow, receiverId, asLob);
  const catchShot = getShotWorth(chance, receiver, kind, { defenderDistance: open, defender, defenders: defendersNow, place }, context);
  const catchDrive = getCatchDriveValue(context, receiver, closeout, defendersNow);
  // What his card opens from where he stands (the zone table, plays/zoneValue.js): the post entry, the face-up, the iso, the step-back.
  const card = getZoneCardValue(context, receiverId, place);
  const cardWorth = card === null ? 0 : card.value;
  const worth = Math.max(catchShot, catchDrive, cardWorth);
  // Pass IQ (basketball-logic.md section 1): the passer sees how open the man is and how hard the pass is in the share his passIQ gives; his own strengths and the pass itself he sees in full.
  return {
    id: (asLob ? "lob:" : "pass:") + receiverId, value: complete * worth * PASS_VALUE_FACTOR, own: Math.max(worth, card === null ? 0 : card.own, Math.max(chance, ownChance) * SHOT_POINTS[kind]) * PASS_VALUE_FACTOR,
    iq: getRating(context.offense.byId[handlerId], "passIQ", rc),
    cost: getPassUnits(from, place) + (cardWorth > Math.max(catchShot, catchDrive) ? card.cost : timeConfig.SHOT_UNITS), detail: { receiverId, kind, card: cardWorth > Math.max(catchShot, catchDrive) ? card.playId : null, open: Math.round(open * 10) / 10, chance, complete, lob: asLob, drive: catchDrive > catchShot },
  };
}

function options(context) {
  const defendersNow = getDefendersNow(context);
  // A man at the rim with the lob finisher card can be thrown a lob or a regular pass: two options.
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
    return { end: "turnover", points: 0 };
  }
  const defenderId = context.matchup[receiverId];
  const frameBefore = addFrame(helpers.log, snapshotFloor(context.floor, helpers.log.attackDir));
  const plan = planChoreography(context, [{ id: defenderId, kind: "closeout", to: getCloseoutEnd(context, defenderId, place, from), minSeconds: toSeconds(getPassUnits(from, place)) }], { settle: true });
  const event = pushEvent(helpers.log, "catch", receiverId, { passerId, defenderId });
  event.fromFrameId = frameBefore;
  event.moves = writeChoreography(helpers.log, plan);
  applyChoreography(context.floor, plan);
  context.floor.ball.holder = receiverId;
  delete context.floor.ball.point;
  event.openFeet = Math.round(getOpenFeet(context.floor.byId[defenderId], context.floor.byId[receiverId]) * 10) / 10;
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
