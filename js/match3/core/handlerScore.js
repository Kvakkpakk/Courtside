import { getRating } from "./ratings.js";
import { HANDLER_SCORE_WEIGHTS } from "../../../data/match3/flowConfig.js";

// Rules (rule-inventory): POS-01.
// Who handles the ball best (POS-01): the score is ballHandling, passing and passIQ in the proportions of HANDLER_SCORE_WEIGHTS, read through the rating accessor. The one place the
// engine asks "the best ball handler" (the bring-up man, the handler of a slice possession, the inbound roles).
export function getHandlerScore(player, ratingContext) {
  return Object.keys(HANDLER_SCORE_WEIGHTS).reduce(function (sum, stat) { return sum + HANDLER_SCORE_WEIGHTS[stat] * getRating(player, stat, ratingContext); }, 0);
}

// The player with the highest score among `players` (the first of equals).
export function getBestHandler(players, ratingContext) {
  return players.reduce(function (best, player) { return getHandlerScore(player, ratingContext) > getHandlerScore(best, ratingContext) ? player : best; });
}
