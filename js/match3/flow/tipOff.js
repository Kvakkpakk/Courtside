import { getRating, canRead } from "../core/ratings.js";
import { placeOnHex } from "../hex/hexPlace.js";
import { roll } from "../core/rolls.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { spend } from "../core/clock.js";
import { createFloor, addAttacker, addDefender, snapshotFloor } from "../movers/moverModel.js";
import { addFrame, pushEvent } from "../events/eventWriter.js";
import { getBringUpId } from "./entryRoles.js";
import { getBestHandler } from "../core/handlerScore.js";
import { runBringUp } from "./advance.js";
import * as tipConfig from "../../../data/match/tipOffConfig.js";
import * as timeConfig from "../../../data/match3/timeConfig.js";
import { TIP_SPOTS } from "../../../data/match3/tipSpotsConfig.js";

// The jump ball (docs/planned/flow-plan.md, "The tip-off"; rule-inventory GAME-05; match.md "the tip-off"). Each team sends the player of its lineup with the best tip score (height,
// wingspan, vertical, offensive rebounding); the higher score plus luck wins the tip and his team has the ball. The opening tip and every overtime are jump balls; quarters 2 and 3
// start for the team that lost the opening tip, quarter 4 for the winner (an inbound from the sideline: `getPeriodStarter`).

// A player's tip score, without luck. The sizes are in centimetres (height and wingspan above their references), the two ratings through the accessor.
export function getTipScore(player, ratingContext) {
  const reach = player.wingspan === undefined ? 0 : (player.wingspan - tipConfig.TIP_WINGSPAN_REFERENCE_CM) * tipConfig.TIP_POINTS_PER_WINGSPAN_CM;
  const vertical = canRead(player, "vertical") ? getRating(player, "vertical", ratingContext) : 0;
  const board = canRead(player, "offensiveRebounding") ? getRating(player, "offensiveRebounding", ratingContext) : 0;
  return (player.height - tipConfig.TIP_HEIGHT_REFERENCE_CM) * tipConfig.TIP_POINTS_PER_CM + reach + vertical * tipConfig.TIP_VERTICAL_WEIGHT + board * tipConfig.TIP_OFFENSIVE_REBOUNDING_WEIGHT;
}

// The jumper of a lineup: the best tip score.
export function getJumper(players, ratingContext) {
  return players.reduce(function (jumper, player) { return getTipScore(player, ratingContext) > getTipScore(jumper, ratingContext) ? player : jumper; });
}

// Who wins the jump ball. `sides` = { home: players, away: players } (the five on the floor of each); `period` keys the luck, so each overtime has its own. A tie goes to home.
// Returns { side, winnerId, loserId }.
export function getTipOff(sides, seed, possession, period, ratingContext) {
  const jumpers = {};
  const scores = {};
  for (const key of ["home", "away"]) {
    jumpers[key] = getJumper(sides[key], ratingContext);
    const luck = (roll(seed, possession, ROLL_NAMES.TIP_LUCK, jumpers[key].id, period) * 2 - 1) * tipConfig.TIP_LUCK_POINTS;
    scores[key] = getTipScore(jumpers[key], ratingContext) + luck;
  }
  const side = scores.home >= scores.away ? "home" : "away";
  return { side, winnerId: jumpers[side].id, loserId: jumpers[side === "home" ? "away" : "home"].id };
}

// The team that starts a period by the tip rule: period 1 and 4 the opening winner, 2 and 3 the other (overtimes have their own jump ball: null).
export function getPeriodStarter(period, openingWinnerSide) {
  if (period > 4) {
    return null;
  }
  const other = openingWinnerSide === "home" ? "away" : "home";
  return period === 2 || period === 3 ? other : openingWinnerSide;
}

// The floor at the jump ball: the two jumpers at the centre, the other eight around the circle, the teams alternating. The attacker's frame of the team that has the ball
// after the tip (it wins the tip, so the floor is built for it): `setup.offense.assignment` are its five, `setup.matchup` maps each of them to his defender.
export function makeTipFloor(setup, winnerJumperId, loserJumperId) {
  const floor = createFloor();
  for (const id of setup.offense.assignment) {
    addAttacker(floor, id, "top");
  }
  for (const id of setup.offense.assignment) {
    addDefender(floor, setup.matchup[id], id, false);
  }
  const place = function (mover, point) { placeOnHex(floor, mover, point); mover.heading = 0; };
  const defenders = setup.offense.assignment.map(function (id) { return setup.matchup[id]; });
  const around = TIP_SPOTS.around;
  let offenseIndex = 0;
  let defenseIndex = 0;
  for (const id of setup.offense.assignment) {
    place(floor.byId[id], id === winnerJumperId ? TIP_SPOTS.winner : around.offense[offenseIndex++ % around.offense.length]);
  }
  for (const id of defenders) {
    place(floor.byId[id], id === loserJumperId ? TIP_SPOTS.loser : around.defense[defenseIndex++ % around.defense.length]);
  }
  floor.ball.holder = null;
  floor.ball.point = { x: TIP_SPOTS.centre.x, y: TIP_SPOTS.centre.y };
  return floor;
}

// The man the tap goes to: the bring-up man (the coach's pick, else the best handler), who stands on one of the tiles round the circle. A jumper may not catch the ball until a
// non-jumper has touched it (NBA rule 6), so when the bring-up man is the winner himself the tap goes to the best handler of the other four.
export function getTapReceiverId(setup, ratingContext) {
  const bringUpId = getBringUpId(setup, ratingContext);
  if (bringUpId !== setup.tip.winnerId) {
    return bringUpId;
  }
  const others = setup.offense.players.filter(function (player) { return setup.offense.assignment.includes(player.id) && player.id !== setup.tip.winnerId; });
  return getBestHandler(others, ratingContext).id;
}

// The way into the possession after a jump ball (the `advance` of the possession): the toss and the tap cost the units, the winner taps to a teammate on a tile round the circle (`getTapReceiverId`: the bring-up man, never the winner
// himself), who has the ball from there; the entry goes on as after a rebound (advance.js). The tap is not rolled: the winner of the tip decides where it goes.
export function runTipOff(context, setup) {
  const floor = context.floor;
  const winnerId = setup.tip.winnerId;
  const toId = getTapReceiverId(setup, context.ratingContext);
  spend(context.clock, timeConfig.TIP_UNITS);
  const event = pushEvent(context.log, "tip", winnerId, { loserId: setup.tip.loserId, toId, units: timeConfig.TIP_UNITS });
  floor.ball.holder = toId;
  delete floor.ball.point;
  event.frameId = addFrame(context.log, snapshotFloor(floor, context.log.attackDir));
  context.handlerId = toId;
  // The man the tap went to is the bring-up man of this possession (the next in line when the designated one is the winner), so there is no outlet pass.
  return runBringUp(context, { ...setup, how: "tip", offense: { ...setup.offense, bringUpId: toId } });
}
