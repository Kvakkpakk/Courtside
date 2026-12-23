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
function getPassiveBonus(player, kind, situation, openness) {
  let bonus = 0;
  for (const [cardId, card] of Object.entries(config.passiveBonuses)) {
    const inZone = card.zones === undefined || card.zones.includes(situation.zone);
    const applies = inZone && card.kinds.includes(kind) && card.needs.every(function (need) {
      return situation[need];
    });
    if (applies) {
      // scaleBy "contest": the bonus is the full amount on a fully contested shot and nothing on an open one.
      const scale = card.scaleBy === "contest" ? 1 - openness : 1;
      bonus += card.bonus * scale * getCardStrength(player, cardId);
    }
  }
  return bonus;
}

// How open the shot is, from 0 (defender on him) to 1 (fully open).
export function getOpenness(defenderDistanceFeet) {
  return clamp(defenderDistanceFeet / config.OPEN_DISTANCE_FEET, 0, 1);
}

// The best rimProtection of the defenders standing near the rim (0 to 1, 0 if nobody is there) and how many stand there.
function getRimProtection(defenderPoints) {
  let best = 0;
  let crowd = 0;
  for (const point of defenderPoints) {
    const distance = Math.hypot(point.x - RIM.x, point.y - RIM.y);
    if (distance <= config.RIM_PROTECT_RADIUS_FEET) {
      best = Math.max(best, normalizeRating(point.player.rimProtection));
      crowd++;
    }
  }
  return { best, crowd };
}

// How much of the cost of contact a shooter takes, from STRENGTH_CONTACT_MIN (very strong) to STRENGTH_CONTACT_MAX (very weak).
function getContactFactor(player) {
  if (player.strength === undefined) {
    return 1;
  }
  const factor = 1 - (player.strength - config.STRENGTH_CONTACT_REFERENCE) * config.STRENGTH_CONTACT_PER_RATING;
  return clamp(factor, config.STRENGTH_CONTACT_MIN, config.STRENGTH_CONTACT_MAX);
}

// The chance that a shot goes in.
// situation: { defenderDistance (feet), defender (player), defenderPoints [{x, y, player}], zone (of the shooter), caught, afterPickAndRoll, late }
export function getShotChance(shooter, kind, situation) {
  const range = config.shotChanceRange[kind];
  const rating = normalizeRating(getShotRating(shooter, kind));
  let chance = mix(range.atMinRating, range.atMaxRating, rating);

  const openness = getOpenness(situation.defenderDistance);
  // Contact only costs a rim shooter as much as his strength allows (1 for everyone else).
  const contact = kind === "rim" ? getContactFactor(shooter) : 1;
  chance += config.OPEN_BONUS[kind] * openness - config.CONTEST_PENALTY[kind] * (1 - openness) * contact;

  // A pull-up (a three or a mid-range shot off the dribble, not after a catch) is harder than a catch-and-shoot. The penalty
  // is smaller the better his offTheDribble is, and smaller for a mid-range shot than for a three.
  if (situation.caught === false && config.PULL_UP_PENALTY[kind] !== undefined) {
    chance -= config.PULL_UP_PENALTY[kind] * (1 - normalizeRating(shooter.offTheDribble));
  }

  const defenderStat = kind === "rim" ? "rimProtection" : kind === "post" ? "postDefense" : "perimeterDefense";
  const defender = situation.defender;
  const defenderEffect =
    (defender[defenderStat] - config.DEFENDER_REFERENCE_RATING) * config.DEFENDER_CHANCE_PER_RATING +
    (defender.defensiveIQ - config.DEFENDER_REFERENCE_RATING) * config.DEFENSIVE_IQ_CHANCE_PER_RATING;
  chance -= defenderEffect * (1 - openness);

  chance += getPassiveBonus(shooter, kind, situation, openness);

  if (kind === "rim" || kind === "post") {
    const protection = getRimProtection(situation.defenderPoints);
    chance -= (protection.best * config.RIM_PROTECT_MAX + protection.crowd * config.RIM_CROWD_PENALTY) * contact;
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
// stealFactor (1 if left out) multiplies the chance the pass is not completed, see getStealFactor.
export function getPassChance(passer, difficulty, stealFactor = 1) {
  const chance = 1 - stealFactor * (1 - (
    config.PASS_BASE_CHANCE -
    difficulty * config.PASS_DIFFICULTY_PENALTY +
    (passer.passing - config.PASS_REFERENCE_RATING) * config.PASS_CHANCE_PER_RATING));
  return clamp(chance, config.PASS_MIN_CHANCE, config.PASS_MAX_CHANCE);
}

// How much a defender's rating in statName ("hands" on the dribble, "passingLanes" on a pass) changes the offense's chance of
// losing the ball: 1 is average, above 1 is more turnovers.
export function getStealFactor(defender, statName) {
  const rating = defender === undefined || defender[statName] === undefined ? config.STEAL_REFERENCE_RATING : defender[statName];
  return clamp(1 + (rating - config.STEAL_REFERENCE_RATING) * config.STEAL_FACTOR_PER_RATING, config.STEAL_MIN_FACTOR, config.STEAL_MAX_FACTOR);
}

// The chance a shot is blocked. Every defender within the reach of the shooter has a chance (see BLOCK_CHANCE in outcomeConfig.js);
// the chances are combined. The shooter's own defender is as far away as the situation says (separation counts), the others
// as far as they stand. situation is the same as in getShotChance.
export function getBlockChance(kind, situation) {
  return getBlockers(kind, situation).chance;
}

// The same, with each defender's own chance: { chance, blockers: [{ id, chance }] }. Used to say who got the block.
export function getBlockers(kind, situation) {
  const shooterPoint = zones[situation.zone];
  let noBlock = 1;
  const blockers = [];
  for (const entry of situation.defenderPoints) {
    const distance = entry.player === situation.defender ? situation.defenderDistance : Math.hypot(entry.x - shooterPoint.x, entry.y - shooterPoint.y);
    const closeness = 1 - distance / config.BLOCK_REACH_FEET[kind];
    if (closeness <= 0) {
      continue;
    }
    const rating = entry.player.block === undefined ? config.BLOCK_REFERENCE_RATING : entry.player.block;
    const factor = clamp(rating / config.BLOCK_REFERENCE_RATING, config.BLOCK_MIN_FACTOR, config.BLOCK_MAX_FACTOR);
    const own = config.BLOCK_CHANCE[kind] * closeness * factor;
    noBlock *= 1 - own;
    blockers.push({ id: entry.player.id, chance: own });
  }
  return { chance: 1 - noBlock, blockers };
}

// How many feet of separation an on-ball card gives against this defender. The card's stats are the playtype's own.
// Never below 0.
// Cards that use his lateral quickness against the defender's get extra feet, or lose some.
export function getSeparation(player, cardId, defender, maxFeet) {
  const cardRating = calculatePlaytypeFit(player, cardId);
  const bigCard = cardId === "lowPost" || cardId === "highPost";
  const defenderStat = bigCard ? defender.postDefense : defender.perimeterDefense;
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

// Used by the log text.
export function getCardLabel(cardId) {
  return playtypes[cardId].label;
}
