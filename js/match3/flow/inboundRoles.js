import { getRating } from "../core/ratings.js";
import { getBestHandler } from "../core/handlerScore.js";
import { getProfile } from "../core/playerProfile.js";
import { getBringUpId } from "./entryRoles.js";
import { INBOUND_SPOTS, INBOUND_HANDLING_SHARE, SIDELINE_Y_MIN, SIDELINE_Y_MAX, COURT_Y_MIN, COURT_Y_MAX } from "../../../data/match3/inboundSpotsConfig.js";

// Who stands where at an inbound (rule-inventory INB-01, match.md "the inbound"): the best ball handler cannot inbound; the inbounder is the best passer less a share of his
// handling; the first receiver is the bring-up man (the coach's pick, else the best handler) unless he is the inbounder, then the best handler of the rest; the runner for the
// long pass is the fastest of the rest; two others fill the floor. Returns { inbounderId, handlerId, runnerId, secondId, otherIds }.
export function getInboundRoles(setup, ratingContext) {
  const players = setup.offense.players;
  const handling = function (player) { return getRating(player, "ballHandling", ratingContext); };
  const best = getBestHandler(players, ratingContext);
  const inbounder = players.filter(function (player) { return player.id !== best.id; }).reduce(function (top, player) {
    return getRating(player, "passing", ratingContext) - INBOUND_HANDLING_SHARE * handling(player) > getRating(top, "passing", ratingContext) - INBOUND_HANDLING_SHARE * handling(top) ? player : top;
  });
  const coachPick = getBringUpId(setup, ratingContext);
  const handlerId = coachPick !== inbounder.id ? coachPick : getBestHandler(players.filter(function (player) { return player.id !== inbounder.id; }), ratingContext).id;
  const rest = players.filter(function (player) { return player.id !== inbounder.id && player.id !== handlerId; });
  const runner = rest.reduce(function (top, player) { return getProfile(player, ratingContext).speed.top > getProfile(top, ratingContext).speed.top ? player : top; });
  const left = rest.filter(function (player) { return player.id !== runner.id; });
  const second = getBestHandler(left, ratingContext);
  return { inbounderId: inbounder.id, handlerId, runnerId: runner.id, secondId: second.id, otherIds: left.filter(function (player) { return player.id !== second.id; }).map(function (player) { return player.id; }) };
}

// The spot of everyone for a kind ("baseline" or "sideline"); `side` is -1 or 1 for the side the ball went out (sideline only). Returns { [id]: point }.
export function getInboundPlaces(kind, roles, side, spotY) {
  const spots = INBOUND_SPOTS[kind];
  const flip = spots.mirror && side < 0 ? -1 : 1;
  // A sideline inbound is taken at the spot nearest where the ball went out (NBA), so the formation shifts with it, the others kept on the court.
  const shift = kind === "sideline" && spotY !== undefined ? Math.min(SIDELINE_Y_MAX, Math.max(SIDELINE_Y_MIN, spotY)) - spots.inbounder.y : 0;
  const at = function (point) { return { x: point.x * flip, y: Math.min(COURT_Y_MAX, Math.max(COURT_Y_MIN, point.y + shift)) }; };
  const places = {};
  // The inbounder is out of bounds (behind the baseline, or on the sideline at the spot the ball went out): his place is not held on the court.
  places[roles.inbounderId] = { x: spots.inbounder.x * flip, y: spots.inbounder.y + shift };
  places[roles.handlerId] = at(spots.handler);
  places[roles.secondId] = at(spots.second);
  places[roles.runnerId] = at(spots.runner);
  roles.otherIds.forEach(function (id, index) { places[id] = at(spots.others[index]); });
  return places;
}
