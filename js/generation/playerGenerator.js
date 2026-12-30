import { createName } from "./nameGenerator.js"
import { createLoadout } from "./loadoutGenerator.js";
import { createDefLoadout } from "./defLoadoutGenerator.js";
import { addPhysicalProfile } from "./physical.js";
import { createHeight, createWingspan, createWeight } from "./size.js"
import { addBehaviorLevels } from "./behavior.js"
import { createLook } from "./look.js"
import { getRatingAtAge, applyCeilingShift } from "./development.js"
import { getRandomItem, clamp, randomBell, randomBellAround } from "../shared/utils.js"
import { MIN_RATING, MAX_RATING, positions, baseRatings, basketballAttributes, MIN_AGE, MAX_AGE, AGE_AVERAGE, AGE_SPREAD, RATING_VARIATION, FREE_THROW_SHOOTING_TIE } from "../../data/player/playerConfig.js"
import {
  PEAK_AGE_AVERAGE,
  PEAK_AGE_SPREAD,
  PEAK_AGE_MIN,
  PEAK_AGE_MAX,
  GROWTH_SHARE_MIN,
  GROWTH_SHARE_MAX,
  OUTLIER_CHANCE,
  OUTLIER_MIN_CEILING,
  OUTLIER_MAX_CEILING,
  OUTLIER_FROM_TOP_STATS,
} from "../../data/player/developmentConfig.js"

// The free throw's own variation: FREE_THROW_SHOOTING_TIE of it is what the player's shooting (three-point and mid-range) got, the rest is his own. The mean of two is scaled up by
// root 2 so the variation keeps its size.
function getFreeThrowNoise(noise) {
  const shooting = ((noise.threePoint + noise.midRange) / 2) * Math.SQRT2;
  return FREE_THROW_SHOOTING_TIE * shooting + Math.sqrt(1 - FREE_THROW_SHOOTING_TIE * FREE_THROW_SHOOTING_TIE) * randomBell(-RATING_VARIATION, RATING_VARIATION);
}

// The hidden ceiling of every stat: the rating the player can reach at his peak.
// ceilingShift moves all ceilings up or down (used to make free agents weaker).
function createCeilings(position, ceilingShift) {
  const ceilings = {};
  const noise = {};
  for (const attribute of basketballAttributes) {
    const base = baseRatings[position][attribute.name];
    noise[attribute.name] = attribute.name === "freeThrow" ? getFreeThrowNoise(noise) : randomBell(-RATING_VARIATION, RATING_VARIATION);
    const ceiling = clamp(base + noise[attribute.name], MIN_RATING, MAX_RATING);
    ceilings[attribute.name] = applyCeilingShift(ceiling, ceilingShift);
  }
  return ceilings;
}

// With a tiny chance, one of the player's best stats gets a ceiling above the normal top.
function maybeAddOutlier(ceilings) {
  if (Math.random() >= OUTLIER_CHANCE) {
    return;
  }
  const bestStats = Object.keys(ceilings)
    .sort(function (a, b) {
      return ceilings[b] - ceilings[a];
    })
    .slice(0, OUTLIER_FROM_TOP_STATS);
  const outlierStat = getRandomItem(bestStats);
  ceilings[outlierStat] = Math.max(ceilings[outlierStat], randomBell(OUTLIER_MIN_CEILING, OUTLIER_MAX_CEILING));
}

// slot is an entry from the roster template. Without a slot, or with "any", the position is random.
// options.age gives the player an age (draft prospects). A slot can carry a ceilingShift (bench slots). options.ceilingShift moves every ceiling (negative for weaker players) and wins over the slot's. options.allowOutlier turns the outlier chance on or off.
export function createPlayer(id, slot, options = {}) {
  // options override the slot's own shift, and no shift at all means 0.
  const slotShift = slot !== undefined && slot.ceilingShift !== undefined ? slot.ceilingShift : 0;
  const ceilingShift = options.ceilingShift === undefined ? slotShift : options.ceilingShift;
  const allowOutlier = options.allowOutlier === undefined ? true : options.allowOutlier;

  const wantedPosition = slot === undefined ? "any" : slot.position;
  const position = wantedPosition === "any" ? getRandomItem(positions) : wantedPosition;
  const names = createName();

  const ageShift = options.ageShift === undefined ? 0 : options.ageShift;
  const age = options.age !== undefined ? options.age : randomBellAround(AGE_AVERAGE + ageShift, AGE_SPREAD, MIN_AGE, MAX_AGE);
  const peakAge = randomBellAround(PEAK_AGE_AVERAGE, PEAK_AGE_SPREAD, PEAK_AGE_MIN, PEAK_AGE_MAX);

  const ceilings = createCeilings(position, ceilingShift);
  if (allowOutlier) {
    maybeAddOutlier(ceilings);
  }

  const height = createHeight(position);
  const player = {
    id: id,
    firstName: names.firstName,
    lastName: names.lastName,
    region: names.region,
    positions: [position],
    age: age,
    peakAge: peakAge,
    height: height,
    wingspan: createWingspan(height),
    ceilings: ceilings,
  };

  // The current rating is the ceiling minus what is still to grow at this age and what age has taken.
  for (const attribute of basketballAttributes) {
    const growthShare = GROWTH_SHARE_MIN + ((Math.random() + Math.random()) / 2) * (GROWTH_SHARE_MAX - GROWTH_SHARE_MIN);
    player[attribute.name] = getRatingAtAge(ceilings[attribute.name], growthShare, age, peakAge, attribute.agingType);
  }

  // The weight needs the strength, so it comes after the ratings.
  player.weight = createWeight(player);

  addBehaviorLevels(player);
  // The foul stats come before the loadout: the foul magnet card is picked by his foulDrawing (it was made after the loadout, so the card's fit was NaN and the pick fell through to the last cards).
  addPhysicalProfile(player);
  player.loadout = createLoadout(player);
  player.defLoadout = createDefLoadout(player);
  player.look = createLook(player);

  return player;
}

export function generatePlayers(count) {
  const players = [];
  for (let i = 1; i <= count; i++) {
    players.push(createPlayer(i));
  }
  return players;
}
