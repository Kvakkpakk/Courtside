import { MIN_RATING, MAX_RATING } from "../../data/player/playerConfig.js";
import { playtypes } from "../../data/player/playtypes.js";
import { zones } from "../../data/match/zones.js";
import { clamp } from "../shared/utils.js";
import { calculatePlaytypeFit } from "../generation/loadoutGenerator.js";
import { getStatValue } from "../generation/size.js";
import * as config from "../../data/match/outcomeConfig.js";

const RIM = zones.rim;

// A rating from 0 (the lowest possible) to 1 (the highest possible).
export function normalizeRating(rating) {
  return clamp((rating - MIN_RATING) / (MAX_RATING - MIN_RATING), 0, 1);
}

function mix(from, to, amount) {
  return from + (to - from) * amount;
}

// The shot kind of a zone for a player who just shoots: three, mid, post or rim.
// Inside the paint only the rim zone is a finish at the rim. A shot from a block is a post shot (hook or fadeaway).
// Layups and dunks also come from cutters and rolling screeners, who go to the rim.
export function getShotKindOfZone(zoneId) {
  const shotType = zones[zoneId].shotType;
  if (shotType === "threePoint") {
    return "three";
  }
  if (shotType === "midRange") {
    return "mid";
  }
  return zoneId === "rim" ? "rim" : "post";
}

// The player's rating for a kind of shot, from the stat weights in the config.
export function getShotRating(player, kind) {
  let rating = 0;
  for (const [statName, weight] of Object.entries(config.shotStats[kind])) {
    rating += player[statName] * weight;
  }
  return rating;
}

// How good a card is for a player, from 0 to 1. A player without the card gets 0.
function getCardStrength(player, cardId) {
  if (!player.loadout.includes(cardId)) {
    return 0;
  }
  return normalizeRating(calculatePlaytypeFit(player, cardId));
}

// The bonus from the passive cards in the player's loadout for this kind of shot.
// situation.caught: he just received a pass. situation.afterPickAndRoll: it came out of a pick and roll.
function getPassiveBonus(player, kind, situation) {
  let bonus = 0;
  for (const [cardId, card] of Object.entries(config.passiveBonuses)) {
    const inZone = card.zones === undefined || card.zones.includes(situation.zone);
    const applies = inZone && card.kinds.includes(kind) && card.needs.every(function (need) {
      return situation[need];
    });
    if (applies) {
      bonus += card.bonus * getCardStrength(player, cardId);
    }
  }
  return bonus;
}

// How open the shot is, from 0 (defender on him) to 1 (fully open).
export function getOpenness(defenderDistanceFeet) {
  return clamp(defenderDistanceFeet / config.OPEN_DISTANCE_FEET, 0, 1);
}

// The best interiorDefense of the defenders standing near the rim (0 to 1, 0 if nobody is there) and how many stand there.
function getRimProtection(defenderPoints) {
  let best = 0;
  let crowd = 0;
  for (const point of defenderPoints) {
    const distance = Math.hypot(point.x - RIM.x, point.y - RIM.y);
    if (distance <= config.RIM_PROTECT_RADIUS_FEET) {
      best = Math.max(best, normalizeRating(point.player.interiorDefense));
      crowd++;
    }
  }
  return { best, crowd };
}

// The chance that a shot goes in.
// situation: { defenderDistance (feet), defender (player), defenderPoints [{x, y, player}], zone (of the shooter), caught, afterPickAndRoll, late }
export function getShotChance(shooter, kind, situation) {
  const range = config.shotChanceRange[kind];
  const rating = normalizeRating(getShotRating(shooter, kind));
  let chance = mix(range.atMinRating, range.atMaxRating, rating);

  const openness = getOpenness(situation.defenderDistance);
  chance += mix(-config.CONTEST_PENALTY[kind], config.OPEN_BONUS[kind], openness);

  const defenderStat = kind === "rim" || kind === "post" ? "interiorDefense" : "perimeterDefense";
  const defender = situation.defender;
  const defenderEffect =
    (defender[defenderStat] - config.DEFENDER_REFERENCE_RATING) * config.DEFENDER_CHANCE_PER_RATING +
    (defender.defensiveIQ - config.DEFENDER_REFERENCE_RATING) * config.DEFENSIVE_IQ_CHANCE_PER_RATING;
  chance -= defenderEffect * (1 - openness);

  chance += (shooter.shotIQ - config.SHOT_IQ_REFERENCE_RATING) * config.SHOT_IQ_CHANCE_PER_RATING;
  chance += getPassiveBonus(shooter, kind, situation);

  if (kind === "rim" || kind === "post") {
    const protection = getRimProtection(situation.defenderPoints);
    chance -= protection.best * config.RIM_PROTECT_MAX + protection.crowd * config.RIM_CROWD_PENALTY;
  }
  if (situation.late) {
    chance -= config.LATE_CLOCK_PENALTY;
  }
  return clamp(chance, 0.05, 0.95);
}

// The chance of a shooting foul on this shot.
export function getFoulChance(kind, defenderDistanceFeet) {
  const contested = 1 - getOpenness(defenderDistanceFeet);
  return config.FOUL_CHANCE[kind] * mix(1, config.CONTEST_FOUL_MULTIPLIER, contested);
}

// The chance a free throw goes in, from the shooter's touch.
export function getFreeThrowChance(player) {
  const touch = normalizeRating((player.threePoint + player.midRange) / 2);
  return mix(config.FREE_THROW_CHANCE.atMinRating, config.FREE_THROW_CHANCE.atMaxRating, touch);
}

// The chance a pass is completed, from the passer's passing and the pass difficulty.
export function getPassChance(passer, difficulty) {
  const chance =
    config.PASS_BASE_CHANCE -
    difficulty * config.PASS_DIFFICULTY_PENALTY +
    (passer.passing - config.PASS_REFERENCE_RATING) * config.PASS_CHANCE_PER_RATING;
  return clamp(chance, config.PASS_MIN_CHANCE, config.PASS_MAX_CHANCE);
}

// How many feet of separation an on-ball card gives against this defender. The card's stats are the playtype's own.
// Never below 0.
// Cards that use his lateral quickness against the defender's get extra feet, or lose some.
export function getSeparation(player, cardId, defender, maxFeet) {
  const cardRating = calculatePlaytypeFit(player, cardId);
  const bigCard = cardId === "lowPost" || cardId === "highPost";
  const defenderStat = bigCard ? defender.interiorDefense : defender.perimeterDefense;
  const edge = clamp((cardRating - defenderStat + 25) / 50, 0, 1.5);

  let feet = maxFeet * edge;
  const usesQuickness = config.LATERAL_QUICKNESS_SEPARATION_CARDS.includes(cardId);
  if (usesQuickness && player.lateralQuickness !== undefined && defender.lateralQuickness !== undefined) {
    feet += (player.lateralQuickness - defender.lateralQuickness) * config.SEPARATION_PER_LATERAL_QUICKNESS_DIFFERENCE;
  }
  return Math.max(0, feet);
}

export function getCardStrengthOf(player, cardId) {
  return getCardStrength(player, cardId);
}

// A player's rebounding rating for a stat ("offensiveRebounding" or "defensiveRebounding"): the stat, with part of it
// replaced by his size (height rating and strength). Without a size the stat alone counts.
export function getReboundRating(player, statName) {
  const heightRating = getStatValue(player, "height");
  if (heightRating === undefined || player.strength === undefined) {
    return player[statName];
  }
  const size = (heightRating + player.strength) / 2;
  return mix(player[statName], size, config.REBOUND_SIZE_SHARE);
}

// The chance the offense gets the rebound of a miss, from the two teams' averages.
export function getOffensiveReboundChance(offensePlayers, defensePlayers) {
  function average(players, statName) {
    return players.reduce(function (sum, player) {
      return sum + getReboundRating(player, statName);
    }, 0) / players.length;
  }
  const difference = average(offensePlayers, "offensiveRebounding") - average(defensePlayers, "defensiveRebounding");
  return clamp(
    config.OFFENSIVE_REBOUND_BASE + difference * config.OFFENSIVE_REBOUND_PER_RATING,
    config.OFFENSIVE_REBOUND_MIN,
    config.OFFENSIVE_REBOUND_MAX
  );
}

// Used by the log text.
export function getCardLabel(cardId) {
  return playtypes[cardId].label;
}
