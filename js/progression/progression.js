import { basketballAttributes, MIN_RATING, MAX_RATING } from "../../data/player/playerConfig.js";
import { getDeclineLoss } from "../generation/development.js";
import { createSeededRandom, hashText } from "../shared/seeded.js";
import * as config from "../../data/player/progressionConfig.js";

// Progression (see docs/planned/players.md). A player carries player.progress = { units: { stat: n }, focus: stat | null, mentorId: id | null, lost: { stat: points lost to age }, hhs: { stat: highest rating so far } }.
// Matches only add units (addGameUnits). The ratings change at a Progression Break (runProgressionBreak) and at the year's end (agePlayers).

const STAT_NAMES = basketballAttributes.map(function (attribute) { return attribute.name; });
const AGING_TYPE = {};
for (const attribute of basketballAttributes) {
  AGING_TYPE[attribute.name] = attribute.agingType;
}

export function getProgress(player) {
  if (player.progress === undefined) {
    const units = {};
    const lost = {};
    const hhs = {};
    for (const stat of STAT_NAMES) {
      units[stat] = 0;
      lost[stat] = getDeclineLoss(player.age, player.peakAge, AGING_TYPE[stat]);
      hhs[stat] = player[stat];
    }
    player.progress = { units: units, focus: null, mentorId: null, lost: lost, hhs: hhs };
  }
  return player.progress;
}

export function getAgeBand(age) {
  return config.AGE_BANDS.find(function (band) { return age <= band.maxAge; });
}

// The highest rating a stat can reach now: the ceiling minus what age has taken.
export function getReachableCeiling(player, stat) {
  return Math.min(MAX_RATING, player.ceilings[stat] - getProgress(player).lost[stat]);
}

// A stat is maxed out when it has reached what it can reach (the player card shows it, which also shows the ceiling).
export function isMaxed(player, stat) {
  return player[stat] >= getReachableCeiling(player, stat);
}

export function addUse(units, use, amount) {
  for (const stat of Object.keys(use)) {
    units[stat] = (units[stat] || 0) + use[stat] * amount;
  }
}

// Adds the units of one finished game to the progress of every player who played (players: id -> player, box: the game's box score for both sides).
export function addGameUnits(game, playersById) {
  const gained = {};
  function units(id) {
    if (gained[id] === undefined) {
      gained[id] = {};
    }
    return gained[id];
  }
  for (const side of ["home", "away"]) {
    for (const id of Object.keys(game.box[side])) {
      const line = game.box[side][id];
      if (line.possessions > 0) {
        addUse(units(id), config.POSSESSION_USE, line.possessions);
      }
    }
  }
  for (const event of game.events) {
    switch (event.type) {
      case "shot":
        addUse(units(event.playerId), config.SHOT_USE[event.kind] || {}, 1);
        if (event.defenderId !== null && event.defenderId !== undefined) {
          addUse(units(event.defenderId), config.CONTEST_USE[event.kind] || {}, 1);
        }
        if (event.assistId !== null && event.assistId !== undefined) {
          addUse(units(event.assistId), config.ASSIST_USE, 1);
        }
        if (event.blocked && event.blockerId !== null) {
          addUse(units(event.blockerId), config.BLOCK_USE, 1);
        }
        break;
      case "freeThrows":
        addUse(units(event.playerId), config.FREE_THROW_USE, event.attempts);
        break;
      case "pass":
        addUse(units(event.playerId), config.PASS_USE, 1);
        break;
      case "isolation":
        addUse(units(event.playerId), config.ISOLATION_USE, 1);
        break;
      case "pickAndRoll":
        addUse(units(event.playerId), config.PICK_AND_ROLL_USE, 1);
        break;
      case "drive":
        addUse(units(event.playerId), config.DRIVE_USE, 1);
        if (event.defenderId !== null && event.defenderId !== undefined) {
          addUse(units(event.defenderId), config.DRIVE_DEFENDER_USE, 1);
        }
        break;
      case "offBall":
        addUse(units(event.playerId), config.OFF_BALL_USE, 1);
        if (event.defenderId !== null && event.defenderId !== undefined) {
          addUse(units(event.defenderId), config.OFF_BALL_DEFENDER_USE, 1);
        }
        break;
      case "rebound":
        addUse(units(event.playerId), event.offensive ? config.OFFENSIVE_REBOUND_USE : config.DEFENSIVE_REBOUND_USE, 1);
        break;
      case "turnover":
        if (event.stealerId !== null && event.stealerId !== undefined) {
          addUse(units(event.stealerId), event.cause === "pass" ? config.STEAL_LANE_USE : config.STEAL_ON_BALL_USE, 1);
        }
        break;
      default:
        break;
    }
  }
  applyGameUse(gained, playersById);
}

// Files the units a game earned ({ playerId: { stat: units } }) on the progress bars of those players. Shared by the readers of both result shapes.
export function applyGameUse(gained, playersById) {
  for (const id of Object.keys(gained)) {
    const player = playersById[id];
    if (player === undefined) {
      continue;
    }
    const progress = getProgress(player);
    for (const stat of Object.keys(gained[id])) {
      if (progress.units[stat] === undefined) {
        continue;
      }
      progress.units[stat] += gained[id][stat] * getFillMultiplier(player, progress, stat);
    }
  }
}

// How much faster a stat's bar fills: the training focus, or a mentor who targets the same stat (the better of the two).
function getFillMultiplier(player, progress, stat) {
  let multiplier = 1;
  if (progress.focus === stat) {
    multiplier = config.FOCUS_MULTIPLIER;
    if (progress.mentorId !== null && progress.mentorId !== undefined) {
      multiplier += config.MENTOR_BONUS;
    }
  }
  return multiplier;
}

// The Progression Break pays out: every full bar rolls a gain (a share of the distance to what the stat can reach), and the bar keeps the rest.
// A bar can fill several times. Returns the list of changes [{ playerId, stat, from, to }] for the break's screen.
export function runProgressionBreak(players, seedText) {
  const changes = [];
  for (const player of players) {
    if (player.teamId === null || player.retired) {
      continue;
    }
    const progress = getProgress(player);
    const band = getAgeBand(player.age);
    const random = createSeededRandom(hashText("break|" + seedText + "|" + player.id));
    for (const stat of STAT_NAMES) {
      const before = player[stat];
      let fills = Math.floor(progress.units[stat] / band.barSize);
      if (fills <= 0) {
        continue;
      }
      progress.units[stat] -= fills * band.barSize;
      while (fills > 0) {
        fills -= 1;
        const reachable = getReachableCeiling(player, stat);
        const gap = reachable - player[stat];
        if (gap <= 0) {
          // Maxed: the bar keeps filling and the rest is wasted.
          progress.units[stat] = Math.min(progress.units[stat], band.barSize);
          break;
        }
        const spread = config.ROLL_SPREAD_MIN + random() * (config.ROLL_SPREAD_MAX - config.ROLL_SPREAD_MIN);
        const gain = Math.max(1, Math.round(gap * band.rollShare * spread));
        player[stat] = Math.min(MAX_RATING, player[stat] + Math.min(gain, Math.ceil(gap)));
        progress.hhs[stat] = Math.max(progress.hhs[stat], player[stat]);
      }
      if (player[stat] !== before) {
        changes.push({ playerId: player.id, stat: stat, from: before, to: player[stat] });
      }
    }
  }
  return changes;
}

// The year's end for one player: a year older, the decline of the year (by stat type, reduced by maintenance for an older player with a focus on the stat),
// and the bars are emptied for the new year.
export function agePlayer(player) {
  const progress = getProgress(player);
  const before = player.age;
  player.age += 1;
  const band = getAgeBand(before);
  for (const stat of STAT_NAMES) {
    let loss = getDeclineLoss(player.age, player.peakAge, AGING_TYPE[stat]) - getDeclineLoss(before, player.peakAge, AGING_TYPE[stat]);
    if (loss > 0 && progress.focus === stat && player.age >= config.MAINTENANCE_MIN_AGE) {
      loss *= 1 - config.MAINTENANCE_MAX_CUT * Math.min(1, progress.units[stat] / band.barSize);
    }
    if (loss > 0) {
      progress.lost[stat] += loss;
      player[stat] = Math.max(MIN_RATING, Math.round(player[stat] - loss));
    }
    progress.units[stat] = 0;
  }
}

// Retirement at the end of the year: a chance that grows with age, less for the league's stronger players. Returns true when he retires.
export function shouldRetire(player, strengthRank, playerCount, seedText) {
  if (player.age >= config.RETIRE_FORCED_AGE) {
    return true;
  }
  if (player.age < config.RETIRE_START_AGE) {
    return false;
  }
  const random = createSeededRandom(hashText("retire|" + seedText + "|" + player.id));
  const chance = config.RETIRE_BASE_CHANCE + (player.age - config.RETIRE_START_AGE) * config.RETIRE_PER_YEAR;
  const keep = 1 - 0.6 * (1 - strengthRank / playerCount);
  return random() < chance * keep;
}

// A training focus for an AI-run player: the stat with the most room to grow among those he uses most (units so far this year).
export function chooseFocus(player) {
  const progress = getProgress(player);
  let best = null;
  let bestValue = 0;
  for (const stat of STAT_NAMES) {
    const room = getReachableCeiling(player, stat) - player[stat];
    const value = Math.max(0, room) * (progress.units[stat] + 1);
    if (value > bestValue) {
      bestValue = value;
      best = stat;
    }
  }
  return best;
}

// A mentor can teach a stat when his highest rating in it is above the learner's current one and his potential grade there matches or beats the learner's.
export function canMentor(mentor, learner, stat) {
  return getProgress(mentor).hhs[stat] > learner[stat] && mentor.ceilings[stat] >= learner.ceilings[stat];
}
