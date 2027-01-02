import * as levelConfig from "../../../data/match3/shotLevelConfig.js";
import { getRating } from "../core/ratings.js";
import { getDefenseEffect, getDefenseReachFeet } from "../core/defenseCards.js";
import { getPassiveCardOn } from "./cardRating.js";
import { zones } from "../../../data/match/zones.js";
import * as config from "../../../data/match/outcomeConfig.js";
import { MIN_RATING, MAX_RATING } from "../../../data/player/playerConfig.js";
import { distanceBetween, distanceToRim } from "../movers/geometry.js";
import * as courtConfig from "../../../data/match3/courtGeometryConfig.js";
import { getRim, zoneOf } from "../movers/geometry.js";
import { getContestFeet } from "../movers/contestFeet.js";
import { HELP_CONTEST_FEET, SHOOT_OWN_OPEN_FEET } from "../../../data/match3/driveAndKickConfig.js";

// Rules (rule-inventory): OUT-02, OUT-03, OUT-04, OUT-05, OUT-06, OUT-07, OUT-08, OUT-09, OUT-10, OUT-11, OUT-12, OUT-13, POS-13.
// The chance a shot goes in, as the shot odds of data/match/outcomeConfig.js, read through the rating accessor. For the vertical slice the
// passive cards, the leap and wingspan terms and the late-clock feet are left out; they join when plays are built out (layer 2). Same config numbers
// (data/match/outcomeConfig.js, which stays shared).

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

function normalize(rating) {
  return clamp((rating - MIN_RATING) / (MAX_RATING - MIN_RATING), 0, 1);
}

function mix(from, to, amount) {
  return from + (to - from) * amount;
}

// The shot kind of a zone for a player who just shoots: three, mid, post or rim.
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

// Is a point behind the three-point line (see courtGeometryConfig.js)?
export function isBehindThreeLine(point) {
  if (Math.abs(point.x) >= courtConfig.THREE_LINE_CORNER_FEET - 0.05 && point.y <= courtConfig.THREE_LINE_CORNER_END_FEET) {
    return true;
  }
  return distanceToRim(point) >= courtConfig.THREE_LINE_ARC_FEET - courtConfig.THREE_LINE_GIVE_FEET;
}

// The shot kind where a player stands: in the rim and the blocks zones as before (rim or post); everywhere else a three behind the line and a mid inside it,
// whatever zone cell he stands in.
export function getShotKindAt(point) {
  const zoneId = zoneOf(point);
  if (zones[zoneId].shotType === "inside") {
    return getShotKindOfZone(zoneId);
  }
  return isBehindThreeLine(point) ? "three" : "mid";
}

export function getShotRatingOf(player, kind, context, move) {
  let rating = 0;
  for (const [statName, weight] of Object.entries(move === undefined ? config.shotStats[kind] : config.postMoves[move].shooter)) {
    rating += getRating(player, statName, context) * weight;
  }
  return rating;
}

export function getOpenness(defenderDistanceFeet) {
  return clamp(defenderDistanceFeet / config.OPEN_DISTANCE_FEET, 0, 1);
}

function getContactFactor(player, context) {
  if (player.strength === undefined) {
    return 1;
  }
  return clamp(1 - (getRating(player, "strength", context) - config.STRENGTH_CONTACT_REFERENCE) * config.STRENGTH_CONTACT_PER_RATING, config.STRENGTH_CONTACT_MIN, config.STRENGTH_CONTACT_MAX);
}

// The best rimProtection among defenders within the protect radius of the rim, and how many stand there. defenders: [{ x, y, player }] in the attacker's frame.
function getRimProtection(defenders, context) {
  const rim = getRim();
  let best = 0;
  let crowd = 0;
  for (const entry of defenders) {
    if (distanceBetween(entry, rim) <= config.RIM_PROTECT_RADIUS_FEET) {
      best = Math.max(best, normalize(getRating(entry.player, "rimProtection", context)) + getDefenseEffect(entry.player, "rimAnchor", "rimProtection"));
      crowd++;
    }
  }
  return { best, crowd };
}

// The feet the defender really has between him and the shooter: the places' distance less what his closeout artist and stopper cards bring him nearer for this kind of shot (DCD-01),
// less his net reach over the shooter (POS-13, below).
function getContestedDistance(shooter, kind, situation) {
  return situation.defenderDistance - getDefenseReachFeet(situation.defender, kind) - getNetReachFeet(shooter, situation.defender);
}

// The net reach: the defender's wingspan against the shooter's own reach (his height plus the average extra length of a wingspan), in feet per centimetre. A long
// defender against a short shooter brings the contest nearer; against a tall shooter it does little, and a tall shooter shoots over a short defender (it pushes the contest further away).
function getNetReachFeet(shooter, defender) {
  return (defender.wingspan - (shooter.height + config.SHOOTER_REACH_EXTRA_CM)) * config.WINGSPAN_CONTEST_FEET_PER_CM;
}

// The offset of a three by the zone the shooter stands in (THREE_ZONE_OFFSET); 0 for other kinds and for a zone without one.
export function getThreeZoneOffset(kind, zone) {
  return kind === "three" && config.THREE_ZONE_OFFSET[zone] !== undefined ? config.THREE_ZONE_OFFSET[zone] : 0;
}

// What stops the shot: the defender's one stat for the kind, or for a post move (situation.move) the mix of that move's stats.
function getDefenderRating(defender, kind, move, context) {
  if (move !== undefined) {
    return Object.entries(config.postMoves[move].defender).reduce(function (sum, [stat, weight]) { return sum + getRating(defender, stat, context) * weight; }, 0);
  }
  return getRating(defender, kind === "rim" ? "rimProtection" : kind === "post" ? "postDefense" : "perimeterDefense", context);
}

// Is this option a shot of the handler's own ("shoot", or "shoot:hook" and "shoot:fadeaway" in the low-post session)?
export function isShootOption(option) {
  return option.id === "shoot" || option.id.startsWith("shoot:");
}

// The make chance of a shot against one defender (situation.defender at situation.defenderDistance), the men around him counting only for the rim.
// situation: { defenderDistance (feet), defender (player), defenders [{id, x, y, player}], caught (true after a pass, false off the dribble) }
function getOddsAgainst(shooter, kind, situation, context) {
  const range = config.shotChanceRange[kind];
  let chance = mix(range.atMinRating, range.atMaxRating, normalize(getShotRatingOf(shooter, kind, context, situation.move)));
  const openness = getOpenness(getContestedDistance(shooter, kind, situation));
  const contact = kind === "rim" ? getContactFactor(shooter, context) : 1;
  chance += config.OPEN_BONUS[kind] * openness - config.CONTEST_PENALTY[kind] * (1 - openness) * contact;
  chance += levelConfig.LEVEL_OFFSET[kind] + levelConfig.OPEN_LEVEL_OFFSET[kind] * openness;
  if (situation.caught === false && config.PULL_UP_PENALTY[kind] !== undefined) {
    chance -= config.PULL_UP_PENALTY[kind] * (1 - normalize(getRating(shooter, "offTheDribble", context)));
  }
  const defender = situation.defender;
  // No defensive IQ term here: IQ counts in where the defender is (the closeout head start, movers/closeoutTime.js), not in the odds of the shot itself.
  chance -= (getDefenderRating(defender, kind, situation.move, context) - config.DEFENDER_REFERENCE_RATING) * config.DEFENDER_CHANCE_PER_RATING * (1 - openness);
  if (kind === "rim" || kind === "post") {
    const protection = getRimProtection(situation.defenders, context);
    chance -= (protection.best * config.RIM_PROTECT_MAX + protection.crowd * config.RIM_CROWD_PENALTY) * contact;
  }
  chance += getThreeZoneOffset(kind, situation.zone) + getCardShotBonus(shooter, kind, situation, openness);
  chance += getAfterScreenBonus(shooter, kind, situation) + getLobBonus(shooter, kind, situation) + getPasserBonus(kind, situation);
  return clamp(chance, 0.05, 0.95);
}

// The make chance of a shot. With `situation.place` (where the shooter stands) every other defender within HELP_CONTEST_FEET of him, by the contest distance, takes his own cut off
// it as well: what he would take off an open shot (never below nothing), added to the contest of `situation.defender`. So a crowded shot is a harder one. Without `place` the one
// defender counts alone. situation: as getOddsAgainst, plus place { x, y } (optional).
export function getShotOdds(shooter, kind, situation, context) {
  const against = getOddsAgainst(shooter, kind, situation, context);
  if (situation.place === undefined) {
    return against;
  }
  let chance = against;
  let open = null;
  for (const entry of situation.defenders) {
    const feet = entry.id === situation.defender.id ? Infinity : getContestFeet(entry, situation.place);
    if (feet > HELP_CONTEST_FEET) {
      continue;
    }
    open = open === null ? getOddsAgainst(shooter, kind, { ...situation, defenderDistance: SHOOT_OWN_OPEN_FEET }, context) : open;
    chance -= Math.max(0, open - getOddsAgainst(shooter, kind, { ...situation, defender: entry.player, defenderDistance: feet }, context));
  }
  return clamp(chance, 0.05, 0.95);
}

// The passive cards that add to a shot by the kind and the situation: spot-up (a caught three), cutter (a caught rim shot), mid-range
// assassin (a mid-range shot), contested shooter (three and mid, in proportion to how contested it is: he loses less to a defender) and corner specialist (a caught corner three,
// situation.zone) and transition runner (the shot of a break, situation.transition). The roller, popper and lob finisher cards are read below; the off-screen shooter card works through feet (offBeat.js).
const SHOT_CARDS = ["spotUp", "cutter", "midrangeAssassin", "contestedShooter", "cornerSpecialist", "transitionRunner"];
function getCardShotBonus(shooter, kind, situation, openness) {
  let bonus = 0;
  for (const cardId of SHOT_CARDS) {
    const card = config.passiveBonuses[cardId];
    const ready = card.kinds.includes(kind) && (!card.needs.includes("caught") || situation.caught === true) && (!card.needs.includes("transition") || situation.transition === true) && (card.zones === undefined || card.zones.includes(situation.zone));
    if (ready) {
      bonus += card.bonus * (card.scaleBy === "contest" ? 1 - openness : 1) * getPassiveCardOn(shooter, cardId);
    }
  }
  return bonus;
}

// What the cards tied to a zone (the corner specialist's caught corner three) add to a caught shot from `zone`, over the same shot without the zone: the part of the shot odds the matchup
// table cannot hold (it has no zone), for the ceiling of a kick-out (drive/driveValue.js getKickOptions).
export function getZoneCardBonus(shooter, kind, zone) {
  return getCardShotBonus(shooter, kind, { caught: true, zone }, 1) - getCardShotBonus(shooter, kind, { caught: true }, 1) + getThreeZoneOffset(kind, zone);
}

// The roller and popper cards: the screener's catch after a pick and roll. A roller gets a rim bonus, a popper a three and mid-range
// bonus, each times his strength at the card (0 when it is not in his loadout). situation.afterPickAndRoll is set for the screener of the ball screen of this possession.
// The lob finisher card: his caught rim shot after a lob (situation.lob).
export function getLobBonus(shooter, kind, situation) {
  if (situation.caught !== true || situation.lob !== true || !config.passiveBonuses.lobFinisher.kinds.includes(kind)) {
    return 0;
  }
  return config.passiveBonuses.lobFinisher.bonus * getPassiveCardOn(shooter, "lobFinisher");
}

// The passer cards: the dimer's flat bonus on the caught shot of the man he passed to, the transition passer's on the caught shot of a break (situation.passer, the passer's player).
export function getPasserBonus(kind, situation) {
  if (situation.caught !== true || situation.passer === undefined || situation.passer === null) {
    return 0;
  }
  let bonus = 0;
  for (const cardId of ["dimer", "transitionPasser"]) {
    const card = config.passiveBonuses[cardId];
    if (card.kinds.includes(kind) && (!card.needs.includes("transition") || situation.transition === true)) {
      bonus += card.bonus * getPassiveCardOn(situation.passer, cardId);
    }
  }
  return bonus;
}

export function getAfterScreenBonus(shooter, kind, situation) {
  if (situation.caught !== true || situation.afterPickAndRoll !== true) {
    return 0;
  }
  let bonus = 0;
  for (const cardId of ["roller", "popper"]) {
    if (config.passiveBonuses[cardId].kinds.includes(kind)) {
      bonus += config.passiveBonuses[cardId].bonus * getPassiveCardOn(shooter, cardId);
    }
  }
  return bonus;
}

export const SHOT_POINTS = config.shotPoints;
