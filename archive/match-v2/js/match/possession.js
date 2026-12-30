import { getDefReachFeet, getDefEffect } from "../match3/rules/defCards.js";
import { USAGE_MIN_TEAM_SHOTS, USAGE_MAX_FEET, USAGE_FREE_SHARE, USAGE_FEET_PER_SHARE } from "../../data/match/staminaConfig.js";
import { clamp } from "../shared/utils.js";
import * as weightConfig from "../../data/match/weightConfig.js";
import * as pnrMoves from "../../data/match/pnrMoves.js";
import { createCourtPhase, createInboundPhase, makeCourtFrame } from "./courtPhase.js";
import { HALF_COURT_POINT } from "../../data/match/entryConfig.js";
import { createUtility } from "../match3/rules/winChance.js";
import { getInboundPlan, getInboundOptions, choosePress } from "./inbound.js";
import { FOUL_SPOTS } from "../../data/match/foulSpotsConfig.js";
import { FOUL_LEVELS } from "../../data/match/foulHardnessConfig.js";
import { getContactScale, getMissChance, rollLevel, rollInjury, getDrawScale, rollFlop, judgeLevel, isCalled } from "../match3/rules/foulCalls.js";
import { TEAM_FOUL_BONUS, PERSONAL_FOUL_LIMIT } from "../../data/match/gameConfig.js";
import { POSSESSION_POINTS } from "../../data/match/winChanceConfig.js";
import { DEFAULT_PRESS, INBOUND_PRESS, INBOUND_FOUL_FREE_THROWS, PRESS_NOISE_SD } from "../../data/match/inboundConfig.js";
import * as offBallConfig from "../../data/match/offBallConfig.js";
import { zones } from "../../data/match/zones.js";
import { playtypes } from "../../data/player/playtypes.js";
import { createDefenders, advanceDefenders, getDistanceFromMan, getSchemeStance } from "./defense.js";
import { rollVision } from "./vision.js";
import { getPassDifficulty } from "./passDifficulty.js";
import { matchDefenders } from "../match3/team/matchTeam.js";
import { schemes, defaultSchemeId } from "../../data/match/schemes.js";
import { getReboundContest, getOutletChance } from "./rebound.js";
import { canDriveFrom, getDriveSteps, applyDriveStep, displaceDefender, offsetDefender, getReadChance } from "./drive.js";
import { findHelper, applyHelp, findRotator, applyRotation, getRightCallChance, getHelpContestPenalty } from "./help.js";
import { HELP_TRIGGER_ZONES } from "../../data/match/helpConfig.js";
import { getSeeChance } from "./vision.js";
import { getEntryPlan } from "./entry.js";
import { getGamblePrompt, getPickPrompt, getDoublePrompt, getReboundPrompt, getCoveragePrompt, getStancePrompt, getCrashPrompt, COVERAGE_SCHEMES, STANCES } from "./prompts.js";
import { getGambleStealChance, getGambleOutFeet, decideGamble } from "./gamble.js";
import { distanceToSegment } from "./lane.js";
import { GAMBLE } from "../../data/match/gambleConfig.js";
import { getRaceSeconds, getTopSpeed } from "./race.js";
import {
  TRANSITION_BASKET_Y,
  TRANSITION_ZONES,
  TRANSITION_SET_ZONE_BONUS,
  TRANSITION_SEPARATION_SHARE,
  TRANSITION_OPEN_MIN_FEET,
  TRANSITION_OPEN_MAX_FEET,
  TRANSITION_RUNNER_FEET,
  TRANSITION_DEFAULT_Y,
  TRANSITION_STEAL_BREAKAWAY_CHANCE,
  TRANSITION_STEAL_BREAKAWAY_FEET,
  TRANSITION_CLEAR_MARGIN_SECONDS,
  TRANSITION_CLEAR_FEET,
  TRANSITION_CLEAR_CHANCE_SHARE,
} from "../../data/match/transitionConfig.js";
import { getDriftScale, getScreenScale, getShootBias } from "../match3/rules/coachSettings.js";
import { getTacticsNoiseScale } from "./coach.js";
import { getMatchupNoise, sampleNoise, getSwitchChance, getSwitchThreshold, chooseAssignment } from "../match3/rules/matchupChoice.js";
import { DRIVE_STEP_COST, DRIVE_TURNOVER_CHANCE, DRIVE_STOPPED_TURNOVER_CHANCE, DRIVE_ISOLATION_OFFSET_CHANCE } from "../../data/match/driveConfig.js";
import {
  getShotKindOfZone,
  getShotChance,
  getFoulChance,
  getFreeThrowChance,
  getPassChance,
  getStealFactor,
  getBlockChance,
  getWingspanReachFeet,
  getBlockers,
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
  DOUBLE_TEAM,
  OFF_SCREEN_SHOOTER,
  PICK_TEMPERATURE,
  LATE_CLOCK_CLOSER_FEET,
  PICK_TEMPERATURE_PER_ON_BALL_IQ,
  PICK_TEMPERATURE_MIN_FACTOR,
  PICK_TEMPERATURE_MAX_FACTOR,
  ON_BALL_IQ_REFERENCE_RATING,
  PASS_VALUE_FACTOR,
  ACTIONS_PER_POSSESSION,
  ACTIONS_AFTER_OFFENSIVE_REBOUND,
  TURNOVER_STEAL_SHARE,
  POSTERIZER_MIN_DUNK,
  POSTERIZER_MAX_DISTANCE_FEET,
  REBOUND_RETREAT_BACK_FEET,
  OUTLET_TURNOVER_SHARE,
  REBOUND_LEAK_AHEAD_FEET,
} from "../../data/match/outcomeConfig.js";

// One possession of an offense against a defense, picked and rolled automatically.
// offense and defense come from createMatchTeam. rng is a function that returns a number from 0 up to 1.
// Returns what happened: { points, shots, fta, ftm, turnover, assists, assistFrom (assists by the zone the passer stood in), offensiveRebounds, passes, cards (how often each on-ball card was run), ended }.
// shots is a list of { kind, made, assisted, shooterId }.

function getBallHandlerScore(player) {
  return player.ballHandling * 0.5 + player.passing * 0.3 + player.passIQ * 0.2;
}

// Who brings the ball up: offense.bringUpId when the coach has set one (and he is on the floor), else the best ball handler.
function getBringUp(offense) {
  const chosen = offense.bringUpId === undefined ? undefined : offense.playersById[offense.bringUpId];
  if (chosen !== undefined) {
    return chosen;
  }
  return offense.players.reduce(function (best, player) {
    return getBallHandlerScore(player) > getBallHandlerScore(best) ? player : best;
  });
}

// The state of the possession as it goes on.
// The player whose first action is worth the most (Ola: the first touch goes to whoever gives the best points per possession).
// Each of the five is tried as the starter, and his value is the best of his options at the start, passes to all four teammates
// counted as seen. A greedy first-action value, not a full possession. options.starterId fixes who starts.
function pickStarterByValue(offense, defense, withEntry, transitionSetup) {
  const bringUpId = getBringUp(offense).id;
  let best = null;
  let bestValue = -Infinity;
  for (const player of offense.players) {
    const context = createContext(offense, defense, function () { return 0.5; }, { starterId: player.id, transition: transitionSetup !== null && transitionSetup !== undefined, transitionSetup });
    const others = offense.players.filter(function (other) { return other.id !== player.id; }).map(function (other) { return other.id; });
    // With the entry, his first action comes later (the clock the entry costs) and only if the carry and the entry pass succeed.
    let chance = 1;
    if (withEntry) {
      const plan = getEntryPlan(context, player.id, bringUpId);
      context.actionsLeft = plan.actionsLeft;
      chance = plan.successChance;
    }
    const value = chance * Math.max(...getOptions(context, others).map(function (option) { return option.value; }));
    if (value > bestValue) {
      bestValue = value;
      best = player;
    }
  }
  return best;
}

// Transition: who is open and who guards whom. positions is where everyone stood when the ball was lost ({ offense, defense }, each a
// list of { id, x, y }, from the possession before: its offense is now the defense). A runner's lead is how much closer to the
// basket he is than his defender; his speed against his defender's speed and the defender's lateral quickness change it into open
// feet. The defense then switches men where that lowers the best shot of the offense, as well as its defensiveIQ lets it see.
function getTransitionSetup(offense, defense, rng, from, matchupIds) {
  const matchup = matchupIds === undefined ? matchDefenders(offense, defense) : getMatchupFromIds(defense, matchupIds);
  const base = createContext(offense, defense, function () { return 0.5; }, { starterId: offense.assignment[0] });

  function findEntry(list, id) {
    return list === undefined ? undefined : list.find(function (item) { return item.id === id; });
  }

  // The feet a player runs from where he stood to a zone of the court the new offense attacks (his start is in the feet of the court of the possession
  // before, so the zone is turned around: x -> -x, y -> length - y). A player with no recorded place starts TRANSITION_DEFAULT_Y feet out.
  function feetToZone(list, id, zoneId) {
    const entry = findEntry(list, id);
    const zone = zones[zoneId];
    if (entry === undefined) {
      return Math.max(0, TRANSITION_BASKET_Y + 5.25 - TRANSITION_DEFAULT_Y - zone.y);
    }
    return Math.hypot(entry.x + zone.x, entry.y - (TRANSITION_BASKET_Y + 5.25 - zone.y));
  }

  const stealerId = from === undefined || from.stealerId === undefined ? null : from.stealerId;
  const breakaway = stealerId !== null && offense.playersById[stealerId] !== undefined && rng() < TRANSITION_STEAL_BREAKAWAY_CHANCE;

  function getOpenFeet(runnerId, defender, zoneId) {
    const runner = offense.playersById[runnerId];
    const runnerFeet = feetToZone(from === undefined ? undefined : from.defense, runnerId, zoneId);
    const defenderFeet = feetToZone(from === undefined ? undefined : from.offense, defender.id, zoneId);
    const ahead = getRaceSeconds(defender, defenderFeet, true) - getRaceSeconds(runner, runnerFeet, false);
    let feet = clamp(ahead * getTopSpeed(runner) * TRANSITION_SEPARATION_SHARE, TRANSITION_OPEN_MIN_FEET, TRANSITION_OPEN_MAX_FEET);
    if (runner.loadout.includes("transitionRunner")) {
      feet += TRANSITION_RUNNER_FEET * getCardStrengthOf(runner, "transitionRunner");
    }
    return feet + (breakaway && runnerId === stealerId ? TRANSITION_STEAL_BREAKAWAY_FEET : 0);
  }

  // The context with these zones for the runners (defenders stand in their men's zones).
  function withZones(zoneOfRunner) {
    const attackers = base.attackers.map(function (attacker) { return { ...attacker, zone: zoneOfRunner[attacker.id] }; });
    return { ...base, attackers, zoneOf: { ...base.zoneOf, ...zoneOfRunner }, defenders: createDefenders(attackers, base.handlerId, base.scheme) };
  }

  // Who runs to which zone: the assignment of the five runners to the zones of a fast break that is worth the most (each runner's shot from his zone against
  // the man the defense would give him, with the open feet of his race to it). Without recorded positions (the first possession) the set zones stay.
  let assigned = { ...base.zoneOf };
  if (from !== undefined && from.defense !== undefined && TRANSITION_ZONES.length === offense.assignment.length) {
    const ids = offense.assignment;
    const pairValue = ids.map(function (id) {
      return TRANSITION_ZONES.map(function (zoneId) {
        const context = withZones({ ...base.zoneOf, [id]: zoneId });
        const feet = getOpenFeet(id, matchup[id], zoneId);
        const pair = { ...context, matchup, bonusFeet: { [id]: feet }, caught: false };
        return getShotValue(pair, id, getShotKind(pair, id), { caught: false, late: false }).value + (base.zoneOf[id] === zoneId ? TRANSITION_SET_ZONE_BONUS : 0);
      });
    });
    let bestSum = -Infinity;
    let bestPick = null;
    const pick = [];
    const used = new Set();
    (function search(index, sum) {
      if (index === ids.length) {
        if (sum > bestSum) {
          bestSum = sum;
          bestPick = [...pick];
        }
        return;
      }
      for (let z = 0; z < TRANSITION_ZONES.length; z++) {
        if (!used.has(z)) {
          used.add(z);
          pick.push(z);
          search(index + 1, sum + pairValue[index][z]);
          pick.pop();
          used.delete(z);
        }
      }
    })(0, 0);
    assigned = { ...base.zoneOf };
    ids.forEach(function (id, index) { assigned[id] = TRANSITION_ZONES[bestPick[index]]; });
  }
  const placed = withZones(assigned);

  // What the runner's best shot is worth against this defender, and how open he is.
  function getMatchValue(runnerId, defender) {
    const feet = getOpenFeet(runnerId, defender, assigned[runnerId]);
    const context = { ...placed, matchup: { ...matchup, [runnerId]: defender }, bonusFeet: { [runnerId]: feet }, caught: false };
    return { value: getShotValue(context, runnerId, getShotKind(context, runnerId), { caught: false, late: false }).value, feet };
  }

  const runners = offense.assignment;
  const defenders = runners.map(function (id) { return matchup[id]; });
  const table = runners.map(function (id) {
    return defenders.map(function (defender) { return getMatchValue(id, defender); });
  });
  // What each defender thinks each matchup is worth: the true value plus noise from his own defensiveIQ.
  const seen = table.map(function (row) {
    return row.map(function (cell, j) {
      return cell.value + sampleNoise(rng, getMatchupNoise(defenders[j].defensiveIQ));
    });
  });
  const chosen = chooseAssignment(seen);

  const result = {};
  const bonusFeet = {};
  let switches = 0;
  runners.forEach(function (id, i) {
    result[id] = defenders[chosen[i]];
    bonusFeet[id] = table[i][chosen[i]].feet;
    if (chosen[i] !== i) {
      switches++;
    }
  });
  // The clear runners: ahead of every one of the five defenders in the race to the rim (the defenders must turn), not only of his own man.
  const clear = {};
  if (from !== undefined && from.defense !== undefined && from.offense !== undefined) {
    for (const id of runners) {
      const runner = offense.playersById[id];
      const runnerSeconds = getRaceSeconds(runner, feetToZone(from.defense, id, "rim"), false);
      const fastest = Math.min(...defenders.map(function (defender) { return getRaceSeconds(defender, feetToZone(from.offense, defender.id, "rim"), true); }));
      clear[id] = fastest - runnerSeconds >= TRANSITION_CLEAR_MARGIN_SECONDS;
    }
  }
  return { matchup: result, bonusFeet, zones: assigned, switches: switches / 2, usualFeet: runners.map(function (id, i) { return table[i][i].feet; }), clear };
}

// A matchup { attackerId: defender player } from { attackerId: defender id }, with the players of this possession's defense.
function getMatchupFromIds(defense, ids) {
  return Object.fromEntries(Object.entries(ids).map(function ([attackerId, defenderId]) { return [attackerId, defense.playersById[defenderId]]; }));
}

// The matchup the defense chooses against this offense (Ola: the order is set once and stays until someone subs): the assignment of its
// five defenders to the five offensive players that looks best to the coach, who sees each matchup with noise that shrinks with his Defense
// stat (chooseAssignment). It starts from the usual position on position and only changes it when another assignment looks
// better by more than the threshold. The coach can set assignments (defense.assignments, { defenderId: attackerId }): they hold while both
// players are on the floor and the defense chooses the rest. Returns { attackerId: defender id }.
export function chooseMatchup(offense, defense, rng) {
  const { runners, defenders, table } = getHalfCourtMatchupTable(offense, defense);
  // The coach's Defense stat is how well he sees what a matchup is worth (Ola: the matchup is his call; the players' IQ is for the flow of
  // the game).
  const seen = table.map(function (row) {
    return row.map(function (value, j) {
      return value + sampleNoise(rng, getMatchupNoise(defense.coach.defense));
    });
  });
  // The coach's assignments hold while both players are on the floor.
  const fixed = [];
  for (const [defenderId, attackerId] of Object.entries(defense.assignments === undefined ? {} : defense.assignments)) {
    const i = runners.findIndex(function (runner) { return String(runner.id) === String(attackerId); });
    const j = defenders.findIndex(function (defender) { return String(defender.id) === String(defenderId); });
    if (i !== -1 && j !== -1 && !fixed.some(function (pair) { return pair[0] === i || pair[1] === j; })) {
      fixed.push([i, j]);
    }
  }
  const chosen = chooseAssignment(seen, fixed);
  return Object.fromEntries(runners.map(function (runner, i) { return [runner.id, defenders[chosen[i]].id]; }));
}

// What each offensive player's best shot is worth against each defender of the other team in a half-court set (nobody open on top of
// the set's own spacing): table[i][j] is runner i (offense.assignment order) against defender j (the order of defense.players picked for
// the usual matchup). usual is the defender index each runner has in the usual (position) matchup. For the matchup report.
export function getHalfCourtMatchupTable(offense, defense) {
  const matchup = matchDefenders(offense, defense);
  const base = createContext(offense, defense, function () { return 0.5; }, { starterId: offense.assignment[0] });
  const defenders = offense.assignment.map(function (id) { return matchup[id]; });
  const table = offense.assignment.map(function (id) {
    return defenders.map(function (defender) {
      const context = { ...base, matchup: { ...matchup, [id]: defender }, caught: false };
      return getShotValue(context, id, getShotKind(context, id), { caught: false, late: false }).value;
    });
  });
  return { runners: offense.assignment.map(function (id) { return offense.playersById[id]; }), defenders, table };
}

// Where everyone stands now: the offense by zone, the defense where the defenders are. Used to start a transition.
function getEndPositions(context) {
  return {
    offense: context.offense.assignment.map(function (id) {
      const back = context.retreaters !== undefined && context.retreaters.has(id) ? REBOUND_RETREAT_BACK_FEET : 0;
      return { id, x: zones[context.zoneOf[id]].x, y: zones[context.zoneOf[id]].y + back };
    }),
    defense: context.defenders.map(function (defender) {
      const id = context.matchup[defender.manId].id;
      const ahead = context.leakers !== undefined && context.leakers.has(id) ? REBOUND_LEAK_AHEAD_FEET : 0;
      return { id, x: defender.x, y: defender.y + ahead };
    }),
  };
}

// options.starter: "best" (default) the best ball handler starts with the ball, "value" the player whose first action is worth the
// most, "random" any of the five (the harness uses it
// to find what each slot does when it has the first touch).
function createContext(offense, defense, rng, options) {
  const baseMatchup = options.matchupIds === undefined ? matchDefenders(offense, defense) : getMatchupFromIds(defense, options.matchupIds);
  const scheme = schemes[defense.schemeId === undefined ? defaultSchemeId : defense.schemeId];
  // In a transition the runners may be in other zones than the set gives them (see getTransitionSetup).
  const runZones = options.transitionSetup && options.transitionSetup.zones ? options.transitionSetup.zones : {};
  const attackers = offense.assignment.map(function (id) {
    return { id, zone: runZones[id] === undefined ? offense.zoneOf[id] : runZones[id], threePoint: offense.playersById[id].threePoint };
  });
  let starter;
  if (options.starterId !== undefined) {
    starter = offense.playersById[options.starterId];
  } else if (options.starter === "random") {
    starter = offense.players[Math.floor(rng() * offense.players.length)];
  } else if (options.starter === "value") {
    starter = pickStarterByValue(offense, defense, options.entry !== false && options.transition !== true, options.transitionSetup);
  } else {
    starter = offense.players.reduce(function (best, player) {
      return getBallHandlerScore(player) > getBallHandlerScore(best) ? player : best;
    });
  }

  return {
    offense,
    defense,
    rng,
    attackers,
    zoneOf: { ...offense.zoneOf, ...runZones },
    matchup: options.transitionSetup ? options.transitionSetup.matchup : baseMatchup,
    baseMatchup,
    handlerId: starter.id,
    scheme,
    defenders: createDefenders(attackers, starter.id, scheme),
    caught: false,
    afterPickAndRoll: false,
    pickAndRoll: null,
    highPostUsed: false,
    cut: null,
    transition: options.transition === true,
    bonusFeet: options.transitionSetup ? options.transitionSetup.bonusFeet : {},
    lastPasserId: null,
    actionsLeft: ACTIONS_PER_POSSESSION,
    visionSeed: Math.floor(rng() * 1e9),
    visionCount: 0,
    referee: options.referee,
    foulFloor: options.foulFloor || 0,
    controlled: options.controlled === undefined ? null : options.controlled,
    steerHandlerId: null,
    stances: {},
    stanceAsked: false,
    lastMove: {},
    utility: createUtility(options.situation),
    teamFouls: options.teamFouls,
    fouls: { ...options.fouls },
    timeoutAvailable: options.timeoutAvailable === true,
  };
}

function getPlayer(context, playerId) {
  return context.offense.playersById[playerId];
}

// A player of either team.
function getAnyPlayer(context, playerId) {
  return context.offense.playersById[playerId] || context.defense.playersById[playerId];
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
  if (roll) {
    return "rim";
  }
  return getShotKindOfZone(context.zoneOf[playerId]);
}

// How far the defender of a catching player is taken off him by a screen: his off-screen shooter card (if he has it), plus the best screener among
// the teammates whose zone touches his (as on a pick and roll), less what his defender's screenNavigation gets him through.
function getOffScreenFeet(context, playerId) {
  const strength = getCardStrengthOf(getPlayer(context, playerId), "offScreenShooter");
  const point = zones[context.zoneOf[playerId]];
  let screener = 0;
  for (const id of context.offense.assignment) {
    const other = zones[context.zoneOf[id]];
    if (id !== playerId && Math.hypot(point.x - other.x, point.y - other.y) <= PICK_AND_ROLL.maxScreenerDistanceFeet) {
      screener = Math.max(screener, getCardStrengthOf(getPlayer(context, id), "screener"));
    }
  }
  return getScreenGap(OFF_SCREEN_SHOOTER.maxFeet * strength + OFF_SCREEN_SHOOTER.screenerFeet * screener, context.matchup[playerId]);
}

// The situation of a shot, as getShotChance wants it. defenders and distance can be given for a player who has not caught the ball yet.
// The defense keys on a player who has taken more than his share of the team's shots this game: he gets less room (data/match/staminaConfig.js USAGE_*).
function getUsageFeet(context, playerId) {
  const shots = context.offense.shots;
  const total = context.offense.shotTotal;
  if (shots === undefined || total < USAGE_MIN_TEAM_SHOTS) {
    return 0;
  }
  const share = (shots[playerId] || 0) / total;
  return Math.min(USAGE_MAX_FEET, Math.max(0, share - USAGE_FREE_SHARE) * USAGE_FEET_PER_SHARE);
}

function getSituation(context, playerId, options) {
  const defenders = options.defenders || context.defenders;
  const defender = defenders.find(function (entry) {
    return entry.manId === playerId;
  });
  // On the last action there is no time to make room: the defender is closer.
  const lateFeet = options.late === true ? LATE_CLOCK_CLOSER_FEET : 0;
  const offBallFeet = playerId === context.handlerId ? 0 : context.scheme.offBallOpenFeet;
  const distance = Math.max(0, getDistanceFromMan(defender, context.attackers) + (options.extraFeet || 0) + (context.bonusFeet[playerId] || 0) + offBallFeet - getUsageFeet(context, playerId) - lateFeet - getWingspanReachFeet(context.matchup[playerId]) - getDefReachFeet(context.matchup[playerId], options.kind));

  return {
    defenderDistance: distance,
    defender: context.matchup[playerId],
    defenderPoints: defenders.map(function (entry) {
      return { x: entry.x, y: entry.y, player: context.matchup[entry.manId] };
    }),
    zone: context.zoneOf[playerId],
    caught: options.caught,
    afterPickAndRoll: context.afterPickAndRoll && options.caught,
    transition: context.transition,
    late: options.late === true,
  };
}

// The expected points of a shot, including free throws from a foul.
function getShotValue(context, playerId, kind, options) {
  const player = getPlayer(context, playerId);
  const situation = getSituation(context, playerId, { ...options, kind: kind });
  const helpPenalty = getHelpContestPenalty(options.defenders || context.defenders, zones[context.zoneOf[playerId]], playerId, context.matchup, kind);
  const chance = Math.max(0, getShotChance(player, kind, situation) - helpPenalty);
  const foulChance = getFoulChance(kind, situation.defenderDistance);
  const freeThrow = getFreeThrowChance(player);
  const freeThrows = kind === "three" ? 3 : 2;

  const blockChance = getBlockChance(kind, situation);
  // Late in a close game points are valued by what they do to the chance of winning (see winChance.js); otherwise a point is a point.
  const utility = context.utility === null || context.utility === undefined ? null : context.utility;
  const points = shotPoints[kind];
  const made = utility === null ? points : utility(points);
  const freeThrowPoint = utility === null ? 1 : utility(1);
  const andOne = utility === null ? 1 : utility(points + 1) - utility(points);
  const value = (1 - blockChance) * (chance * made + foulChance * (chance * freeThrow * andOne + (1 - chance) * freeThrows * freeThrow * freeThrowPoint));
  return { value, chance, foulChance, blockChance, freeThrow, situation };
}

// The value of a player taking a pass: his shot after the defenders have moved toward him.
function getCatchShot(context, receiverId, extraFeet) {
  const movedDefenders = advanceDefenders(context.defenders, context.attackers, receiverId, context.matchup, context.scheme, context.stances);
  return getShotValue(context, receiverId, getShotKind(context, receiverId), {
    defenders: movedDefenders,
    caught: true,
    extraFeet,
  });
}

function getCatchValue(context, receiverId, extraFeet) {
  return getCatchShot(context, receiverId, extraFeet).value;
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
  options.push({ type: "shoot", kind: shotKind, value: shoot.value, chance: shoot.chance });
  if (last) {
    return options;
  }

  const baseDistance = getDefenderDistance(context, handlerId);
  const turnoverMultiplier = (1.5 - normalizeRating(handler.ballHandling)) * getStealFactor(defender, "hands") * context.scheme.turnoverScale;

  if (handler.loadout.includes("isolation")) {
    const feet = getSeparation(handler, "isolation", defender, ISOLATION.maxFeet) * context.scheme.cardFeetScale;
    const value = getShotValue(context, handlerId, shotKind, { caught: false, extraFeet: feet });
    const turnover = ISOLATION.turnoverChance * turnoverMultiplier;
    options.push({ type: "isolation", kind: shotKind, feet, turnover, value: (1 - turnover) * value.value, chance: (1 - turnover) * value.chance });
  }

  if (canRunCard(handler, "lowPost", handlerZone)) {
    options.push(getLowPostOption(context, turnoverMultiplier));
  }

  // No drive for a roller or cutter who has a rim shot: he is already there (Ola), and a drive judged from the zone he started in would
  // contradict the shot, which is judged from where he is.
  if (shotKind !== "rim" && canDriveFrom(handlerZone)) {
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
    const passChance = getPassChance(handler, difficulty, getPassStealFactor(context, handlerId, receiverId));
    const value = PASS_VALUE_FACTOR * passChance * getCatchValue(context, receiverId, 0);
    options.push({ type: "pass", receiverId, difficulty, passChance, value });
  }
  // The coach's shooting setting for this player (see coachSettingsConfig.js): a nudge to the value of his own shots.
  const bias = getShootBias(handler, context.offense.settings);
  if (bias !== 0) {
    for (const option of options) {
      if (option.type === "shoot" || option.type === "isolation") {
        option.value += bias;
      }
    }
  }
  return options;
}

// How much the defense's steal ratings change the chance this pass is lost: the better of the passer's defender and the receiver's.
function getPassStealFactor(state, passerId, receiverId) {
  return Math.max(getStealFactor(state.matchup[passerId], "passingLanes"), getStealFactor(state.matchup[receiverId], "passingLanes"));
}

// What a pass to a teammate is worth before the vision roll: the chance the handler sees him, the chance the pass is completed
// and the teammate's shot after the catch (the same value a visible pass has in getOptions).
function getKickoutValue(state, handlerId, receiverId) {
  const handler = getPlayer(state, handlerId);
  const passer = { id: handlerId, passIQ: handler.passIQ, zone: state.zoneOf[handlerId] };
  const seeChance = getSeeChance(passer, { id: receiverId, zone: state.zoneOf[receiverId] }, state.defenders);
  const difficulty = getPassDifficulty(passer.zone, state.zoneOf[receiverId], state.defenders, handlerId);
  const passChance = getPassChance(handler, difficulty, getPassStealFactor(state, handlerId, receiverId));
  return seeChance * PASS_VALUE_FACTOR * passChance * getCatchValue(state, receiverId, 0);
}

// What a state after a drive step is worth to the offense: the best of shooting from where it leaves him (a pull-up or a layup
// or dunk), driving on from there, and (when a defender helped) the pass to his open man. The passes he could make after an
// unhelped step are not counted here, they come up at the next action.
function getDriveStateValue(state, handlerId, turnoverMultiplier, kickoutId) {
  const last = state.actionsLeft <= 1;
  let best = getShotValue(state, handlerId, getShotKind(state, handlerId), { caught: false, late: last }).value;
  if (!last && kickoutId !== null) {
    best = Math.max(best, getKickoutValue(state, handlerId, kickoutId));
  }
  if (!last && canDriveFrom(state.zoneOf[handlerId])) {
    const deeper = getDriveValue(state, handlerId, turnoverMultiplier);
    if (deeper !== null) {
      best = Math.max(best, deeper.value);
    }
  }
  return best;
}

// Help after a drive step: null if nobody helps, else { help: where the helper goes, chance: that he helps, helped: the
// state with him there }. The helper makes the right call with a chance from his defensive IQ. The right call is the one
// that leaves the offense with less: his best shot or the pass to the man the helper left.
function getHelpPlan(after, handlerId, step) {
  if (!step.beaten && step.separation < after.scheme.helpTriggerFeet && !HELP_TRIGGER_ZONES.includes(step.targetZone)) {
    return null;
  }
  const help = findHelper(after, handlerId);
  if (help === null) {
    return null;
  }
  const helped = { ...after, defenders: applyHelp(after.defenders, help) };
  // A defender can rotate over to the open man, and the helper then has the rotator's man.
  const rotator = findRotator(helped, help.manId, handlerId);
  const rotation = rotator === null ? null : { ...rotator, chance: getRightCallChance(helped.matchup[rotator.manId]) };
  const rotated = rotation === null ? null : { ...helped, ...applyRotation(helped, rotation) };
  const last = after.actionsLeft <= 1;
  function offenseBest(state) {
    const shot = getShotValue(state, handlerId, getShotKind(state, handlerId), { caught: false, late: last }).value;
    return Math.max(shot, getKickoutValue(state, handlerId, help.manId));
  }
  const rightCall = getRightCallChance(after.matchup[help.manId]);
  const helpedBest = rotation === null ? offenseBest(helped) : (1 - rotation.chance) * offenseBest(helped) + rotation.chance * offenseBest(rotated);
  const helpIsRight = helpedBest < offenseBest(after);
  return { help, chance: helpIsRight ? rightCall : 1 - rightCall, helped, rotation, rotated };
}

// The expected points of the drive: the best of the sides he can drive to, each with the defense's help counted by its chance.
// null if there is no way to drive (his zone has none, or each way has a teammate in it).
function getDriveValue(context, handlerId, turnoverMultiplier) {
  const candidates = [];
  for (const step of getDriveSteps(context, handlerId)) {
    const after = applyDriveStep(context, handlerId, step);
    const plan = getHelpPlan(after, handlerId, step);
    let stateValue = getDriveStateValue(after, handlerId, turnoverMultiplier, null);
    if (plan !== null) {
      let helpedValue = getDriveStateValue(plan.helped, handlerId, turnoverMultiplier, plan.help.manId);
      if (plan.rotation !== null) {
        const rotatedValue = getDriveStateValue(plan.rotated, handlerId, turnoverMultiplier, plan.help.manId);
        helpedValue = (1 - plan.rotation.chance) * helpedValue + plan.rotation.chance * rotatedValue;
      }
      stateValue = (1 - plan.chance) * stateValue + plan.chance * helpedValue;
    }
    // A drive into a defender in the way can be stopped: he stays where he is, half an action is gone, and he may lose the ball.
    let stoppedValue = 0;
    if (step.stopChance > 0) {
      const stayed = { ...context, actionsLeft: context.actionsLeft - DRIVE_STEP_COST };
      const shot = getShotValue(stayed, handlerId, getShotKind(stayed, handlerId), { caught: false, late: stayed.actionsLeft <= 1 }).value;
      stoppedValue = (1 - DRIVE_STOPPED_TURNOVER_CHANCE * turnoverMultiplier) * shot;
      stateValue = (1 - step.stopChance) * stateValue + step.stopChance * stoppedValue;
    }
    const turnover = DRIVE_TURNOVER_CHANCE * turnoverMultiplier;
    candidates.push({ step, turnover, value: (1 - turnover) * stateValue, help: plan === null ? null : { help: plan.help, chance: plan.chance, rotation: plan.rotation } });
  }
  if (candidates.length === 0) {
    return null;
  }

  // The read: the handler sees each lane in turn, best first, with a chance from his passIQ, and takes the first one he sees
  // (the last one if he sees none). So the drive is worth the mix of the lanes, not just the best one.
  candidates.sort(function (a, b) {
    return b.value - a.value;
  });
  const readChance = getReadChance(getPlayer(context, handlerId));
  let remaining = 1;
  let value = 0;
  candidates.forEach(function (candidate, index) {
    const share = index === candidates.length - 1 ? remaining : remaining * readChance;
    value += share * candidate.value;
    remaining -= share;
  });
  return { candidates, readChance, value };
}

// The lane the handler takes when he drives: the first of the candidates (best first) that he sees, the last if none.
function chooseLane(candidates, readChance, rng) {
  for (let i = 0; i < candidates.length - 1; i++) {
    if (rng() < readChance) {
      return candidates[i];
    }
  }
  return candidates[candidates.length - 1];
}

// The chance a drive beats the defender: the lane is not stopped and the ball is not lost, mixed over the lanes the way the handler
// reads them (see getDriveValue). Only shown as a label (see prompts.js).
function getDriveSuccessChance(candidates, readChance) {
  let remaining = 1;
  let chance = 0;
  candidates.forEach(function (candidate, index) {
    const share = index === candidates.length - 1 ? remaining : remaining * readChance;
    chance += share * (1 - candidate.step.stopChance) * (1 - candidate.turnover);
    remaining -= share;
  });
  return chance;
}

function getDriveOption(context, turnoverMultiplier) {
  const result = getDriveValue(context, context.handlerId, turnoverMultiplier);
  if (result === null) {
    return [];
  }
  return [{ type: "drive", candidates: result.candidates, readChance: result.readChance, turnoverMultiplier, cost: DRIVE_STEP_COST, value: result.value, chance: getDriveSuccessChance(result.candidates, result.readChance) }];
}

// True if the player has the card in his loadout and the zone is one the card can be run from.
function canRunCard(player, cardId, zoneId) {
  const allowed = playtypes[cardId].zones;
  return player.loadout.includes(cardId) && (allowed === undefined || allowed.includes(zoneId));
}

// The low post. The defense may send a second defender (the best one by what the offense then gets, see DOUBLE_TEAM): he leaves his
// man, comes to the post player, and makes the shot harder, but his man is open for a pass. Like the pick and roll, the defense
// decides by the scheme (postDouble) and what it can see, and the post player is wary of a double he can see coming with the chance
// of his onBallIQ read.
function getLowPostOption(context, turnoverMultiplier) {
  const handlerId = context.handlerId;
  const handler = getPlayer(context, handlerId);
  const defender = context.matchup[handlerId];
  const feet = getSeparation(handler, "lowPost", defender, LOW_POST.maxFeet) * context.scheme.cardFeetScale;
  const turnover = LOW_POST.turnoverChance * turnoverMultiplier;
  const keptShot = getShotValue(context, handlerId, "post", { caught: false, extraFeet: feet });
  const keptValue = (1 - turnover) * keptShot.value;
  // The chance shown is the post shot's with his room and the turnover; a double that may come is not in it.
  const option = { type: "lowPost", kind: "post", feet, turnover, doubleChance: 0, doubler: null, doubledFeet: feet * DOUBLE_TEAM.feetShare, doubledTurnover: turnover + DOUBLE_TEAM.extraTurnover * turnoverMultiplier, value: keptValue, chance: (1 - turnover) * keptShot.chance };
  const mode = context.scheme.postDouble;
  if (mode === undefined || mode === "never") {
    return option;
  }

  // The doubler: the defender who leaves the least for the offense (the post player's best of his own shot and the kick-out).
  const point = zones[context.zoneOf[handlerId]];
  const doubledFeet = feet * DOUBLE_TEAM.feetShare;
  const doubledTurnover = turnover + DOUBLE_TEAM.extraTurnover * turnoverMultiplier;
  let best = null;
  for (const candidate of context.defenders) {
    if (candidate.manId === handlerId || Math.hypot(candidate.x - point.x, candidate.y - point.y) > DOUBLE_TEAM.maxFeet) {
      continue;
    }
    const after = { ...context, defenders: applyHelp(context.defenders, { manId: candidate.manId, x: point.x, y: point.y }) };
    const own = getShotValue(after, handlerId, "post", { caught: false, extraFeet: doubledFeet }).value;
    const difficulty = getPassDifficulty(context.zoneOf[handlerId], context.zoneOf[candidate.manId], after.defenders, handlerId);
    const kickOut = PASS_VALUE_FACTOR * getPassChance(handler, difficulty, getPassStealFactor(after, handlerId, candidate.manId)) * getCatchValue(after, candidate.manId, 0);
    const value = (1 - doubledTurnover) * Math.max(own, kickOut);
    if (best === null || value < best.value) {
      best = { manId: candidate.manId, value };
    }
  }
  if (best === null) {
    return option;
  }

  let doubleChance = 1;
  if (mode === "read") {
    const noiseA = getMatchupNoise(defender.defensiveIQ);
    const noiseB = getMatchupNoise(context.matchup[best.manId].defensiveIQ);
    doubleChance = getSwitchChance(keptValue - best.value, Math.sqrt(noiseA * noiseA + noiseB * noiseB), DOUBLE_TEAM.threshold);
  }
  const usual = mode === "always" ? best.value : keptValue;
  const aware = doubleChance * best.value + (1 - doubleChance) * keptValue;
  const read = getReadChance(handler);
  return { ...option, doubleChance, doubler: { manId: best.manId, x: point.x, y: point.y }, doubledFeet, doubledTurnover, value: (1 - read) * usual + read * aware };
}

// The high post: the hub either gives himself separation for his own shot, or finds the best cutter, who cuts to the rim.
function getHighPostOption(context, turnoverMultiplier) {
  const handlerId = context.handlerId;
  const handler = getPlayer(context, handlerId);
  const defender = context.matchup[handlerId];
  const turnover = HIGH_POST.turnoverChance * turnoverMultiplier;
  const feet = getSeparation(handler, "highPost", defender, HIGH_POST.maxFeet);

  const ownShotInfo = getShotValue(context, handlerId, getShotKind(context, handlerId), { caught: false, extraFeet: feet });
  const ownShot = ownShotInfo.value;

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
  let cutChance = 0;
  if (cutterId !== null) {
    const after = { ...context, cut: { playerId: cutterId }, bonusFeet: { ...context.bonusFeet } };
    after.bonusFeet[cutterId] = (after.bonusFeet[cutterId] || 0) + HIGH_POST.cutterFeet * bestStrength;
    const difficulty = getPassDifficulty(context.zoneOf[handlerId], context.zoneOf[cutterId], context.defenders, handlerId);
    const cutPass = getPassChance(handler, difficulty, getPassStealFactor(context, handlerId, cutterId));
    const cutCatch = getCatchShot(after, cutterId, 0);
    cutValue = PASS_VALUE_FACTOR * cutPass * cutCatch.value;
    cutChance = cutPass * cutCatch.chance;
  }

  return [{
    type: "highPost",
    feet,
    turnover,
    cutterId: cutValue > ownShot ? cutterId : null,
    cutterFeet: HIGH_POST.cutterFeet * bestStrength,
    value: (1 - turnover) * Math.max(ownShot, cutValue),
    chance: (1 - turnover) * (cutValue > ownShot ? cutChance : ownShotInfo.chance),
  }];
}

// The matchup after the defenders of two attackers swap men (a switch on a screen).
function swapMatchup(matchup, firstId, secondId) {
  return { ...matchup, [firstId]: matchup[secondId], [secondId]: matchup[firstId] };
}

// The feet between the handler and his defender after a screen. The defender's screenNavigation takes feet off it (or adds
// some below the reference). Without screenNavigation (old saves) it is the plain feet.
function getScreenGap(feet, defender) {
  if (defender.screenNavigation === undefined) {
    return feet;
  }
  const navigation = (defender.screenNavigation + getDefEffect(defender, "screenNavigator", "navigation") - PICK_AND_ROLL.navigationReference) * PICK_AND_ROLL.navigationFeetPerRating;
  return Math.max(0, feet - navigation);
}

// The pick and roll: the best screener among the teammates, rolling or popping depending on which card he is better at.
function getPickAndRollOption(context, turnoverMultiplier) {
  // Every teammate in a zone that touches the handler's is a possible screener, and the handler takes the screen that is worth the most to him, as well as his onBallIQ lets
  // him see what the defense can do about it (see getPickAndRollWith).
  let best = null;
  for (const id of context.offense.assignment) {
    if (id === context.handlerId) {
      continue;
    }
    const handlerPoint = zones[context.zoneOf[context.handlerId]];
    const screenerPoint = zones[context.zoneOf[id]];
    if (Math.hypot(handlerPoint.x - screenerPoint.x, handlerPoint.y - screenerPoint.y) > PICK_AND_ROLL.maxScreenerDistanceFeet) {
      continue;
    }
    const option = getPickAndRollWith(context, turnoverMultiplier, id);
    if (best === null || option.value > best.value) {
      best = option;
    }
  }
  return best === null ? [] : [best];
}

// A pick and roll with this screener. The defense may switch (the handler's and the screener's defenders swap men) and does it when
// that lowers what the two matchups are worth, as well as its defensiveIQ lets it see (scheme.pnr "read"); a "switch" scheme always
// does and the other schemes never. The handler is wary of a screen the defense can switch to its advantage: with the chance of
// his onBallIQ read (the same read as on a drive) he values the screen with the defense's switch in it, otherwise as if the
// scheme's usual coverage.
function getPickAndRollWith(context, turnoverMultiplier, screenerId) {
  const handlerId = context.handlerId;
  const handler = getPlayer(context, handlerId);
  const defender = context.matchup[handlerId];
  const screener = getPlayer(context, screenerId);

  const screenWeightFeet = screener.weight === undefined ? 0 : (screener.weight - weightConfig.SCREEN_REFERENCE_KG) * weightConfig.SCREEN_FEET_PER_KG;
  const feet = (getSeparation(handler, "pickAndRoll", defender, PICK_AND_ROLL.maxFeet) + PICK_AND_ROLL.screenerBonusFeet * getCardStrengthOf(screener, "screener") + screenWeightFeet) * context.scheme.cardFeetScale;
  const turnover = PICK_AND_ROLL.turnoverChance * turnoverMultiplier;

  // The screen takes the handler's defender off him: he trails behind the handler by the gap. How big it is depends on how
  // well he gets through screens (screenNavigation).
  const scheme = context.scheme;
  const gap = Math.max(0, getScreenGap(feet, defender) + scheme.pnrHandlerFeet);
  const rollerFeet = Math.max(0, PICK_AND_ROLL.rollerFeet + scheme.pnrRollerFeet);
  const read = getReadChance(handler);

  // What the handler and the screener would have after the pick and roll in a variant (a role and the zone the screener ends in), with and
  // without the switch.
  const screenerZone = context.zoneOf[screenerId];
  function evaluateVariant(role, zone) {
    const difficulty = getPassDifficulty(context.zoneOf[handlerId], zone, context.defenders, handlerId);
    const passChance = getPassChance(handler, difficulty, getPassStealFactor(context, handlerId, screenerId));
    function evaluate(switched) {
      const after = { ...context, afterPickAndRoll: true, pickAndRoll: { screenerId, role }, bonusFeet: { ...context.bonusFeet } };
      if (zone !== screenerZone) {
        after.zoneOf = { ...context.zoneOf, [screenerId]: zone };
        after.attackers = context.attackers.map(function (attacker) {
          return attacker.id === screenerId ? { ...attacker, zone } : attacker;
        });
      }
      after.defenders = displaceDefender(context.defenders, handlerId, context.zoneOf[handlerId], gap);
      after.bonusFeet[screenerId] = (after.bonusFeet[screenerId] || 0) + rollerFeet;
      if (switched) {
        after.matchup = swapMatchup(context.matchup, handlerId, screenerId);
      }
      const handlerInfo = getShotValue(after, handlerId, getShotKind(after, handlerId), { caught: false });
      const handlerShot = handlerInfo.value;
      const catchInfo = getCatchShot(after, screenerId, 0);
      const catchValue = catchInfo.value;
      const viaRoller = PASS_VALUE_FACTOR * passChance * catchValue;
      return { allowed: handlerShot + catchValue, value: (1 - turnover) * Math.max(handlerShot, viaRoller), chance: (1 - turnover) * (handlerShot >= viaRoller ? handlerInfo.chance : passChance * catchInfo.chance) };
    }
    const kept = evaluate(false);
    const switchedState = evaluate(true);

    let switchChance = 0;
    if (scheme.pnr === "switch") {
      switchChance = 1;
    } else if (scheme.pnr === "read") {
      const noiseA = getMatchupNoise(defender.defensiveIQ);
      const noiseB = getMatchupNoise(context.matchup[screenerId].defensiveIQ);
      switchChance = getSwitchChance(kept.allowed - switchedState.allowed, Math.sqrt(2 * (noiseA * noiseA + noiseB * noiseB)), getSwitchThreshold(context.defense));
    }
    const usual = scheme.pnr === "switch" ? switchedState.value : kept.value;
    const aware = switchChance * switchedState.value + (1 - switchChance) * kept.value;
    return {
      role,
      zone,
      switchChance,
      value: (1 - read) * usual + read * aware,
      chance: (1 - read) * (scheme.pnr === "switch" ? switchedState.chance : kept.chance) + read * (switchChance * switchedState.chance + (1 - switchChance) * kept.chance),
    };
  }

  // The variants: a roll to each zone one step toward the rim, a pop to each zone one step level or out, or a pop where he stands.
  // A zone another offensive player stands in is not free: two players never end a beat in the same zone.
  const taken = Object.entries(context.zoneOf).filter(function ([id]) {
    return id !== screenerId;
  }).map(function ([, zone]) {
    return zone;
  });
  const free = function (zone) {
    return !taken.includes(zone);
  };
  const variants = [];
  for (const zone of (pnrMoves.ROLL_STEPS[screenerZone] || []).filter(free)) {
    variants.push(evaluateVariant("roll", zone));
  }
  for (const zone of [screenerZone, ...(pnrMoves.POP_STEPS[screenerZone] || []).filter(free)]) {
    variants.push(evaluateVariant("pop", zone));
  }

  // The screener picks among them like the handler picks among his options: a softmax over the values, with a temperature that falls as his
  // offBallIQ rises. The option is worth what that mix of variants is worth.
  const probabilities = getPickProbabilities(variants.map(function (variant) { return variant.value; }), screener.offBallIQ === undefined ? pnrMoves.SCREENER_IQ_REFERENCE_RATING : screener.offBallIQ);
  variants.forEach(function (variant, index) {
    variant.probability = probabilities[index];
  });

  return {
    type: "pickAndRoll",
    screenerId,
    role: variants[0].role,
    variants,
    gap,
    rollerFeet,
    gapBase: getScreenGap(feet, defender),
    rollerBase: PICK_AND_ROLL.rollerFeet,
    switchChance: variants[0].switchChance,
    turnover,
    value: variants.reduce(function (sum, variant) { return sum + variant.probability * variant.value; }, 0),
    chance: variants.reduce(function (sum, variant) { return sum + variant.probability * variant.chance; }, 0),
  };
}

// The chance of each value being picked in a softmax pick (the same shape as pickOption, with the screener's temperature).
function getPickProbabilities(values, offBallIQ) {
  const factor = clamp(Math.exp(-(offBallIQ - pnrMoves.SCREENER_IQ_REFERENCE_RATING) * pnrMoves.SCREENER_TEMPERATURE_PER_IQ), pnrMoves.SCREENER_TEMPERATURE_MIN_FACTOR, pnrMoves.SCREENER_TEMPERATURE_MAX_FACTOR);
  const temperature = PICK_TEMPERATURE * factor;
  const best = Math.max(...values);
  const weights = values.map(function (value) {
    return Math.exp((value - best) / temperature);
  });
  const total = weights.reduce(function (sum, weight) { return sum + weight; }, 0);
  return weights.map(function (weight) { return weight / total; });
}

// The variant the screener ends up taking: drawn with the rng by the probabilities.
function pickVariant(variants, rng) {
  let roll = rng();
  for (const variant of variants) {
    roll -= variant.probability;
    if (roll <= 0) {
      return variant;
    }
  }
  return variants[variants.length - 1];
}

// Picks one option with a softmax over the values, so better options are more likely but never certain.
function pickOption(options, rng, onBallIQ) {
  const factor = clamp(Math.exp(-(onBallIQ - ON_BALL_IQ_REFERENCE_RATING) * PICK_TEMPERATURE_PER_ON_BALL_IQ), PICK_TEMPERATURE_MIN_FACTOR, PICK_TEMPERATURE_MAX_FACTOR);
  const temperature = PICK_TEMPERATURE * factor;
  const best = Math.max(...options.map(function (option) {
    return option.value;
  }));
  const weights = options.map(function (option) {
    return Math.exp((option.value - best) / temperature);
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

// The zones of the offense that are taken (the ones where a player cannot end a beat).
function getTakenZones(context) {
  return new Set(context.offense.assignment.map(function (id) {
    return context.zoneOf[id];
  }));
}

// One candidate off-ball move: the mover goes one step, with or without a screen from a teammate. Returns its value (the mover's catch value after it
// minus before it) and the state after it, or null when it cannot be done.
function evaluateOffBallMove(context, moverId, to, screenerId, baseValue) {
  const from = context.zoneOf[moverId];
  const mover = getPlayer(context, moverId);
  let gap = 0;
  if (screenerId !== null) {
    const screenerPoint = zones[context.zoneOf[screenerId]];
    const neighbours = [...offBallConfig.OFF_BALL_NEIGHBOURS[from], ...offBallConfig.OFF_BALL_NEIGHBOURS[to]];
    if (!neighbours.includes(context.zoneOf[screenerId])) {
      return null;
    }
    const reach = 1 - distanceToSegment(screenerPoint, zones[from], zones[to]) / offBallConfig.OFF_BALL_SCREEN_REACH_FEET;
    if (reach <= 0) {
      return null;
    }
    const screener = getPlayer(context, screenerId);
    const weightFeet = screener.weight === undefined ? 0 : (screener.weight - weightConfig.SCREEN_REFERENCE_KG) * weightConfig.SCREEN_FEET_PER_KG;
    const feet = OFF_SCREEN_SHOOTER.maxFeet * getCardStrengthOf(mover, "offScreenShooter") + (OFF_SCREEN_SHOOTER.screenerFeet * getCardStrengthOf(screener, "screener") + weightFeet) * reach;
    gap = getScreenGap(feet, context.matchup[moverId]);
  }
  const attackers = context.attackers.map(function (attacker) {
    return attacker.id === moverId ? { ...attacker, zone: to } : attacker;
  });
  const zoneOf = { ...context.zoneOf, [moverId]: to };
  // His defender follows as far as his step lets him; a screen holds him back, so he is at least the gap behind.
  const advanced = advanceDefenders(context.defenders, attackers, context.handlerId, context.matchup, context.scheme, context.stances);
  let defenders = context.defenders.map(function (defender) {
    return defender.manId === moverId ? advanced.find((entry) => entry.manId === moverId) : defender;
  });
  if (gap > getDistanceFromMan(defenders.find((entry) => entry.manId === moverId), attackers)) {
    defenders = displaceDefender(defenders, moverId, to, gap);
  }
  const after = { ...context, attackers, zoneOf, defenders };
  const distance = getDistanceFromMan(defenders.find((entry) => entry.manId === moverId), attackers);
  const value = getCatchValue(after, moverId, 0) - baseValue - offBallConfig.OFF_BALL_COST;
  return { moverId, to, screenerId, gap, distance, value, attackers, zoneOf, defenders };
}

// The off-ball phase of a beat. The players without the ball may move; each move is picked from what it is worth to the team (the mover's catch value)
// with a noise tied to his offBallIQ. Moves are events (a move with no effect is silent in the log but still shows on the court).
function runOffBall(context, result) {
  if (context.transition) {
    return false;
  }
  const movedIds = new Set();
  for (let count = 0; count < offBallConfig.OFF_BALL_MAX_MOVES_PER_BEAT; count++) {
    const taken = getTakenZones(context);
    const candidates = [];
    for (const moverId of context.offense.assignment) {
      if (moverId === context.handlerId || movedIds.has(moverId)) {
        continue;
      }
      const from = context.zoneOf[moverId];
      const baseValue = getCatchValue(context, moverId, 0);
      for (const to of offBallConfig.OFF_BALL_NEIGHBOURS[from]) {
        if (taken.has(to) || (context.lastMove[moverId] !== undefined && context.lastMove[moverId] === to)) {
          continue;
        }
        const screeners = [null, ...context.offense.assignment.filter((id) => id !== moverId && id !== context.handlerId && !movedIds.has(id))];
        for (const screenerId of screeners) {
          const candidate = evaluateOffBallMove(context, moverId, to, screenerId, baseValue);
          if (candidate !== null) {
            // The player's own level of drift (and of screening, for a move with a screen) with the coach's nudge scales the value of the move.
            const settings = context.offense.settings;
            candidate.value *= getDriftScale(getPlayer(context, moverId), settings) * (screenerId === null ? 1 : getScreenScale(getPlayer(context, screenerId), settings));
          }
          if (candidate !== null && candidate.value >= offBallConfig.OFF_BALL_MIN_GAIN) {
            candidates.push(candidate);
          }
        }
      }
    }
    if (candidates.length === 0) {
      return false;
    }
    // Each mover's best option competes with doing nothing (value 0): a noisy pick, the noise from the best candidate's mover.
    const best = candidates.reduce((top, candidate) => (candidate.value > top.value ? candidate : top));
    const values = [0, ...candidates.map((candidate) => candidate.value)];
    const probabilities = getPickProbabilities(values, getPlayer(context, best.moverId).offBallIQ);
    const choice = pickVariant(values.map((value, index) => ({ probability: probabilities[index], index })), context.rng).index;
    if (choice === 0) {
      return false;
    }
    const picked = candidates[choice - 1];
    const from = context.zoneOf[picked.moverId];
    // The picture before this move is taken now (the events before it get the state as it was, see trackFrames); the move then shows up on the picture of its own event.
    result.events.flushFrames();
    context.zoneOf = picked.zoneOf;
    context.attackers = picked.attackers;
    context.defenders = picked.defenders;
    context.lastMove = { ...context.lastMove, [picked.moverId]: from };
    movedIds.add(picked.moverId);
    if (picked.screenerId !== null) {
      movedIds.add(picked.screenerId);
    }
    const toRim = (zoneId) => Math.hypot(zones[zoneId].x - zones.rim.x, zones[zoneId].y - zones.rim.y);
    const cut = toRim(picked.to) < toRim(from) - 0.5 && ["block", "rim", "highPost"].some((name) => picked.to.startsWith(name));
    result.events.push({
      type: "offBall",
      kind: picked.screenerId !== null ? "screen" : cut ? "cut" : "move",
      playerId: picked.moverId,
      screenerId: picked.screenerId === null ? undefined : picked.screenerId,
      defenderId: context.matchup[picked.moverId].id,
      from,
      to: picked.to,
      cut,
      gain: picked.distance,
      silent: picked.distance < offBallConfig.OFF_BALL_LOG_MIN_FEET,
    });
    // An illegal screen: the screener fouls the defender who runs into it.
    if (picked.screenerId !== null && context.rng() < FOUL_SPOTS.screen * getContactScale(getPlayer(context, picked.screenerId), "screen") && callFoul(context, result, picked.screenerId, context.matchup[picked.moverId].id, "screen", true)) {
      return true;
    }
  }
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

// The defender who got the block, picked by each defender's own chance.
function pickBlocker(context, blockers) {
  const total = blockers.reduce(function (sum, entry) {
    return sum + entry.chance;
  }, 0);
  let roll = context.rng() * total;
  for (const entry of blockers) {
    roll -= entry.chance;
    if (roll <= 0) {
      return entry.id;
    }
  }
  return blockers[blockers.length - 1].id;
}

function freeThrows(context, shooter, count, result) {
  const chance = getFreeThrowChance(shooter);
  let made = 0;
  for (let i = 0; i < count; i++) {
    result.fta++;
    if (context.rng() < chance) {
      result.ftm++;
      result.points++;
      made++;
    }
  }
  result.events.push({ type: "freeThrows", playerId: shooter.id, attempts: count, made });
}

// Takes a shot: foul, make or miss, and what follows. Returns true when the possession is over.
function* takeShot(context, shooterId, kind, extraFeet, late, result) {
  const shooter = getPlayer(context, shooterId);
  const info = getShotValue(context, shooterId, kind, { caught: context.caught, extraFeet, late });
  const blocked = context.rng() < info.blockChance && context.clearFinish !== true;
  const shotDefender = context.matchup[shooterId];
  const contact = !blocked && context.clearFinish !== true && context.rng() < info.foulChance * getContactScale(shotDefender, kind) * getDrawScale(shooter) && mayFoul(context, shotDefender.id);
  // The referee can miss the contact (defensive IQ and skill against the referee's IQ, see foulHardnessConfig.js): no call, the shot goes on.
  const missedCall = contact && context.rng() < getMissChance(shotDefender, kind, context.referee);
  // No contact, but the shooter sells it and the referee falls for it (flopping against the referee's IQ).
  const flopped = !blocked && !contact && context.clearFinish !== true && mayFoul(context, shotDefender.id) && rollFlop(shooter, kind, context.referee, context.rng);
  const wouldFoul = (contact && !missedCall) || flopped;
  const judged = wouldFoul && !flopped ? judgeLevel(rollLevel(shotDefender, context.rng), shotDefender, kind, context.referee, context.rng) : { level: 0, trueLevel: 0 };
  // A league rule (data/league/ruleConfig.js): fouls under the floor level are not called, the play goes on.
  const fouled = wouldFoul && isCalled(judged.level, kind, context.foulFloor);
  const foulLevel = fouled ? judged.level : 0;
  if (fouled) {
    context.fouls[shotDefender.id] = (context.fouls[shotDefender.id] || 0) + 1;
  }
  if (missedCall) {
    result.events.push({ type: "missedFoul", cause: kind, playerId: shooterId, foulerId: shotDefender.id });
  }
  // A clear finish is nearly free: the share of what is missing from the chance that is added (TRANSITION_CLEAR_CHANCE_SHARE).
  const chance = context.clearFinish === true ? info.chance + (1 - info.chance) * TRANSITION_CLEAR_CHANCE_SHARE : info.chance;
  const made = !blocked && context.rng() < chance;
  let blockerId = null;
  if (blocked) {
    result.blocks = (result.blocks || 0) + 1;
    blockerId = pickBlocker(context, getBlockers(kind, info.situation).blockers);
  }
  result.events.push({
    type: "shot",
    playerId: shooterId,
    kind,
    made,
    blocked,
    blockerId,
    fouled,
    foulLevel,
    trueLevel: judged.trueLevel,
    flopped,
    clear: context.clearFinish === true,
    assistId: made && context.caught && context.lastPasserId !== null ? context.lastPasserId : null,
    defenderId: context.matchup[shooterId].id,
    openFeet: info.situation.defenderDistance,
    chance,
    points: made ? shotPoints[kind] : 0,
    posterized: made && kind === "rim" && shooter.dunk >= POSTERIZER_MIN_DUNK && info.situation.defenderDistance < POSTERIZER_MAX_DISTANCE_FEET,
  });

  result.shots.push({
    kind,
    made,
    blocked,
    assisted: made && context.caught && context.lastPasserId !== null,
    shooterId,
  });
  if (made && context.caught && context.lastPasserId !== null) {
    result.assists++;
    const from = context.zoneOf[context.lastPasserId];
    result.assistFrom[from] = (result.assistFrom[from] || 0) + 1;
  }

  if (made) {
    result.points += shotPoints[kind];
    if (fouled) {
      freeThrows(context, shooter, 1 + FOUL_LEVELS[foulLevel].extraFreeThrows, result);
      maybeInjure(context, result, shooterId, foulLevel);
    }
    result.ended = "made";
    return true;
  }
  if (fouled) {
    freeThrows(context, shooter, (kind === "three" ? 3 : 2) + FOUL_LEVELS[foulLevel].extraFreeThrows, result);
    maybeInjure(context, result, shooterId, foulLevel);
    result.ended = FOUL_LEVELS[foulLevel].keepsBall ? "foulStop" : "fouled";
    return true;
  }

  // A controlled defender calls box out or leak out (only when the player locks to him, see askDefenseOnly).
  context.reboundCalls = {};
  for (const entry of context.defenders) {
    const defender = context.matchup[entry.manId];
    const leaks = yield* askDefenseOnly(context, defender.id, getReboundPrompt(defender.id));
    if (leaks !== undefined) {
      context.reboundCalls[defender.id] = leaks ? "leak" : "box";
    }
  }
  // A controlled offensive player calls crash or get back (only when the player locks to him, see askOffenseOnly).
  context.crashCalls = {};
  for (const id of context.offense.assignment) {
    const retreats = yield* askOffenseOnly(context, id, getCrashPrompt(id));
    if (retreats !== undefined) {
      context.crashCalls[id] = retreats ? "retreat" : "crash";
    }
  }
  const contest = getReboundContest(context, kind);
  // A foul on the boards (see foulSpotsConfig.js): a defender or an offensive player. An offensive one takes the ball away; a defensive one in the bonus gives
  // free throws, otherwise the offense keeps the ball like after an offensive rebound.
  let keptByFoul = false;
  const boardsRoll = context.rng();
  if (boardsRoll < FOUL_SPOTS.boardsDefense + FOUL_SPOTS.boardsOffense) {
    const offensiveFoul = boardsRoll >= FOUL_SPOTS.boardsDefense;
    const fouler = offensiveFoul ? context.offense.assignment[Math.floor(context.rng() * context.offense.assignment.length)] : context.defenders[Math.floor(context.rng() * context.defenders.length)].manId;
    const foulerId = offensiveFoul ? fouler : context.matchup[fouler].id;
    const fouledId = offensiveFoul ? context.matchup[context.defenders[0].manId].id : fouler;
    if (callFoul(context, result, foulerId, fouledId, "boards", offensiveFoul)) {
      context.reboundCalls = undefined;
      context.crashCalls = undefined;
      return true;
    }
    keptByFoul = true;
  }
  context.reboundCalls = undefined;
  context.crashCalls = undefined;
  context.retreaters = new Set(contest.retreaters);
  context.leakers = new Set(contest.leakers);
  if (!keptByFoul && context.rng() >= contest.chance) {
    result.ended = "defensiveRebound";
    result.crashers = context.offense.assignment.length - contest.retreaters.length;
    const rebounderId = pickRebounder(context, contest.defenseWeights);
    result.events.push({ type: "rebound", offensive: false, playerId: rebounderId });
    // The outlet: the rebounder has to get the ball to a leaker (not himself). If he cannot, the leakers did not help, and
    // sometimes the pass is picked off and the offense has the ball again (a turnover for the rebounder, a steal for the picker).
    const outletIds = contest.leakers.filter(function (id) {
      return id !== rebounderId;
    });
    context.leakers.delete(rebounderId);
    result.leakers = outletIds.length;
    result.outletChance = outletIds.length > 0 ? getOutletChance(context.defense.playersById[rebounderId], result.crashers) : 0;
    if (outletIds.length > 0 && context.rng() >= result.outletChance && context.rng() < OUTLET_TURNOVER_SHARE) {
      const pickerId = pickRebounder(context, contest.offenseWeights);
      result.events.push({ type: "turnover", playerId: rebounderId, cause: "outlet", stealerId: pickerId, defensive: true });
      result.outletTurnovers = (result.outletTurnovers === undefined ? 0 : result.outletTurnovers) + 1;
      result.outletChance = 0;
      result.leakers = 0;
      resumeAfterRebound(context, pickerId);
      return false;
    }
    return true;
  }

  // Offensive rebound: the possession goes on with the rebounder, and the defense resets.
  const rebounder = pickRebounder(context, contest.offenseWeights);
  if (!keptByFoul) {
    result.offensiveRebounds++;
    result.events.push({ type: "rebound", offensive: true, playerId: rebounder });
  }
  resumeAfterRebound(context, rebounder);
  return false;
}

// The offense has the ball again after a rebound (or a picked-off outlet): everybody is back in his starting spot, the defense
// resets and the clock is the short one.
function resumeAfterRebound(context, rebounder) {
  context.handlerId = rebounder;
  // Everybody is back in his starting spot (a driver stands where the set puts him).
  context.zoneOf = { ...context.offense.zoneOf };
  context.attackers = context.attackers.map(function (attacker) {
    return { ...attacker, zone: context.zoneOf[attacker.id] };
  });
  context.defenders = createDefenders(context.attackers, rebounder, context.scheme, context.stances);
  context.matchup = context.baseMatchup;
  context.retreaters = new Set();
  context.leakers = new Set();
  context.caught = false;
  context.afterPickAndRoll = false;
  context.pickAndRoll = null;
  context.transition = false;
  context.highPostUsed = false;
  context.cut = null;
  context.bonusFeet = {};
  context.lastPasserId = null;
  context.actionsLeft = ACTIONS_AFTER_OFFENSIVE_REBOUND;
}

// The possession ends in a turnover. The defender of the handler (and of the receiver, on a pass) is credited with a steal with
// the chance TURNOVER_STEAL_SHARE, weighted by his steal factor (hands on the dribble, passingLanes on a pass).
function loseBall(context, result, cause, receiverId) {
  result.turnover = true;
  result.ended = "turnover";
  const candidates = [context.matchup[context.handlerId]];
  if (receiverId !== undefined) {
    candidates.push(context.matchup[receiverId]);
  }
  const statName = receiverId === undefined ? "hands" : "passingLanes";
  let stealerId = null;
  if (context.rng() < TURNOVER_STEAL_SHARE) {
    const weights = candidates.map(function (player) {
      return getStealFactor(player, statName) * (1 + getDefEffect(player, "ballHawk", "stealMultiplier"));
    });
    let roll = context.rng() * weights.reduce(function (sum, weight) {
      return sum + weight;
    }, 0);
    stealerId = candidates[candidates.length - 1].id;
    for (let i = 0; i < candidates.length; i++) {
      roll -= weights[i];
      if (roll <= 0) {
        stealerId = candidates[i].id;
        break;
      }
    }
  }
  // (receiverId: whom the pass was for; the court view draws the interception from it. It changes no result.)
  result.events.push({ type: "turnover", playerId: context.handlerId, cause, stealerId, receiverId: receiverId === undefined ? null : receiverId });
}

// A yes or no call for a defender. If the player controls him, the game stops and asks (the answer is the index of the option,
// 1 is yes, and undefined is the engine's own choice); otherwise it is the engine's choice. engineChoice() is only called when needed.
function* askDefense(context, defenderId, prompt, engineChoice) {
  const answer = yield* askDefenseOnly(context, defenderId, prompt);
  return answer === undefined ? engineChoice() : answer;
}

// The same, but true or false only if the player answered: undefined if he does not control the defender or left it to the engine.
function* askDefenseOnly(context, defenderId, prompt) {
  // In the whole-team mode the player controls the on-ball defender only: the off-ball calls (the lane gamble and the double) are
  // asked only in the mode that locks to one defender (Ola).
  const offBall = prompt.kind === "gamble" ? prompt.where === "lane" : prompt.kind === "double" || prompt.kind === "rebound";
  if (offBall && context.controlled !== null && context.controlled.defense !== undefined && context.controlled.defense.mode === "team") {
    return undefined;
  }
  if (context.controlled !== null && context.controlled.defense !== undefined && context.controlled.defense.ids.has(defenderId)) {
    const answer = yield { ...prompt, side: "defense", deciderId: defenderId };
    if (answer === 0 || answer === 1) {
      return answer === 1;
    }
  }
  return undefined;
}

// The same for an offensive player: only in the mode that locks to one player (Ola). true if he answered option 1, false for option 0,
// undefined if he is not controlled or left it to the engine.
function* askOffenseOnly(context, playerId, prompt) {
  const control = context.controlled === null ? undefined : context.controlled.offense;
  if (control === undefined || control.scope !== "all" || !control.ids.has(playerId)) {
    return undefined;
  }
  const answer = yield { ...prompt, side: "offense", deciderId: playerId };
  if (answer === 0 || answer === 1) {
    return answer === 1;
  }
  return undefined;
}

// A locked defender's stance off the ball, asked once in a half-court possession, the first time his man does not have the ball
// (Ola: gap or sag). It stays for the rest of the possession. fresh is true before the first action: the defenders have not moved
// yet, so he is in his stance from the start; later he moves toward it as far as his speed lets him.
function* askStance(context, fresh) {
  const control = context.controlled === null ? undefined : context.controlled.defense;
  if (control === undefined || control.mode !== "lock") {
    context.stanceAsked = true;
    return;
  }
  const foundId = Object.keys(context.matchup).find(function (attackerId) {
    return control.ids.has(context.matchup[attackerId].id);
  });
  const manId = foundId === undefined ? undefined : Number(foundId);
  if (manId === undefined) {
    context.stanceAsked = true;
    return;
  }
  if (manId === context.handlerId) {
    return;
  }
  context.stanceAsked = true;
  const attacker = context.attackers.find(function (entry) {
    return entry.id === manId;
  });
  const schemeStance = getSchemeStance(attacker, context.handlerId, context.attackers, context.scheme);
  const answer = yield { ...getStancePrompt(manId, context.matchup[manId].id, schemeStance), side: "defense", deciderId: context.matchup[manId].id };
  const stance = STANCES[answer];
  // The scheme's own stance is left to the scheme (the same as no call).
  if (stance === undefined || stance === schemeStance) {
    return;
  }
  context.stances = { ...context.stances, [manId]: stance };
  context.defenders = fresh
    ? createDefenders(context.attackers, context.handlerId, context.scheme, context.stances)
    : advanceDefenders(context.defenders, context.attackers, context.handlerId, context.matchup, context.scheme, context.stances);
}

// The double team on the low post. A controlled defender within reach is asked (he can leave his man and double, or stay); if he
// says double he is the doubler, whoever the engine would have chosen. The engine's own double (see getLowPostOption) is skipped
// only for a defender who was asked and stayed. Returns the doubler { manId, x, y } or null.
function* resolveDouble(context, picked) {
  const point = zones[context.zoneOf[context.handlerId]];
  const declined = new Set();
  for (const entry of context.defenders) {
    if (entry.manId === context.handlerId || Math.hypot(entry.x - point.x, entry.y - point.y) > DOUBLE_TEAM.maxFeet) {
      continue;
    }
    const answer = yield* askDefenseOnly(context, context.matchup[entry.manId].id, getDoublePrompt(context.handlerId, context.matchup[entry.manId].id));
    if (answer === true) {
      return { manId: entry.manId, x: point.x, y: point.y };
    }
    if (answer === false) {
      declined.add(entry.manId);
    }
  }
  if (picked.doubler !== null && !declined.has(picked.doubler.manId) && (picked.doubleChance >= 1 || (picked.doubleChance > 0 && context.rng() < picked.doubleChance))) {
    return picked.doubler;
  }
  return null;
}

// The coverage of a screen on the ball, called by the handler's defender when the player controls him. Returns a scheme id
// (drop, hedge, switch or trap), or undefined for the scheme's own coverage.
function* askCoverage(context, picked) {
  const defenderId = context.matchup[context.handlerId].id;
  if (context.controlled === null || context.controlled.defense === undefined || !context.controlled.defense.ids.has(defenderId)) {
    return undefined;
  }
  const answer = yield { ...getCoveragePrompt(context.handlerId, picked.screenerId, defenderId), side: "defense", deciderId: defenderId };
  return COVERAGE_SCHEMES[answer];
}

// The distances the handler reads for the prompt's labels: from the shooter's defender (shoot), and from each pass receiver's defender
// after the closeout (pass). See getPickPrompt.
function getReadDistances(context, options) {
  const entry = context.defenders.find(function (defender) {
    return defender.manId === context.handlerId;
  });
  const distances = { shoot: getDefenderDistance(context, context.handlerId), pass: {}, offsetFeet: entry.x - zones[context.zoneOf[context.handlerId]].x };
  for (const option of options) {
    if (option.type === "pass") {
      const moved = advanceDefenders(context.defenders, context.attackers, option.receiverId, context.matchup, context.scheme, context.stances);
      distances.pass[option.receiverId] = getSituation(context, option.receiverId, { defenders: moved, caught: true, extraFeet: 0 }).defenderDistance;
    }
  }
  return distances;
}

// A steal: the possession ends with a turnover by the ball handler and this defender gets the steal.
function stealBall(context, result, cause, stealerId, chance) {
  result.turnover = true;
  result.ended = "turnover";
  result.events.push({ type: "turnover", playerId: context.handlerId, cause, stealerId, chance });
}

// What points are worth in this situation, for the defense's gamble (Ola: late in a close game every decision follows the chance of winning, and the
// defender's read of it goes through his defensiveIQ like the rest of the gamble): what a steal takes from the offense (an average possession, in the
// worth of points here, per average point) and what a failed gamble gives it (the worth per point of a shot of this kind, a three or a two). In a game that
// is not close, points are points and both are 1. A team that needs a three makes a failed gamble cost more than a steal is worth; a team that leads and
// needs the clock makes a steal worth less.
function getGambleStakes(context, kind) {
  const utility = context.utility;
  if (utility === null || utility === undefined) {
    return { steal: 1, miss: 1 };
  }
  let expected = 0;
  let points = 0;
  for (const entry of POSSESSION_POINTS) {
    expected += entry.share * utility(entry.points);
    points += entry.share * entry.points;
  }
  const shotPointsOfKind = shotPoints[kind] === undefined ? 2 : shotPoints[kind];
  return { steal: points > 0 ? Math.max(0, expected / points) : 1, miss: Math.max(0, utility(shotPointsOfKind) / shotPointsOfKind) };
}

// A foul that is not a shooting foul (see foulSpotsConfig.js). foulerId commits it on fouledId. A defensive foul gives two free throws when the defense is in the
// bonus (and the possession is over) and otherwise only stops the play; an offensive foul takes the ball away (a dead ball). Returns true when the possession is over.
// A player with the limit of fouls is out of the game (see PERSONAL_FOUL_LIMIT): he cannot foul again in the possession where he got his last one, because
// he leaves at that stop. The fouls of the possession are counted here (context.fouls starts from the game's count).
function mayFoul(context, id) {
  return (context.fouls[id] || 0) < PERSONAL_FOUL_LIMIT;
}

// A hard foul can hurt the fouled player (in the game only, see foulHardnessConfig.js): an injury event, his athletic ratings fall, a severe one takes him out.
function maybeInjure(context, result, victimId, level) {
  const injury = rollInjury(level, getAnyPlayer(context, victimId), context.rng);
  if (injury !== null) {
    const team = context.offense.assignment.includes(victimId) ? "offense" : "defense";
    result.events.push({ type: "injury", playerId: victimId, severity: injury, side: team });
  }
}

function callFoul(context, result, foulerId, fouledId, cause, offensive) {
  if (!mayFoul(context, foulerId)) {
    return false;
  }
  const fouler = getAnyPlayer(context, foulerId);
  // A contact the referee misses is not called (an offensive foul included).
  if (context.rng() < getMissChance(fouler, cause, context.referee)) {
    result.events.push({ type: "missedFoul", cause, playerId: fouledId, foulerId });
    return false;
  }
  const judged = judgeLevel(rollLevel(fouler, context.rng), fouler, cause, context.referee, context.rng);
  if (!isCalled(judged.level, cause, context.foulFloor)) {
    return false;
  }
  const level = judged.level;
  context.fouls[foulerId] = (context.fouls[foulerId] || 0) + 1;
  result.events.push({ type: "foul", cause, offensive, playerId: fouledId, foulerId, level, trueLevel: judged.trueLevel });
  maybeInjure(context, result, fouledId, level);
  if (!offensive && FOUL_LEVELS[level].keepsBall) {
    freeThrows(context, getAnyPlayer(context, fouledId), 2 + FOUL_LEVELS[level].extraFreeThrows, result);
    result.ended = "foulStop";
    return true;
  }
  if (offensive) {
    result.turnover = true;
    result.ended = "turnover";
    result.events.push({ type: "turnover", playerId: foulerId, cause: "foul", stealerId: null });
    return true;
  }
  if (context.teamFouls !== undefined && context.teamFouls + 1 >= TEAM_FOUL_BONUS) {
    freeThrows(context, getPlayer(context, fouledId), 2, result);
    result.ended = "fouled";
    return true;
  }
  return stopForFoulOut(context, result, foulerId);
}

// A defensive foul that is not in the bonus normally only stops the play. When it is the fouler's last one, he leaves at once: the possession ends here
// ("foulStop": no points, the same team keeps the ball and the game puts the replacement in and throws it in from the sideline). Returns true if it ended.
function stopForFoulOut(context, result, foulerId) {
  if ((context.fouls[foulerId] || 0) >= PERSONAL_FOUL_LIMIT) {
    result.ended = "foulStop";
    return true;
  }
  return false;
}

// The defender of the ball handler gambles for the ball (Ola). If he gets it, it is a steal. If he misses, he is out of position:
// always a sideways offset, which the handler's next drive reads (not extra openness). Returns true if the ball is stolen.
function* tryOnBallGamble(context, result) {
  const handlerId = context.handlerId;
  const defender = context.matchup[handlerId];
  const distance = getDefenderDistance(context, handlerId);
  const chance = getGambleStealChance(defender, distance, "hands", context.scheme.turnoverScale);
  const outFeet = getGambleOutFeet(defender, distance);
  const stakes = getGambleStakes(context, getShotKind(context, handlerId));
  const cost = GAMBLE.offsetCostPoints * outFeet / GAMBLE.baseOutFeet * stakes.miss;
  const gambles = yield* askDefense(context, defender.id, getGamblePrompt("ball", handlerId, defender.id, { context, chance, costPoints: cost }), function () {
    return decideGamble(context.rng, defender, chance, cost, GAMBLE.stealValuePoints * stakes.steal);
  });
  if (!gambles) {
    return false;
  }
  if (context.rng() < chance) {
    stealBall(context, result, "gamble", defender.id, chance);
    return true;
  }
  const side = context.rng() < 0.5 ? -1 : 1;
  result.events.flushFrames();
  context.defenders = offsetDefender(context.defenders, handlerId, outFeet, side);
  result.gambles = (result.gambles || 0) + 1;
  result.events.push({ type: "gamble", kind: "ball", playerId: handlerId, defenderId: defender.id, outFeet, side, chance });
  return context.rng() < FOUL_SPOTS.reach * getContactScale(defender, "reach") && callFoul(context, result, defender.id, handlerId, "reach", false);
}

// The defender nearest the passing lane gambles for the pass (Ola). If he gets it, it is a steal. If he misses, he has left his own
// man: that man gets extra openness (feet). Returns true if the ball is stolen.
function* tryLaneGamble(context, result, receiverId) {
  const handlerId = context.handlerId;
  const from = zones[context.zoneOf[handlerId]];
  const to = zones[context.zoneOf[receiverId]];
  let best = null;
  for (const entry of context.defenders) {
    if (entry.manId === handlerId) {
      continue;
    }
    const distance = distanceToSegment(entry, from, to);
    if (distance <= GAMBLE.laneMaxFeet && (best === null || distance < best.distance)) {
      best = { entry, distance };
    }
  }
  if (best === null) {
    return false;
  }
  const manId = best.entry.manId;
  const defender = context.matchup[manId];
  const chance = getGambleStealChance(defender, best.distance, "passingLanes", context.scheme.turnoverScale);
  const outFeet = getGambleOutFeet(defender, best.distance);
  const cost = Math.max(GAMBLE.laneMinCostPoints, getCatchValue(context, manId, outFeet) - getCatchValue(context, manId, 0));
  const gambles = yield* askDefense(context, defender.id, getGamblePrompt("lane", handlerId, defender.id, { context, chance, costPoints: cost }), function () {
    return decideGamble(context.rng, defender, chance, cost, GAMBLE.stealValuePoints * getGambleStakes(context, "three").steal);
  });
  if (!gambles) {
    return false;
  }
  if (context.rng() < chance) {
    stealBall(context, result, "gamble", defender.id, chance);
    return true;
  }
  context.bonusFeet = { ...context.bonusFeet, [manId]: (context.bonusFeet[manId] || 0) + outFeet };
  result.gambles = (result.gambles || 0) + 1;
  result.events.push({ type: "gamble", kind: "lane", playerId: handlerId, defenderId: defender.id, manId, outFeet, chance });
  return context.rng() < FOUL_SPOTS.lane * getContactScale(defender, "lane") && callFoul(context, result, defender.id, handlerId, "lane", false);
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

// options.transition: the possession starts in transition; options.transitionFrom is the positions (result.positions) of the possession before.
// result.positions is where everyone stood at the end (to start a transition from).
export function simulatePossession(offense, defense, rng, options = {}) {
  const run = startPossession(offense, defense, rng, { ...options, controlled: undefined });
  let step = run.next();
  while (step.prompt !== undefined) {
    step = run.next();
  }
  return step.result;
}

// A possession that can stop at decisions (see js/match/prompts.js). options.controlled says whose calls the player makes:
// { offense: { ids: Set of player ids, scope: "all" | "first" }, defense: { ids: Set of player ids, mode: "lock" | "team" } }.
// In defense mode "team" the player is asked for the calls of the on-ball defender only; mode "lock" (the default) asks for every call of the
// defenders in ids, off the ball too.
// "first" asks only for the first pick of each ball handler (a steer, Ola); "all" asks at every pick (lock to a player).
// Returns { next(answer) }: next() runs until the next prompt and returns { prompt, events }, or until the end and returns { result }.
// The answer to a prompt is the index of the chosen option, or undefined for the engine's own choice. Without options.controlled
// it never stops, and the play is the same as before (the same rolls in the same order).
// Who has the ball first in a possession that starts with these options (no random numbers: the starter goes by value). Used for the jump ball: the tip is tapped to him.
export function getStarterId(offense, defense, options) {
  return createContext(offense, defense, function () { return 0.5; }, options).handlerId;
}

export function startPossession(offense, defense, rng, options = {}) {
  const hold = {};
  const generator = runPossession(offense, defense, rng, options, hold);
  return {
    next(answer) {
      const step = generator.next(answer);
      if (!step.done) {
        // events: what has happened in this possession so far (a live list), so the game can show the outcome of the last call.
        hold.result.events.flushFrames();
        return { prompt: step.value, events: hold.result.events };
      }
      const result = step.value;
      result.events.flushFrames();
      result.positions = getEndPositions(hold.context);
      const steal = result.events.find(function (event) { return event.type === "turnover" && event.defensive !== true; });
      result.positions.stealerId = steal === undefined || steal.stealerId === undefined ? null : steal.stealerId;
      if (hold.transitionSetup !== null) {
        result.transition = { openFeet: Object.values(hold.transitionSetup.bonusFeet), usualFeet: hold.transitionSetup.usualFeet, switches: hold.transitionSetup.switches };
      }
      return { result };
    },
  };
}

// A picture of the court for the log and the court view: where each offensive player stands (his zone), where each defender stands (feet) and
// who has the ball. Each event gets the picture of the court after what it did, taken just before the next event is added (or when the
// possession ends), so a pick and roll shows the screener in his new zone and the handler's defender behind the screen.
function makeFrame(context) {
  const zonesOfPlayers = {};
  for (const [id, zone] of Object.entries(context.zoneOf)) {
    zonesOfPlayers[id] = zone;
  }
  return {
    ball: context.handlerId,
    zones: zonesOfPlayers,
    defenders: context.defenders.map(function (defender) {
      return [context.matchup[defender.manId].id, Math.round(defender.x * 10) / 10, Math.round(defender.y * 10) / 10, defender.manId];
    }),
  };
}

// Gives the events of a possession their frames (see makeFrame). The list keeps working as a plain array; flushFrames closes the last ones.
function trackFrames(events, context) {
  let pending = events.slice();
  const push = events.push.bind(events);
  const flush = function () {
    if (pending.length === 0) {
      return;
    }
    const frame = makeFrame(context);
    for (const event of pending) {
      if (event.frame === undefined) {
        event.frame = frame;
      }
    }
    pending = [];
  };
  events.push = function (...items) {
    flush();
    pending.push(...items);
    return push(...items);
  };
  Object.defineProperty(events, "flushFrames", { value: flush, enumerable: false });
  return events;
}

function* runPossession(offense, defense, rng, options, hold) {
  const transitionSetup = options.transition === true ? getTransitionSetup(offense, defense, rng, options.transitionFrom, options.matchupIds) : null;
  const stealerId = options.transition === true && options.transitionFrom !== undefined ? options.transitionFrom.stealerId : null;
  const startOptions = { ...options, transitionSetup };
  if (stealerId !== null && stealerId !== undefined && offense.playersById[stealerId] !== undefined) {
    startOptions.starterId = stealerId;
  }
  const context = createContext(offense, defense, rng, startOptions);
  hold.context = context;
  hold.transitionSetup = transitionSetup;
  const result = {
    points: 0,
    shots: [],
    fta: 0,
    ftm: 0,
    turnover: false,
    assists: 0,
    assistFrom: {},
    offensiveRebounds: 0,
    passes: 0,
    cards: {},
    events: trackFrames(context.transition ? [{ type: "transition" }] : [], context),
    ended: null,
  };
  hold.result = result;

  // The inbound (a dead ball: after a made basket, the start of quarters 2 to 4): who throws it in and who can get it.
  const inboundPlan = options.inbound !== undefined && !context.transition && options.entry !== false ? getInboundPlan(offense, options.afterTimeout === true) : null;

  // The inbound: the three ways are valued (the room they give, the clock they save, the ball they can lose against this press) and the inbounder
  // picks by his onBallIQ. The receiver of the one he picks carries (or is the runner who gets the long pass). It is chosen before the court frames are made, so a
  // set play (the screen) can be drawn; nothing in between uses the random numbers.
  let inboundChoice = null;
  if (inboundPlan !== null && options.entry !== false && !context.transition) {
    const schemePress = context.scheme.press !== undefined ? context.scheme.press : DEFAULT_PRESS;
    const noiseScale = defense.coach === undefined ? 1 : getTacticsNoiseScale(defense.coach.tactics);
    const pressId = defense.pressLevel !== undefined ? defense.pressLevel : choosePress(offense, defense, inboundPlan, context.matchup, schemePress, function () {
      return sampleNoise(rng, PRESS_NOISE_SD * noiseScale);
    });
    const choices = getInboundOptions(offense, defense, inboundPlan, context.matchup, pressId);
    inboundChoice = { pressId, chosen: pickOption(choices, rng, getPlayer(context, inboundPlan.inbounderId).onBallIQ) };
    // Who the press is on: none when the defense retreats, the inbounder for ball pressure, him and the two receivers for the deny, everyone for the full press.
    inboundChoice.pressed = { retreat: [], ball: [inboundPlan.inbounderId], deny: [inboundPlan.inbounderId, ...inboundPlan.receiverIds], full: offense.assignment }[pressId];
  }

  // The way into the set for the court view: frames only (no random numbers, no change to the play).
  let courtFrames = [];
  let inboundFrames = null;
  if (options.transitionFrom !== undefined && options.transitionFrom.offense !== undefined) {
    const bringsUp = options.entry !== false && !context.transition;
    if (inboundPlan !== null) {
      // The inbound is drawn as it goes: the team spreads out, the ball goes in, the receiver brings it up (see createInboundPhase).
      inboundFrames = createInboundPhase(context, options.transitionFrom, inboundPlan, inboundChoice, options.inbound, inboundChoice.pressed);
      courtFrames = inboundFrames.setup;
    } else {
      courtFrames = createCourtPhase(context, options.transitionFrom, bringsUp ? getBringUp(offense).id : context.handlerId);
    }
    if (context.transition) {
      result.events[0].frame = courtFrames.shift();
    }
    for (const frame of courtFrames) {
      result.events.push({ type: "court", silent: true, frame });
    }
  }

  // Getting into the set (not in transition, which is early offense). The first-touch player is the one picked above; one man
  // brings the ball up and passes to him, or carries it there himself. The carry and the entry pass can lose the ball.
  if (options.entry !== false && !context.transition) {
    let bringUpId = getBringUp(offense).id;
    let carrySaved = 0;
    if (inboundPlan !== null) {
      // The inbound was chosen above (before the frames, so the set play can be drawn).
      const { pressId, chosen } = inboundChoice;
      if (rng() < chosen.turnover) {
        context.handlerId = inboundPlan.inbounderId;
        loseBall(context, result, "inbound", chosen.receiverId);
        return result;
      }
      const pressed = inboundChoice.pressed;
      // A press can foul: the defender who fouls is one of those who press. In the bonus (the defense's team fouls in this period, see TEAM_FOUL_BONUS) the fouled player shoots and the possession
      // ends; otherwise the ball goes in again, so the inbound goes on as before.
      if (pressed.length > 0 && rng() < INBOUND_PRESS[pressId].foul && pressed.some((id) => mayFoul(context, context.matchup[id].id))) {
        const fouledId = pressed.includes(chosen.receiverId) ? chosen.receiverId : pressed[0];
        const eligible = pressed.filter((id) => mayFoul(context, context.matchup[id].id));
        const foulerId = context.matchup[eligible[Math.floor(rng() * eligible.length)]].id;
        context.fouls[foulerId] = (context.fouls[foulerId] || 0) + 1;
        const bonus = options.teamFouls !== undefined && options.teamFouls + 1 >= TEAM_FOUL_BONUS;
        result.events.push({ type: "inboundFoul", playerId: fouledId, foulerId, bonus });
        if (bonus) {
          freeThrows(context, getPlayer(context, fouledId), INBOUND_FOUL_FREE_THROWS, result);
          result.ended = "fouled";
          return result;
        }
        if (stopForFoulOut(context, result, foulerId)) {
          return result;
        }
      }
      result.events.push({
        type: "inbound",
        playerId: inboundPlan.inbounderId,
        toId: chosen.receiverId,
        option: chosen.id,
        screenerId: chosen.id === "screen" ? inboundPlan.screenerId : undefined,
        press: pressId,
        kind: options.inbound,
        defenderId: context.matchup[inboundPlan.inbounderId].id,
        pressIds: pressed.map((id) => context.matchup[id].id),
        pressDrain: INBOUND_PRESS[pressId].drain,
        frame: inboundFrames === null ? undefined : inboundFrames.pass,
      });
      // The receiver brings it up: the way to the set, after the pass.
      if (inboundFrames !== null) {
        for (const frame of inboundFrames.carry) {
          result.events.push({ type: "court", silent: true, frame });
        }
      }
      bringUpId = chosen.receiverId;
      carrySaved = chosen.carrySaved;
      context.bonusFeet = { ...context.bonusFeet, [chosen.receiverId]: (context.bonusFeet[chosen.receiverId] || 0) + chosen.gain };
    }
    const plan = getEntryPlan(context, context.handlerId, bringUpId, carrySaved);
    const starterId = context.handlerId;
    context.handlerId = plan.bringUpId;
    if (rng() < plan.carryTurnover) {
      loseBall(context, result, "carry");
      return result;
    }
    if (plan.bringUpId !== starterId && rng() >= plan.passChance) {
      loseBall(context, result, "pass", starterId);
      return result;
    }
    if (courtFrames.length > 0 && plan.bringUpId !== starterId) {
      // The end of the carry: the bring-up man stands where he passes from, the others in their places.
      const point = plan.position === "halfCourt" ? HALF_COURT_POINT : zones[plan.position];
      result.events.push({
        type: "court",
        silent: true,
        frame: makeCourtFrame(
          plan.bringUpId,
          offense.assignment.map((id) => (id === plan.bringUpId ? { id, x: point.x, y: point.y } : { id, x: zones[context.zoneOf[id]].x, y: zones[context.zoneOf[id]].y })),
          context.defenders.map((defender) => ({ id: context.matchup[defender.manId].id, x: defender.x, y: defender.y, manId: defender.manId })),
        ),
      });
    }
    result.events.push({ type: "entry", playerId: plan.bringUpId, toId: plan.bringUpId === starterId ? null : starterId, position: plan.position, defenderId: context.matchup[plan.bringUpId].id });
    context.handlerId = starterId;
    context.actionsLeft = plan.actionsLeft;
  }

  let firstAction = true;
  while (true) {
    if (!context.transition && !context.stanceAsked) {
      yield* askStance(context, firstAction);
    }
    const first = firstAction;
    firstAction = false;
    // A clear runner with the ball (Ola): ahead of all five defenders, he goes to the rim and finishes, with nobody to contest it.
    if (first && context.transition && transitionSetup !== null && transitionSetup.clear[context.handlerId] === true) {
      context.zoneOf = { ...context.zoneOf, [context.handlerId]: "rim" };
      context.clearFinish = true;
      context.actionsLeft -= 1;
      if (yield* takeShot(context, context.handlerId, "rim", TRANSITION_CLEAR_FEET, false, result)) {
        return result;
      }
      context.clearFinish = false;
      continue;
    }
    if (context.actionsLeft > 1 && runOffBall(context, result)) {
      return result;
    }
    const options = getOptions(context, context.actionsLeft <= 1 ? [] : getVisibleIds(context));
    let picked = null;
    const control = context.controlled === null ? undefined : context.controlled.offense;
    if (control !== undefined && control.ids.has(context.handlerId) && (control.scope === "all" || context.steerHandlerId !== context.handlerId)) {
      context.steerHandlerId = context.handlerId;
      let prompt = getPickPrompt(context, options, getReadDistances(context, options));
      let answer = yield prompt;
      let entry = prompt.options[answer];
      if (entry !== undefined && entry.type === "timeout") {
        // He asks for a timeout: it is taken at the next stop (see game.js), and he picks his action as before.
        result.timeoutRequested = true;
        context.timeoutAvailable = false;
        prompt = getPickPrompt(context, options, getReadDistances(context, options));
        answer = yield prompt;
        entry = prompt.options[answer];
      }
      if (entry !== undefined) {
        picked = options[entry.engineIndex];
        if (entry.laneIndex !== undefined) {
          // He picked his side: that lane, not the one he would read.
          picked = { ...picked, forcedLane: picked.candidates[entry.laneIndex] };
        }
      }
    }
    if (picked === null) {
      picked = pickOption(options, rng, getPlayer(context, context.handlerId).onBallIQ);
    }
    context.actionsLeft -= picked.cost === undefined ? 1 : picked.cost;

    if (picked.type === "shoot") {
      const late = context.actionsLeft <= 0;
      if (yield* takeShot(context, context.handlerId, picked.kind, 0, late, result)) {
        return result;
      }
      continue;
    }

    if (picked.type === "pass") {
      result.passes++;
      if (yield* tryLaneGamble(context, result, picked.receiverId)) {
        return result;
      }
      if (rng() >= picked.passChance) {
        loseBall(context, result, "pass", picked.receiverId);
        return result;
      }
      result.events.push({ type: "pass", playerId: context.handlerId, toId: picked.receiverId, defenderId: context.matchup[context.handlerId].id, from: context.zoneOf[context.handlerId], to: context.zoneOf[picked.receiverId] });
      context.lastPasserId = context.handlerId;
      context.handlerId = picked.receiverId;
      context.defenders = advanceDefenders(context.defenders, context.attackers, picked.receiverId, context.matchup, context.scheme, context.stances);
      context.caught = true;
      context.bonusFeet = { ...context.bonusFeet };
      continue;
    }

    // A drive step: he can lose the ball, otherwise he is on the other end of the step and his defender is behind him.
    if (picked.type === "drive") {
      result.cards.drive = (result.cards.drive || 0) + 1;
      const lane = picked.forcedLane !== undefined ? picked.forcedLane : chooseLane(picked.candidates, picked.readChance, rng);
      picked = { ...picked, step: lane.step, help: lane.help, turnover: lane.turnover };
      if (yield* tryOnBallGamble(context, result)) {
        return result;
      }
      if (rng() < picked.turnover) {
        loseBall(context, result, "drive");
        return result;
      }
      if (rng() < picked.step.stopChance) {
        // Stopped by the defender in front of him: he stays, and may lose the ball.
        result.drivesStopped = (result.drivesStopped || 0) + 1;
        result.events.push({ type: "drive", side: picked.step.side, playerId: context.handlerId, from: picked.step.fromZone, to: picked.step.targetZone, stopped: true, defenderId: context.matchup[context.handlerId].id });
        if (rng() < FOUL_SPOTS.charge * getContactScale(getPlayer(context, context.handlerId), "charge") && callFoul(context, result, context.handlerId, context.matchup[context.handlerId].id, "charge", true)) {
          return result;
        }
        if (rng() < DRIVE_STOPPED_TURNOVER_CHANCE * picked.turnoverMultiplier) {
          loseBall(context, result, "drive");
          return result;
        }
        context.caught = false;
        context.lastPasserId = null;
        continue;
      }
      const moved = applyDriveStep(context, context.handlerId, picked.step);
      result.events.flushFrames();
      context.zoneOf = moved.zoneOf;
      context.attackers = moved.attackers;
      context.defenders = moved.defenders;
      const driveEvent = { type: "drive", side: picked.step.side, playerId: context.handlerId, from: picked.step.fromZone, to: picked.step.targetZone, beaten: picked.step.beaten, defenderId: context.matchup[context.handlerId].id };
      if (picked.help !== null && rng() < picked.help.chance) {
        driveEvent.helperId = context.matchup[picked.help.help.manId].id;
        context.defenders = applyHelp(context.defenders, picked.help.help);
        result.helps = (result.helps || 0) + 1;
        const rotation = picked.help.rotation;
        if (rotation !== null && rng() < rotation.chance) {
          driveEvent.rotatorId = context.matchup[rotation.manId].id;
          Object.assign(context, applyRotation(context, rotation));
          result.rotations = (result.rotations || 0) + 1;
        }
      }
      result.events.push(driveEvent);
      context.bonusFeet = moved.bonusFeet;
      context.caught = false;
      context.lastPasserId = null;
      continue;
    }

    // An on-ball card: the handler can lose the ball, or gets separation for his next action.
    result.cards[picked.type] = (result.cards[picked.type] || 0) + 1;
    if (yield* tryOnBallGamble(context, result)) {
      return result;
    }
    if (picked.type === "lowPost") {
      const doubler = yield* resolveDouble(context, picked);
      if (doubler !== null) {
        // The double team: the doubler leaves his man and stands on the post player.
        picked = { ...picked, doubledBy: context.matchup[doubler.manId].id, turnover: picked.doubledTurnover, feet: picked.doubledFeet };
        context.defenders = applyHelp(context.defenders, doubler);
        result.doubles = (result.doubles || 0) + 1;
      }
    }
    if (rng() < picked.turnover) {
      loseBall(context, result, picked.type);
      return result;
    }
    if (picked.type === "pickAndRoll") {
      // The screener's variant (role and the zone he goes to) is drawn first; its own chance of a switch is the one that counts.
      const variant = pickVariant(picked.variants, rng);
      picked = { ...picked, role: variant.role, screenerZone: variant.zone, screenerFrom: context.zoneOf[picked.screenerId], switchChance: variant.switchChance };
      const coverage = yield* askCoverage(context, picked);
      if (coverage !== undefined) {
        // The controlled defender called the coverage: it sets the gap, the roller's room and whether the defenders switch.
        const called = schemes[coverage];
        picked = { ...picked, gap: Math.max(0, picked.gapBase + called.pnrHandlerFeet), rollerFeet: Math.max(0, picked.rollerBase + called.pnrRollerFeet), switched: called.pnr === "switch", coverage };
      } else {
        picked = { ...picked, switched: picked.switchChance >= 1 || (picked.switchChance > 0 && rng() < picked.switchChance) };
      }
    }
    result.events.push({ type: picked.type, playerId: context.handlerId, defenderId: context.matchup[context.handlerId].id, screenerId: picked.screenerId, cutterId: picked.cutterId, role: picked.role, screenerFrom: picked.screenerFrom, screenerTo: picked.screenerZone, switched: picked.switched, doubledBy: picked.doubledBy, gain: picked.type === "pickAndRoll" ? picked.gap : picked.feet });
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
      if (picked.screenerZone !== undefined && picked.screenerZone !== context.zoneOf[picked.screenerId]) {
        // The screener goes one step (a roll toward the rim, a pop level or out). His defender stays behind until he closes.
        context.zoneOf = { ...context.zoneOf, [picked.screenerId]: picked.screenerZone };
        context.attackers = context.attackers.map(function (attacker) {
          return attacker.id === picked.screenerId ? { ...attacker, zone: picked.screenerZone } : attacker;
        });
      }
      context.defenders = displaceDefender(context.defenders, context.handlerId, context.zoneOf[context.handlerId], picked.gap);
      context.bonusFeet[picked.screenerId] = (context.bonusFeet[picked.screenerId] || 0) + picked.rollerFeet;
      if (picked.switched) {
        context.matchup = swapMatchup(context.matchup, context.handlerId, picked.screenerId);
      }
    } else if (picked.type === "isolation") {
      // A good isolation leaves his defender off balance: by chance the separation is a sideways offset (the next drive reads it), else plain openness.
      if (rng() < DRIVE_ISOLATION_OFFSET_CHANCE) {
        context.defenders = offsetDefender(context.defenders, context.handlerId, picked.feet, rng() < 0.5 ? -1 : 1);
      } else {
        context.bonusFeet[context.handlerId] = (context.bonusFeet[context.handlerId] || 0) + picked.feet;
      }
    } else {
      context.bonusFeet[context.handlerId] = (context.bonusFeet[context.handlerId] || 0) + picked.feet;
    }
  }
}

// Used by the log text of the match page and the harness.
export function getPlaytypeLabel(typeId) {
  return playtypes[typeId].label;
}
