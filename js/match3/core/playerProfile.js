import { getRating } from "./ratings.js";
import { playtypes } from "../../../data/player/playtypes.js";
import { getStatNames, hasStat } from "./statRegistry.js";
import { getHeightRating } from "../../generation/size.js";
import * as raceConfig from "../../../data/match/raceConfig.js";

// The player profile (slice 2, 26 Dec; Ola: stats are stable in a game, only small modifiers move them, so what a player is good and bad at is worked out once, not in
// every calculation). A profile holds, for one player in one rating context, his ratings through the modifier stack (the same numbers getRating gives, kept), his strength
// at each play type (0 to 1, the weighted share of the card's stats, data/player/playtypes.js) and his speed numbers.
//
// The rule that keeps it honest: a profile belongs to the context object it was made for. The flow layer makes a NEW context object whenever something moves a rating
// (a new possession, a change of morale, fatigue or injury); a profile made for an older context is never used, it is made again. Nothing is stored on the player.
// Calibration (docs/planned/basketball-logic.md section 8) reads strengths and gaps from here.

const held = new WeakMap();

function normalize(rating) {
  return Math.min(1, Math.max(0, (rating - 25) / (99 - 25)));
}

function makeProfile(player, context) {
  const ratings = new Map();
  const strengths = new Map();
  const profile = {
    player,
    context,
    // A rating of this player, through the modifier stack, worked out at the first ask.
    get: function (stat) {
      let value = ratings.get(stat);
      if (value === undefined) {
        // "height" on a play type card means the height as a rating (data/player/playtypes.js); it is a size, no modifier moves it.
        value = stat === "height" ? getHeightRating(player.height) : getRating(player, stat, context);
        ratings.set(stat, value);
      }
      return value;
    },
    // How good he is at a play type, 0 to 1: the weights of the card times his normalised stats.
    strength: function (playtypeId) {
      let value = strengths.get(playtypeId);
      if (value === undefined) {
        let total = 0;
        let weights = 0;
        for (const [stat, weight] of Object.entries(playtypes[playtypeId].stats)) {
          total += weight * normalize(profile.get(stat));
          weights += weight;
        }
        value = total / weights;
        strengths.set(playtypeId, value);
      }
      return value;
    },
  };
  const quickness = profile.get("lateralQuickness") - raceConfig.RACE_REFERENCE_RATING;
  profile.speed = {
    top: raceConfig.RACE_TOP_SPEED + (profile.get("speed") - raceConfig.RACE_REFERENCE_RATING) * raceConfig.RACE_TOP_SPEED_PER_SPEED_POINT,
    turn: Math.max(raceConfig.RACE_TURN_MIN_SECONDS, raceConfig.RACE_TURN_SECONDS - quickness * raceConfig.RACE_TURN_SECONDS_PER_QUICKNESS),
    accel: Math.max(raceConfig.RACE_ACCEL_MIN_SECONDS, raceConfig.RACE_ACCEL_SECONDS - quickness * raceConfig.RACE_ACCEL_SECONDS_PER_QUICKNESS),
  };
  return profile;
}

export function getProfile(player, context) {
  const profile = held.get(player);
  if (profile !== undefined && profile.context === context) {
    return profile;
  }
  const made = makeProfile(player, context);
  held.set(player, made);
  return made;
}

// Works out the profiles of a list of players at once (at tip-off, or when the context is made new): every stat the registry knows and every play type's strength.
export function buildProfiles(players, context) {
  return players.map(function (player) {
    const profile = getProfile(player, context);
    for (const stat of getStatNames()) {
      if (player[stat] !== undefined) {
        profile.get(stat);
      }
    }
    // A play type that names a stat the registry does not know yet (the foul magnet's foulDrawing: the foul stats come with the foul layer) is left out until it does.
    for (const id of Object.keys(playtypes)) {
      if (Object.keys(playtypes[id].stats).every(function (stat) { return stat === "height" || hasStat(stat); })) {
        profile.strength(id);
      }
    }
    return profile;
  });
}
