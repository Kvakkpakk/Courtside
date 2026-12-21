import { zones } from "../../data/match/zones.js";
import { playtypes } from "../../data/player/playtypes.js";
import { createDefenders, advanceDefenders, getDistanceFromMan } from "./defense.js";
import { rollVision } from "./vision.js";
import { getPassDifficulty } from "./passDifficulty.js";
import { matchDefenders } from "./matchTeam.js";
import { getReboundContest } from "./rebound.js";
import { canDriveFrom, resolveDriveStep, applyDriveStep, displaceDefender } from "./drive.js";
import { DRIVE_STEP_COST, DRIVE_TURNOVER_CHANCE } from "../../data/match/driveConfig.js";
import {
  getShotKindOfZone,
  getShotChance,
  getFoulChance,
  getFreeThrowChance,
  getPassChance,
  getSeparation,
  getCardStrengthOf,
  normalizeRating,
} from "./outcomes.js";
import {
  shotPoints,
  ISOLATION,
  PICK_AND_ROLL,
  LOW_POST,
  HIGH_POST,
  PICK_TEMPERATURE,
  PASS_VALUE_FACTOR,
  ACTIONS_PER_POSSESSION,
  ACTIONS_AFTER_OFFENSIVE_REBOUND,
} from "../../data/match/outcomeConfig.js";

// One possession of an offense against a defense, picked and rolled automatically.
// offense and defense come from createMatchTeam. rng is a function that returns a number from 0 up to 1.
// Returns what happened: { points, shots, fta, ftm, turnover, assists, offensiveRebounds, passes, cards (how often each on-ball card was run), ended }.
// shots is a list of { kind, made, assisted, shooterId }.

function getBallHandlerScore(player) {
  return player.ballHandling * 0.5 + player.passing * 0.3 + player.passIQ * 0.2;
}

// The state of the possession as it goes on.
function createContext(offense, defense, rng) {
  const attackers = offense.assignment.map(function (id) {
    return { id, zone: offense.zoneOf[id], threePoint: offense.playersById[id].threePoint };
  });
  const starter = offense.players.reduce(function (best, player) {
    return getBallHandlerScore(player) > getBallHandlerScore(best) ? player : best;
  });

  return {
    offense,
    defense,
    rng,
    attackers,
    zoneOf: { ...offense.zoneOf },
    matchup: matchDefenders(offense, defense),
    handlerId: starter.id,
    defenders: createDefenders(attackers, starter.id),
    caught: false,
    afterPickAndRoll: false,
    pickAndRoll: null,
    highPostUsed: false,
    cut: null,
    bonusFeet: {},
    lastPasserId: null,
    actionsLeft: ACTIONS_PER_POSSESSION,
    visionSeed: Math.floor(rng() * 1e9),
    visionCount: 0,
  };
}

function getPlayer(context, playerId) {
  return context.offense.playersById[playerId];
}

// How far the defender of this player stands from him, with any separation a card gave him.
function getDefenderDistance(context, playerId) {
  const defender = context.defenders.find(function (entry) {
    return entry.manId === playerId;
  });
  return getDistanceFromMan(defender, context.attackers) + (context.bonusFeet[playerId] || 0);
}

// The kind of shot a player takes. A rolling screener and a cutter cut to the rim, everyone else shoots from his zone.
function getShotKind(context, playerId) {
  if (context.cut !== null && context.cut.playerId === playerId) {
    return "rim";
  }
  const roll = context.afterPickAndRoll && context.pickAndRoll.role === "roll" && context.pickAndRoll.screenerId === playerId;
  return roll ? "rim" : getShotKindOfZone(context.zoneOf[playerId]);
}

// The situation of a shot, as getShotChance wants it. defenders and distance can be given for a player who has not caught the ball yet.
function getSituation(context, playerId, options) {
  const defenders = options.defenders || context.defenders;
  const defender = defenders.find(function (entry) {
    return entry.manId === playerId;
  });
  const distance = getDistanceFromMan(defender, context.attackers) + (options.extraFeet || 0) + (context.bonusFeet[playerId] || 0);

  return {
    defenderDistance: distance,
    defender: context.matchup[playerId],
    defenderPoints: defenders.map(function (entry) {
      return { x: entry.x, y: entry.y, player: context.matchup[entry.manId] };
    }),
    zone: context.zoneOf[playerId],
    caught: options.caught,
    afterPickAndRoll: context.afterPickAndRoll && options.caught,
    late: options.late === true,
  };
}

// The expected points of a shot, including free throws from a foul.
function getShotValue(context, playerId, kind, options) {
  const player = getPlayer(context, playerId);
  const situation = getSituation(context, playerId, options);
  const chance = getShotChance(player, kind, situation);
  const foulChance = getFoulChance(kind, situation.defenderDistance);
  const freeThrow = getFreeThrowChance(player);
  const freeThrows = kind === "three" ? 3 : 2;

  const value = chance * shotPoints[kind] + foulChance * (chance * freeThrow + (1 - chance) * freeThrows * freeThrow);
  return { value, chance, foulChance, freeThrow, situation };
}

// The value of a player taking a pass: his shot after the defenders have moved toward him.
function getCatchValue(context, receiverId, extraFeet) {
  const movedDefenders = advanceDefenders(context.defenders, context.attackers, receiverId, context.matchup);
  return getShotValue(context, receiverId, getShotKind(context, receiverId), {
    defenders: movedDefenders,
    caught: true,
    extraFeet,
  }).value;
}

// Everything the ball handler can do now, each with its expected points and what to do if it is picked.
function getOptions(context, visibleIds) {
  const handlerId = context.handlerId;
  const handler = getPlayer(context, handlerId);
  const handlerZone = context.zoneOf[handlerId];
  const defender = context.matchup[handlerId];
  const options = [];

  const last = context.actionsLeft <= 1;
  const shotKind = getShotKind(context, handlerId);
  const shoot = getShotValue(context, handlerId, shotKind, { caught: context.caught, late: last });
  options.push({ type: "shoot", kind: shotKind, value: shoot.value });
  if (last) {
    return options;
  }

  const baseDistance = getDefenderDistance(context, handlerId);
  const turnoverMultiplier = 1.5 - normalizeRating(handler.ballHandling);

  if (handler.loadout.includes("isolation")) {
    const feet = getSeparation(handler, "isolation", defender, ISOLATION.maxFeet);
    const value = getShotValue(context, handlerId, shotKind, { caught: false, extraFeet: feet });
    const turnover = ISOLATION.turnoverChance * turnoverMultiplier;
    options.push({ type: "isolation", kind: shotKind, feet, turnover, value: (1 - turnover) * value.value });
  }

  if (canRunCard(handler, "lowPost", handlerZone)) {
    const feet = getSeparation(handler, "lowPost", defender, LOW_POST.maxFeet);
    const value = getShotValue(context, handlerId, "post", { caught: false, extraFeet: feet });
    const turnover = LOW_POST.turnoverChance * turnoverMultiplier;
    options.push({ type: "lowPost", kind: "post", feet, turnover, value: (1 - turnover) * value.value });
  }

  if (canDriveFrom(handlerZone)) {
    options.push(...getDriveOption(context, turnoverMultiplier));
  }

  if (canRunCard(handler, "highPost", handlerZone) && !context.highPostUsed) {
    options.push(...getHighPostOption(context, turnoverMultiplier));
  }

  if (handler.loadout.includes("pickAndRoll") && context.pickAndRoll === null) {
    options.push(...getPickAndRollOption(context, turnoverMultiplier));
  }

  for (const receiverId of visibleIds) {
    const difficulty = getPassDifficulty(handlerZone, context.zoneOf[receiverId], context.defenders, handlerId);
    const passChance = getPassChance(handler, difficulty);
    const value = PASS_VALUE_FACTOR * passChance * getCatchValue(context, receiverId, 0);
    options.push({ type: "pass", receiverId, difficulty, passChance, value });
  }
  return options;
}

// The expected points of a drive step: the best of shooting from where it leaves him (a pull-up or a layup or dunk) and driving
// on from there. The passes he could make after it are not counted here, they come up at the next action.
function getDriveValue(context, handlerId, turnoverMultiplier) {
  const step = resolveDriveStep(context, handlerId);
  if (step === null) {
    return null;
  }
  const after = applyDriveStep(context, handlerId, step);
  const last = after.actionsLeft <= 1;
  const shot = getShotValue(after, handlerId, getShotKind(after, handlerId), { caught: false, late: last }).value;
  let best = shot;
  if (!last && canDriveFrom(after.zoneOf[handlerId])) {
    const deeper = getDriveValue(after, handlerId, turnoverMultiplier);
    if (deeper !== null) {
      best = Math.max(best, deeper.value);
    }
  }
  const turnover = DRIVE_TURNOVER_CHANCE * turnoverMultiplier;
  return { step, turnover, value: (1 - turnover) * best };
}

function getDriveOption(context, turnoverMultiplier) {
  const result = getDriveValue(context, context.handlerId, turnoverMultiplier);
  if (result === null) {
    return [];
  }
  return [{ type: "drive", step: result.step, turnover: result.turnover, cost: DRIVE_STEP_COST, value: result.value }];
}

// True if the player has the card in his loadout and the zone is one the card can be run from.
function canRunCard(player, cardId, zoneId) {
  const allowed = playtypes[cardId].zones;
  return player.loadout.includes(cardId) && (allowed === undefined || allowed.includes(zoneId));
}

// The high post: the hub either gives himself separation for his own shot, or finds the best cutter, who cuts to the rim.
function getHighPostOption(context, turnoverMultiplier) {
  const handlerId = context.handlerId;
  const handler = getPlayer(context, handlerId);
  const defender = context.matchup[handlerId];
  const turnover = HIGH_POST.turnoverChance * turnoverMultiplier;
  const feet = getSeparation(handler, "highPost", defender, HIGH_POST.maxFeet);

  const ownShot = getShotValue(context, handlerId, getShotKind(context, handlerId), { caught: false, extraFeet: feet }).value;

  let cutterId = null;
  let bestStrength = 0;
  for (const id of context.offense.assignment) {
    const strength = id === handlerId ? 0 : getCardStrengthOf(getPlayer(context, id), "cutter");
    if (strength > bestStrength) {
      bestStrength = strength;
      cutterId = id;
    }
  }

  let cutValue = 0;
  if (cutterId !== null) {
    const after = { ...context, cut: { playerId: cutterId }, bonusFeet: { ...context.bonusFeet } };
    after.bonusFeet[cutterId] = (after.bonusFeet[cutterId] || 0) + HIGH_POST.cutterFeet * bestStrength;
    const difficulty = getPassDifficulty(context.zoneOf[handlerId], context.zoneOf[cutterId], context.defenders, handlerId);
    cutValue = PASS_VALUE_FACTOR * getPassChance(handler, difficulty) * getCatchValue(after, cutterId, 0);
  }

  return [{
    type: "highPost",
    feet,
    turnover,
    cutterId: cutValue > ownShot ? cutterId : null,
    cutterFeet: HIGH_POST.cutterFeet * bestStrength,
    value: (1 - turnover) * Math.max(ownShot, cutValue),
  }];
}

// The feet between the handler and his defender after a screen. The defender's screenNavigation takes feet off it (or adds
// some below the reference). Without screenNavigation (old saves) it is the plain feet.
function getScreenGap(feet, defender) {
  if (defender.screenNavigation === undefined) {
    return feet;
  }
  const navigation = (defender.screenNavigation - PICK_AND_ROLL.navigationReference) * PICK_AND_ROLL.navigationFeetPerRating;
  return Math.max(0, feet - navigation);
}

// The pick and roll: the best screener among the teammates, rolling or popping depending on which card he is better at.
function getPickAndRollOption(context, turnoverMultiplier) {
  const handlerId = context.handlerId;
  const handler = getPlayer(context, handlerId);
  const defender = context.matchup[handlerId];

  let screenerId = null;
  let role = "roll";
  let bestStrength = -1;
  for (const id of context.offense.assignment) {
    if (id === handlerId) {
      continue;
    }
    const player = getPlayer(context, id);
    const rolling = getCardStrengthOf(player, "roller");
    const popping = getCardStrengthOf(player, "popper");
    const strength = Math.max(rolling, popping) + getCardStrengthOf(player, "screener");
    if (strength > bestStrength) {
      bestStrength = strength;
      screenerId = id;
      role = rolling >= popping ? "roll" : "pop";
    }
  }
  if (screenerId === null) {
    return [];
  }

  const screener = getPlayer(context, screenerId);
  const feet = getSeparation(handler, "pickAndRoll", defender, PICK_AND_ROLL.maxFeet) + PICK_AND_ROLL.screenerBonusFeet * getCardStrengthOf(screener, "screener");
  const turnover = PICK_AND_ROLL.turnoverChance * turnoverMultiplier;

  // The screen takes the handler's defender off him: he trails behind the handler by the gap. How big it is depends on how
  // well he gets through screens (screenNavigation).
  const gap = getScreenGap(feet, defender);

  // What the handler and the screener would have after the pick and roll, to value the card.
  const after = { ...context, afterPickAndRoll: true, pickAndRoll: { screenerId, role }, bonusFeet: { ...context.bonusFeet } };
  after.defenders = displaceDefender(context.defenders, handlerId, context.zoneOf[handlerId], gap);
  after.bonusFeet[screenerId] = (after.bonusFeet[screenerId] || 0) + PICK_AND_ROLL.rollerFeet;

  const handlerShot = getShotValue(after, handlerId, getShotKind(after, handlerId), { caught: false }).value;
  const difficulty = getPassDifficulty(context.zoneOf[handlerId], context.zoneOf[screenerId], context.defenders, handlerId);
  const passChance = getPassChance(handler, difficulty);
  const screenerShot = PASS_VALUE_FACTOR * passChance * getCatchValue(after, screenerId, 0);

  return [{
    type: "pickAndRoll",
    screenerId,
    role,
    gap,
    turnover,
    value: (1 - turnover) * Math.max(handlerShot, screenerShot),
  }];
}

// Picks one option with a softmax over the values, so better options are more likely but never certain.
function pickOption(options, rng) {
  const best = Math.max(...options.map(function (option) {
    return option.value;
  }));
  const weights = options.map(function (option) {
    return Math.exp((option.value - best) / PICK_TEMPERATURE);
  });
  const total = weights.reduce(function (sum, weight) {
    return sum + weight;
  }, 0);

  let roll = rng() * total;
  for (let i = 0; i < options.length; i++) {
    roll -= weights[i];
    if (roll <= 0) {
      return options[i];
    }
  }
  return options[options.length - 1];
}

function getVisibleIds(context) {
  const handlerId = context.handlerId;
  const handler = getPlayer(context, handlerId);
  const teammates = context.offense.assignment.filter(function (id) {
    return id !== handlerId;
  }).map(function (id) {
    return { id, zone: context.zoneOf[id] };
  });
  const passer = { id: handlerId, passIQ: handler.passIQ, zone: context.zoneOf[handlerId] };
  context.visionCount++;
  return rollVision(passer, teammates, [context.visionSeed, context.visionCount], context.defenders).visibleIds;
}

function freeThrows(context, shooter, count, result) {
  const chance = getFreeThrowChance(shooter);
  for (let i = 0; i < count; i++) {
    result.fta++;
    if (context.rng() < chance) {
      result.ftm++;
      result.points++;
    }
  }
}

// Takes a shot: foul, make or miss, and what follows. Returns true when the possession is over.
function takeShot(context, shooterId, kind, extraFeet, late, result) {
  const shooter = getPlayer(context, shooterId);
  const info = getShotValue(context, shooterId, kind, { caught: context.caught, extraFeet, late });
  const fouled = context.rng() < info.foulChance;
  const made = context.rng() < info.chance;

  result.shots.push({
    kind,
    made,
    assisted: made && context.caught && context.lastPasserId !== null,
    shooterId,
  });
  if (made && context.caught && context.lastPasserId !== null) {
    result.assists++;
  }

  if (made) {
    result.points += shotPoints[kind];
    if (fouled) {
      freeThrows(context, shooter, 1, result);
    }
    result.ended = "made";
    return true;
  }
  if (fouled) {
    freeThrows(context, shooter, kind === "three" ? 3 : 2, result);
    result.ended = "fouled";
    return true;
  }

  const contest = getReboundContest(context, kind);
  if (context.rng() >= contest.chance) {
    result.ended = "defensiveRebound";
    return true;
  }

  // Offensive rebound: the possession goes on with the rebounder, and the defense resets.
  result.offensiveRebounds++;
  const rebounder = pickRebounder(context, contest.offenseWeights);
  context.handlerId = rebounder;
  // Everybody is back in his starting spot (a driver stands where the set puts him).
  context.zoneOf = { ...context.offense.zoneOf };
  context.attackers = context.attackers.map(function (attacker) {
    return { ...attacker, zone: context.zoneOf[attacker.id] };
  });
  context.defenders = createDefenders(context.attackers, rebounder);
  context.caught = false;
  context.afterPickAndRoll = false;
  context.pickAndRoll = null;
  context.highPostUsed = false;
  context.cut = null;
  context.bonusFeet = {};
  context.lastPasserId = null;
  context.actionsLeft = ACTIONS_AFTER_OFFENSIVE_REBOUND;
  return false;
}

// The offensive player who got the rebound, picked by the weights of the contest.
function pickRebounder(context, weights) {
  const total = weights.reduce(function (sum, entry) {
    return sum + entry.weight;
  }, 0);
  let roll = context.rng() * total;
  for (const entry of weights) {
    roll -= entry.weight;
    if (roll <= 0) {
      return entry.id;
    }
  }
  return weights[weights.length - 1].id;
}

export function simulatePossession(offense, defense, rng) {
  const context = createContext(offense, defense, rng);
  const result = {
    points: 0,
    shots: [],
    fta: 0,
    ftm: 0,
    turnover: false,
    assists: 0,
    offensiveRebounds: 0,
    passes: 0,
    cards: {},
    ended: null,
  };

  while (true) {
    const options = getOptions(context, context.actionsLeft <= 1 ? [] : getVisibleIds(context));
    const picked = pickOption(options, rng);
    context.actionsLeft -= picked.cost === undefined ? 1 : picked.cost;

    if (picked.type === "shoot") {
      const late = context.actionsLeft <= 0;
      if (takeShot(context, context.handlerId, picked.kind, 0, late, result)) {
        return result;
      }
      continue;
    }

    if (picked.type === "pass") {
      result.passes++;
      if (rng() >= picked.passChance) {
        result.turnover = true;
        result.ended = "turnover";
        return result;
      }
      context.lastPasserId = context.handlerId;
      context.handlerId = picked.receiverId;
      context.defenders = advanceDefenders(context.defenders, context.attackers, picked.receiverId, context.matchup);
      context.caught = true;
      context.bonusFeet = { ...context.bonusFeet };
      continue;
    }

    // A drive step: he can lose the ball, otherwise he is on the other end of the step and his defender is behind him.
    if (picked.type === "drive") {
      result.cards.drive = (result.cards.drive || 0) + 1;
      if (rng() < picked.turnover) {
        result.turnover = true;
        result.ended = "turnover";
        return result;
      }
      const moved = applyDriveStep(context, context.handlerId, picked.step);
      context.zoneOf = moved.zoneOf;
      context.attackers = moved.attackers;
      context.defenders = moved.defenders;
      context.bonusFeet = moved.bonusFeet;
      context.caught = false;
      context.lastPasserId = null;
      continue;
    }

    // An on-ball card: the handler can lose the ball, or gets separation for his next action.
    result.cards[picked.type] = (result.cards[picked.type] || 0) + 1;
    if (rng() < picked.turnover) {
      result.turnover = true;
      result.ended = "turnover";
      return result;
    }
    context.caught = false;
    context.lastPasserId = null;
    context.bonusFeet = { ...context.bonusFeet };
    if (picked.type === "highPost") {
      context.highPostUsed = true;
      context.bonusFeet[context.handlerId] = (context.bonusFeet[context.handlerId] || 0) + picked.feet;
      if (picked.cutterId !== null) {
        context.cut = { playerId: picked.cutterId };
        context.bonusFeet[picked.cutterId] = (context.bonusFeet[picked.cutterId] || 0) + picked.cutterFeet;
      }
    } else if (picked.type === "pickAndRoll") {
      context.afterPickAndRoll = true;
      context.pickAndRoll = { screenerId: picked.screenerId, role: picked.role };
      context.defenders = displaceDefender(context.defenders, context.handlerId, context.zoneOf[context.handlerId], picked.gap);
      context.bonusFeet[picked.screenerId] = (context.bonusFeet[picked.screenerId] || 0) + PICK_AND_ROLL.rollerFeet;
    } else {
      context.bonusFeet[context.handlerId] = (context.bonusFeet[context.handlerId] || 0) + picked.feet;
    }
  }
}

// Used by the log text of the match page and the harness.
export function getPlaytypeLabel(typeId) {
  return playtypes[typeId].label;
}
