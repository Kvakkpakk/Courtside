import * as config from "../../data/league/pointBuyConfig.js";
import * as start from "../../data/league/startConfig.js";
import * as contract from "../../data/league/contractConfig.js";
import { MIN_RATING, MAX_RATING, basketballAttributes } from "../../data/player/playerConfig.js";
import { playtypes } from "../../data/player/playtypes.js";
import { defensiveCards } from "../../data/player/defensiveCards.js";
import { LOADOUT_SLOTS } from "../../data/player/loadoutConfig.js";
import { DEFENSIVE_SLOTS } from "../../data/player/defensiveCards.js";
import { createPlayer } from "../generation/playerGenerator.js";
import { randomBellAround } from "../shared/utils.js";
import { PEAK_AGE_AVERAGE, PEAK_AGE_SPREAD, PEAK_AGE_MIN, PEAK_AGE_MAX } from "../../data/player/developmentConfig.js";

// The price of a rating: the sum of the band costs from the floor up to it.
export function getStatCost(rating) {
  let cost = 0;
  let from = MIN_RATING;
  for (const band of config.COST_BANDS) {
    if (rating > from) {
      cost += (Math.min(rating, band.upTo) - from) * band.cost;
      from = band.upTo;
    }
  }
  return cost;
}

// What one more point on a stat costs at this rating.
export function getStepCost(rating) {
  return getStatCost(rating + 1) - getStatCost(rating);
}

export function getCardCost(id, defensive) {
  if (config.CARD_COSTS[id] !== undefined) {
    return config.CARD_COSTS[id];
  }
  if (defensive) {
    return config.CARD_COST_DEFENSIVE;
  }
  return playtypes[id].type === "passive" ? config.CARD_COST_PASSIVE : config.CARD_COST_ON_BALL;
}

// What the player costs: his stats and his cards.
export function getSpent(player) {
  let spent = 0;
  for (const attribute of basketballAttributes) {
    spent += getStatCost(player[attribute.name]);
    // Potential: the ceiling above the rating, at a share of the price.
    spent += (getStatCost(player.ceilings[attribute.name]) - getStatCost(player[attribute.name])) * config.CEILING_COST_SHARE;
  }
  for (const id of player.loadout) {
    spent += getCardCost(id, false);
  }
  for (const id of player.defLoadout) {
    spent += getCardCost(id, true);
  }
  return Math.round(spent);
}

const averages = new Map();

// The average cost of a drawn player of this start and age (cached; the sample is random, so the cache keeps the pool steady while the player is made).
function getAverageSpent(startId, age) {
  const key = startId + "|" + age;
  if (!averages.has(key)) {
    const prospect = startId === "academy" || startId === "draft";
    const shift = prospect ? contract.PROSPECT_CEILING_AVERAGE : 0;
    let total = 0;
    for (let i = 0; i < config.POOL_SAMPLES; i++) {
      total += getSpent(createPlayer(0, { position: "any" }, { age: age, ceilingShift: shift }));
    }
    averages.set(key, total / config.POOL_SAMPLES);
  }
  return averages.get(key);
}

// The pool of a start, an age and a talent. null means no limit (sandbox).
export function getPool(startId, age, talentId, sandbox) {
  if (sandbox) {
    return null;
  }
  const raw = getAverageSpent(startId, age) * config.TALENT_POOL[talentId];
  return Math.round(raw / config.POOL_ROUND) * config.POOL_ROUND;
}

export function getCardSlots() {
  return { offense: LOADOUT_SLOTS, defense: DEFENSIVE_SLOTS };
}

// Setting one stat (ceiling follows when the rating passes it). Returns false when it stays as it was.
export function setStat(player, name, rating) {
  const value = Math.max(MIN_RATING, Math.min(MAX_RATING, Math.round(rating)));
  player[name] = value;
  if (player.ceilings[name] < value) {
    player.ceilings[name] = value;
  }
}

// A drawn player is trimmed to the pool: the highest stats lose a point at a time until he fits.
export function fitToPool(player, pool) {
  if (pool === null) {
    return;
  }
  trimCeilings(player, pool);
  let guard = 2000;
  while (getSpent(player) > pool && guard-- > 0) {
    let best = basketballAttributes[0].name;
    for (const attribute of basketballAttributes) {
      if (player[attribute.name] > player[best]) {
        best = attribute.name;
      }
    }
    setStat(player, best, player[best] - 1);
  }
}

// The ceiling of a stat (never under the rating).
export function setCeiling(player, name, ceiling) {
  player.ceilings[name] = Math.max(player[name], Math.min(MAX_RATING, Math.round(ceiling)));
}

// The aging curve: his peak age moves by the curve's offset from the average (random: a fresh draw).
export function setAging(player, curveId) {
  const curve = config.AGING_CURVES.find(function (entry) { return entry.id === curveId; });
  player.agingCurve = curveId;
  if (curve.offset === null) {
    player.peakAge = randomBellAround(PEAK_AGE_AVERAGE, PEAK_AGE_SPREAD, PEAK_AGE_MIN, PEAK_AGE_MAX);
  } else {
    player.peakAge = Math.max(PEAK_AGE_MIN, Math.min(PEAK_AGE_MAX, PEAK_AGE_AVERAGE + curve.offset));
  }
}

// New potential: each ceiling is drawn again from a fresh player of his position (never under the rating), then trimmed to the pool by lowering the ceilings first.
export function randomizePotential(player, pool) {
  const fresh = createPlayer(0, { position: player.positions[0] }, { age: player.age, ceilingShift: 0 });
  for (const attribute of basketballAttributes) {
    player.ceilings[attribute.name] = Math.max(player[attribute.name], fresh.ceilings[attribute.name]);
  }
  trimCeilings(player, pool);
}

export function trimCeilings(player, pool) {
  if (pool === null) {
    return;
  }
  let guard = 3000;
  while (getSpent(player) > pool && guard-- > 0) {
    let widest = null;
    for (const attribute of basketballAttributes) {
      const gap = player.ceilings[attribute.name] - player[attribute.name];
      if (gap > 0 && (widest === null || gap > player.ceilings[widest] - player[widest])) {
        widest = attribute.name;
      }
    }
    if (widest === null) {
      return;
    }
    player.ceilings[widest] -= 1;
  }
}
