import { distanceBetween } from "./geometry.js";
import { getReachInSeconds } from "./moverSpeed.js";
import { getRating } from "../core/ratings.js";
import { MIN_RATING, MAX_RATING } from "../../../data/player/playerConfig.js";
import * as passConfig from "../../../data/match3/passConfig.js";

// The seconds a defender has to close out on a receiver (28 Dec, Ola: option A): the ball's flight from the passer to the receiver, plus the time the shot takes to leave the hand after
// the catch, less his reaction to the pass. Never below 0.
export function getCloseoutSeconds(passerPlace, receiverPlace) {
  const flight = distanceBetween(passerPlace, receiverPlace) / passConfig.BALL_FEET_PER_SECOND;
  return Math.max(0, flight + passConfig.CLOSEOUT_AFTER_CATCH_SECONDS - passConfig.CLOSEOUT_REACTION_SECONDS);
}

// How far the defender gets in that time (28 Dec, Ola: a high defensive IQ positions better): a smart defender is already moving toward the likely receiver when the ball is thrown, so he has a share of
// the acceleration already (`headStart`, 0 to CLOSEOUT_IQ_HEAD_START at the top rating, 0 at the bottom). The shot odds no longer carry an IQ term; this is where IQ counts for the contest.
export function getCloseoutReach(defender, passerPlace, receiverPlace, ratingContext) {
  const share = Math.min(1, Math.max(0, (getRating(defender, "defensiveIQ", ratingContext) - MIN_RATING) / (MAX_RATING - MIN_RATING)));
  return getReachInSeconds(defender, getCloseoutSeconds(passerPlace, receiverPlace), false, ratingContext, share * passConfig.CLOSEOUT_IQ_HEAD_START);
}
