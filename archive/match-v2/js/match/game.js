import { getShortName } from "../shared/names.js";
import { cleanSettings, isAnnoyedBy, getCoachability } from "../match3/rules/coachSettings.js";
import { MORALE_HIT } from "../../data/match/coachSettingsConfig.js";
import { chooseFoulChanges } from "./fouls.js";
import { GRIEVANCE_WEIGHTS } from "../../data/match/moraleConfig.js";
import { getResilienceFactor, INJURY_LEAVE_FLOOR, INJURY_PHYSICAL_STATS } from "../../data/match/foulHardnessConfig.js";
import { getHurtPlayer, getCrew } from "../match3/rules/foulCalls.js";
import { getMoralePlayer, applyEventMorale, settleGameMorale, calmTeam } from "./morale.js";
import { basketballAttributes } from "../../data/player/playerConfig.js";
import { chooseLateLineup } from "./lateLineup.js";
import { isContested, getWinChance } from "../match3/rules/winChance.js";
import { LATE_SCHEME_POSSESSIONS_AFTER, LEADING_DEFENSE_SCHEME, TRAILING_DEFENSE_SCHEME, LEADING_DEFENSE_PRESS, TRAILING_DEFENSE_PRESS } from "../../data/match/winChanceConfig.js";
import { createMatchTeam } from "../match3/team/matchTeam.js";
import { startPossession, chooseMatchup, getStarterId } from "./possession.js";
import { getSeededRandom } from "./seededRandom.js";
import { getPlayerStrength } from "../generation/teamProfile.js";
import { createEnergy, updateEnergy, recoverAtBreak, getTiredPlayer, getRecovery } from "./stamina.js";
import { chooseSubstitutions, chooseScheme, getSeededNoise, getFatigueNoise, getTacticsNoiseScale } from "./coach.js";
import * as game from "../../data/match/gameConfig.js";
import { TACTICS_SHARE_SD, TACTICS_COUNT_SD } from "../../data/match/coachConfig.js";
import * as tipConfig from "../../data/match/tipOffConfig.js";
import * as stamina from "../../data/match/staminaConfig.js";
import { defaultSchemeId } from "../../data/match/schemes.js";
import { MIN_RATING } from "../../data/player/playerConfig.js";
import { POSTERIZER_SHAKEN } from "../../data/match/momentumConfig.js";
import { STARTER_COUNT } from "../../data/league/teamConfig.js";

// A whole game: four quarters of alternating possessions, with stamina and substitutions, and a log of everything that happened.
// A game team is { name, roster, coach, setId (or undefined for the best fit), schemeId, assignments }. assignments is the coach's defensive assignments,
// { defenderId: offensive player id }: those pairs guard each other while both are on the floor, the defense chooses the rest.
// switching is how much switching the coach allows on pick and rolls (lastResort, little, normal, much; see matchupConfig.js).
// crashing is how much the coach wants the offensive boards crashed (all, more, normal, less, getBack; see outcomeConfig.js).
// pushing is how much he wants the defense to leak out to run instead of going for the rebound (allOut, more, normal, less, boxOut). The first STARTER_COUNT players of the roster start.
// The same seed gives the same game. Every possession rolls from its own seeded stream: (seed, possession number, roll number).

function createSide(gameTeam, minutesCap) {
  if (gameTeam.coach === undefined) {
    throw new Error("A game team needs a coach (" + gameTeam.name + ").");
  }
  const roster = gameTeam.roster;
  const playersById = {};
  for (const player of roster) {
    playersById[player.id] = player;
  }
  const lineup = roster.slice(0, STARTER_COUNT).map(function (player) {
    return player.id;
  });
  const side = {
    name: gameTeam.name,
    roster,
    playersById,
    lineup,
    setId: gameTeam.setId,
    schemeId: gameTeam.schemeId === undefined ? defaultSchemeId : gameTeam.schemeId,
    assignments: gameTeam.assignments === undefined ? {} : gameTeam.assignments,
    switching: gameTeam.switching,
    crashing: gameTeam.crashing,
    pushing: gameTeam.pushing,
    coach: gameTeam.coach,
    energy: createEnergy(roster),
    stints: {},
    fouls: {},
    played: {},
    // A cap on a player's minutes in a game (a tournament rule, see seasonConfig.js): in possessions, so the same share of the game as of 48 minutes.
    capPossessions: minutesCap === undefined ? undefined : Math.round(minutesCap / 48 * game.QUARTERS * game.POSSESSIONS_PER_TEAM_PER_QUARTER * 2),
    teamFouls: 0,
    shots: {},
    out: {},
    hurt: {},
    gameMorale: {},
    shotTotal: 0,
    minuteBoost: gameTeam.minuteBoost === undefined ? {} : gameTeam.minuteBoost,
    timeouts: 0,
    settings: gameTeam.settings === undefined ? {} : gameTeam.settings,
    morale: {},
    shaken: {},
    team: null,
  };
  rebuildTeam(side);
  return side;
}

// The team on the court (real players). The set stays the one the team started with.
function rebuildTeam(side) {
  const players = side.lineup.map(function (id) {
    return side.playersById[id];
  });
  side.team = createMatchTeam(players, side.setId);
  side.setId = side.team.setId;
  for (const id of side.lineup) {
    if (side.stints[id] === undefined) {
      side.stints[id] = 0;
    }
  }
}

// The team as it plays now: the same slots, with each player's ratings lowered by his tiredness.
function getTiredTeam(side) {
  const players = side.team.players.map(function (player) {
    return getMoralePlayer(getShakenPlayer(getHurtPlayer(getTiredPlayer(player, side.energy[player.id]), side.hurt[player.id], basketballAttributes), side.shaken[player.id]), side.gameMorale[player.id]);
  });
  const playersById = {};
  for (const player of players) {
    playersById[player.id] = player;
  }
  return { ...side.team, players, playersById, schemeId: side.schemeId, assignments: side.assignments, shots: side.shots, shotTotal: side.shotTotal, switching: side.switching, crashing: side.crashing, pushing: side.pushing, coach: side.coach, settings: side.settings };
}

// A player who was dunked on plays worse on defense for a few possessions (see data/match/momentumConfig.js). possessionsLeft: how many are left.
function getShakenPlayer(player, possessionsLeft) {
  if (possessionsLeft === undefined || possessionsLeft <= 0) {
    return player;
  }
  // Mental resilience counters being shaken (Ola).
  const penalty = POSTERIZER_SHAKEN.shakenPenalty * possessionsLeft / POSTERIZER_SHAKEN.possessionsShaken * getResilienceFactor(player.resilienceMental);
  const copy = { ...player };
  for (const name of POSTERIZER_SHAKEN.shakenStats) {
    if (copy[name] !== undefined) {
      copy[name] = Math.max(MIN_RATING, copy[name] - penalty);
    }
  }
  return copy;
}

// Who guards whom is set once for a pair of lineups and stays until someone subs (Ola). The key is both lineups, with the sets and schemes
// the matchup is read in; the choice uses its own seeded rolls so the same game gives the same matchups.
function getMatchupIds(offense, defense, seed, cache) {
  const key = [offense.setId, offense.players.map(function (player) { return player.id; }).join(","), defense.players.map(function (player) { return player.id; }).join(","), JSON.stringify(defense.assignments === undefined ? {} : defense.assignments)].join("|");
  if (cache[key] === undefined) {
    cache[key] = chooseMatchup(offense, defense, createRng(seed, "matchup " + key));
  }
  return cache[key];
}

// The tip-off: each team sends the player of its lineup most likely to win it, the one with the best tip score (height, vertical leap and
// offensive rebounding, see tipOffConfig.js). The jumper with the higher score plus luck wins it for his team. Returns { team, winnerId, loserId }.
function getTipScore(player) {
  const reach = player.wingspan === undefined ? 0 : (player.wingspan - tipConfig.TIP_WINGSPAN_REFERENCE_CM) * tipConfig.TIP_POINTS_PER_WINGSPAN_CM;
  return (player.height - tipConfig.TIP_HEIGHT_REFERENCE_CM) * tipConfig.TIP_POINTS_PER_CM + reach + player.vertical * tipConfig.TIP_VERTICAL_WEIGHT + player.offensiveRebounding * tipConfig.TIP_OFFENSIVE_REBOUNDING_WEIGHT;
}

function getTipOff(sides, seed, label = "") {
  const jumpers = {};
  const scores = {};
  for (const key of ["home", "away"]) {
    const players = sides[key].lineup.map(function (id) {
      return sides[key].playersById[id];
    });
    jumpers[key] = players.reduce(function (jumper, player) {
      return getTipScore(player) > getTipScore(jumper) ? player : jumper;
    });
    const luck = (getSeededRandom(seed, "tip" + label, key) * 2 - 1) * tipConfig.TIP_LUCK_POINTS;
    scores[key] = getTipScore(jumpers[key]) + luck;
  }
  const team = scores.home >= scores.away ? "home" : "away";
  const loser = team === "home" ? "away" : "home";
  return { team, winnerId: jumpers[team].id, loserId: jumpers[loser].id };
}

function createRng(seed, possessionNumber) {
  let rolls = 0;
  return function () {
    rolls++;
    return getSeededRandom(seed, possessionNumber, rolls);
  };
}

function createBox(roster) {
  const box = {};
  for (const player of roster) {
    box[player.id] = { points: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0, assists: 0, oreb: 0, dreb: 0, steals: 0, blocks: 0, turnovers: 0, fouls: 0, possessions: 0, plusMinus: 0 };
  }
  return box;
}

// Adds a possession's events to the box score.
function addToBox(box, event) {
  if (event.type === "shot") {
    const line = box[event.playerId];
    line.fga++;
    if (event.kind === "three") {
      line.tpa++;
    }
    if (event.made) {
      line.fgm++;
      line.points += event.points;
      if (event.kind === "three") {
        line.tpm++;
      }
    }
    if (event.assistId !== null) {
      box[event.assistId].assists++;
    }
  } else if (event.type === "freeThrows") {
    const line = box[event.playerId];
    line.fta += event.attempts;
    line.ftm += event.made;
    line.points += event.made;
  } else if (event.type === "turnover") {
    box[event.playerId].turnovers++;
  } else if (event.type === "rebound") {
    box[event.playerId][event.offensive ? "oreb" : "dreb"]++;
  }
}

// Steals and blocks belong to the defending team's box.
function addDefenseToBox(box, event) {
  if (event.type === "turnover" && event.stealerId !== null) {
    box[event.stealerId].steals++;
  } else if (event.type === "shot" && event.blockerId !== null) {
    box[event.blockerId].blocks++;
  }
}

// Plays a game. teams: { home, away } (game teams). options.seed: a number or text. options.coachSchemes: false keeps every team in
// the scheme it started with (for tests). Returns
// { seed, score: { home, away }, periods: [{ home, away }], events, box: { home, away }, sides, possessions }.
export function simulateGame(teams, options = {}) {
  const run = playGame(teams, options);
  let step = run.next();
  while (!step.done) {
    step = run.next(undefined);
  }
  return step.value;
}

// The same game as a generator, for a game with a human in it. It yields { prompt, side, possession, period, score, offenseKey, possessionEvents, game } (possessionEvents: what has happened in this possession so far, game: the game so far, shaped like the result) when a call comes up for a
// player the human controls, and the answer is the index of the chosen option (undefined leaves the call to the engine). It returns the
// same result as simulateGame. options.control = { side: "home" or "away" (his team), mode: "lock" or "team", playerId (for lock) }:
// lock asks him every call of that player (offense picks, defense calls), team asks him the first pick after the entry pass and the defense calls of the
// ball handler's defender (see startPossession). Without options.control nothing is asked and the game is the plain one.
export function* playGame(teams, options = {}) {
  const seed = options.seed === undefined ? 1 : options.seed;
  // The referees of the game (options.referees: the league's, three picked by the seed; or options.referee: a crew of average stats). None means a usual crew.
  const crew = options.referee !== undefined ? options.referee : getCrew(options.referees, seed);
  const sides = { home: createSide(teams.home, options.minutesCap), away: createSide(teams.away, options.minutesCap) };
  const box = { home: createBox(sides.home.roster), away: createBox(sides.away.roster) };
  const score = { home: 0, away: 0 };
  const periods = [];
  const events = [];
  // Who hurt whom (for the grudges, see js/season/grievances.js): "victimId>sourceId" -> weight. A hard foul, being posterized, a teammate's turnover.
  const grievances = {};
  const grieve = function (victimId, sourceId, weight) {
    const key = victimId + ">" + sourceId;
    grievances[key] = (grievances[key] || 0) + weight;
  };
  const tipOff = getTipOff(sides, seed);
  const tip = tipOff.team;
  const other = tip === "home" ? "away" : "home";
  let possessionNumber = 0;
  let transitionNext = null;
  const matchupCache = {};
  let previousPositions;
  let previousEnded;
  const recent = [];
  const snapshots = [];

  // What the court looks like now: who plays, how tired they are and the defensive schemes. For replaying the game.
  function takeSnapshot(label) {
    const copy = function (key) {
      return { lineup: [...sides[key].lineup], energy: { ...sides[key].energy }, schemeId: sides[key].schemeId, setId: sides[key].setId, timeouts: sides[key].timeouts };
    };
    snapshots.push({ possession: possessionNumber, period: label, score: { ...score }, eventCount: events.length, home: copy("home"), away: copy("away") });
  }
  const firstTip = { type: "tip", team: tip, playerId: tipOff.winnerId, loserId: tipOff.loserId, period: "Q1", possession: 0, score: { ...score } };
  events.push(firstTip);
  setTimeouts("Q1");
  takeSnapshot("Q1");

  // The human coach's settings screen (see data/match/coachSettingsConfig.js), at a timeout, a quarter break and before overtime. Only in the mode "whole team".
  // The answer is { [playerId]: { drift, screening, shooting } } (steps); no answer leaves the settings as they are. A stubborn or immovable
  // player who is asked for something new is annoyed (a stubborn one loses morale).
  function* askCoach(reason, label, offenseKey) {
    if (options.control === undefined || options.control.mode !== "team" || options.control.coach === false) {
      return;
    }
    const key = options.control.side;
    const side = sides[key];
    const answer = yield { prompt: { kind: "coach", reason, options: [], teamKey: key, settings: side.settings }, side: key, possession: possessionNumber, period: label, score: { ...score }, offenseKey, matchupIds: undefined, possessionEvents: [], game: { seed, score, periods, events, box, sides, snapshots, possessions: possessionNumber } };
    if (answer === undefined || answer === null) {
      return;
    }
    const before = side.settings;
    side.settings = cleanSettings(answer, side.roster);
    for (const player of side.roster) {
      const changed = JSON.stringify(before[player.id]) !== JSON.stringify(side.settings[player.id]);
      if (changed && isAnnoyedBy(player, side.settings)) {
        if (getCoachability(player).moraleHit) {
          side.morale[player.id] = (side.morale[player.id] || 0) - MORALE_HIT;
        }
        events.push({ type: "annoyed", playerId: player.id, team: key, morale: side.morale[player.id] || 0, period: label, possession: possessionNumber, score: { ...score } });
      }
    }
  }

  // The timeouts of a period (unused ones do not carry over). They are set before the snapshot that starts the period, so the scoreboard shows them.
  function setTimeouts(label) {
    const allowance = label.startsWith("OT") ? game.TIMEOUTS_PER_OVERTIME : label === "Q" + game.QUARTERS ? game.TIMEOUTS_LAST_QUARTER : game.TIMEOUTS_PER_QUARTER;
    sides.home.timeouts = allowance;
    sides.away.timeouts = allowance;
  }

  // tipEvent: the jump ball that starts the period (if there is one); it gets the player the winner taps it to: the one who has the ball first in the first possession.
  function* playPeriod(label, possessionsPerTeam, firstTeam, tipEvent) {
    const period = { label, home: 0, away: 0 };
    sides.home.teamFouls = 0;
    sides.away.teamFouls = 0;
    setTimeouts(label);
    let offenseKey = firstTeam;
    for (let i = 0; i < possessionsPerTeam * 2; i++) {
      possessionNumber++;
      const defenseKey = offenseKey === "home" ? "away" : "home";
      // A timeout (see the TIMEOUT_* settings in gameConfig.js): the team with the ball may call it first, then the other one. The ball then goes in from the sideline.
      let afterTimeout = false;
      if (i > 0) {
        const left = getLateSituation(label, i, possessionsPerTeam).possessionsAfter + 1;
        for (const key of [offenseKey, defenseKey]) {
          const humanCoach = options.control !== undefined && options.control.mode === "team" && options.control.coach !== false && options.control.side === key;
          const reason = getTimeoutReason(sides, key, offenseKey, humanCoach, score, left, possessionsPerTeam * 2 - i, possessionsPerTeam * 2, seed, label, possessionNumber);
          if (reason === null) {
            continue;
          }
          sides[key].timeouts--;
          calmTeam(sides[key], sides[key].coach.tactics === undefined ? 50 : sides[key].coach.tactics);
          events.push({ type: "timeout", team: key, teamName: sides[key].name, reason, left: sides[key].timeouts, period: label, possession: possessionNumber, score: { ...score } });
          for (const each of ["home", "away"]) {
            recoverAtBreak(sides[each].energy, sides[each].playersById, stamina.RECOVERY_TIMEOUT);
          }
          // The dunked-on defenders get their heads back; a timeout is also a chance for both coaches to read the other side again (see chooseSchemes).
          sides.home.shaken = {};
          sides.away.shaken = {};
          if (options.coachSchemes !== false) {
            chooseSchemes(sides, events, label, possessionNumber, score, seed);
          }
          yield* askCoach("timeout", label, offenseKey);
          recent.length = 0;
          transitionNext = null;
          afterTimeout = true;
          break;
        }
      }
      const offense = getTiredTeam(sides[offenseKey]);
      let defense = getTiredTeam(sides[defenseKey]);
      // Winning, not points: the possessions left after this one (the rest of the period and the quarters still to come; an overtime has no more) and
      // the lead of the team with the ball. In a close game late the values and the defense change (see winChance.js).
      const quartersAfter = label.startsWith("Q") ? game.QUARTERS - Number(label.slice(1)) : 0;
      const situation = { difference: score[offenseKey] - score[defenseKey], possessionsAfter: possessionsPerTeam * 2 - i - 1 + quartersAfter * game.POSSESSIONS_PER_TEAM_PER_QUARTER * 2 };
      if (isContested(situation) && situation.possessionsAfter <= LATE_SCHEME_POSSESSIONS_AFTER && situation.difference !== 0) {
        defense = { ...defense, schemeId: situation.difference < 0 ? LEADING_DEFENSE_SCHEME : TRAILING_DEFENSE_SCHEME, pressLevel: situation.difference < 0 ? LEADING_DEFENSE_PRESS : TRAILING_DEFENSE_PRESS };
      }
      const possessionOptions = { foulFloor: options.foulFloor, referee: crew, situation, afterTimeout, fouls: { ...sides.home.fouls, ...sides.away.fouls }, timeoutAvailable: options.control !== undefined && options.control.mode === "team" && options.control.coach !== false && options.control.side === offenseKey && sides[offenseKey].timeouts > 0 && sides[offenseKey].timeoutRequest !== true, teamFouls: sides[defenseKey].teamFouls, inbound: afterTimeout || (i === 0 && label !== "Q1" && label.startsWith("Q")) ? "sideline" : previousEnded === "made" ? "baseline" : previousEnded === "deadBall" || previousEnded === "foulStop" ? "sideline" : undefined, starter: "value", transition: transitionNext === offenseKey, transitionFrom: previousPositions, matchupIds: getMatchupIds(offense, defense, seed, matchupCache) };
      const controlled = getControlled(options.control, sides, offenseKey);
      if (controlled !== undefined) {
        possessionOptions.controlled = controlled;
      }
      if (i === 0 && tipEvent !== undefined) {
        tipEvent.toId = getStarterId(offense, defense, possessionOptions);
      }
      const run = startPossession(offense, defense, createRng(seed, possessionNumber), possessionOptions);
      let step = run.next();
      while (step.prompt !== undefined) {
        const answer = yield { prompt: step.prompt, side: options.control.side, possession: possessionNumber, period: label, score: { ...score }, offenseKey, matchupIds: possessionOptions.matchupIds, possessionEvents: step.events, game: { seed, score, periods, events, box, sides, snapshots, possessions: possessionNumber } };
        step = run.next(answer);
      }
      const result = step.result;
      transitionNext = getTransitionTeam(result, offenseKey, defenseKey, seed, possessionNumber);
      previousPositions = result.positions;
      // A turnover nobody stole (the pass out of bounds, a violation) is a dead ball: the other team throws it in from the sideline. A steal stays live.
      recent.push({ key: offenseKey, points: result.points });
      if (result.timeoutRequested === true) {
        sides[offenseKey].timeoutRequest = true;
      }
      previousEnded = result.ended === "turnover" && !isStolen(result) ? "deadBall" : result.ended;

      const scored = result.points;
      // The score of each line is the score when it happened: it moves on the shot or the free throws that score, not at the start of the possession.
      const running = { ...score };
      score[offenseKey] += scored;
      period[offenseKey] += scored;
      for (const event of result.events) {
        if (event.type === "shot" && event.made) {
          running[offenseKey] += event.points;
        } else if (event.type === "freeThrows") {
          running[offenseKey] += event.made;
        }
        // A dropped outlet is the defense's turnover and the offense's steal.
        const outlet = event.type === "turnover" && event.defensive === true;
        const offenseSide = (event.type === "rebound" && !event.offensive) || outlet ? defenseKey : offenseKey;
        addToBox(box[offenseSide], event);
        addDefenseToBox(box[outlet ? offenseKey : defenseKey], event);
        // A foul counts for the player (his count is on the event, for the play by play) and for the team in this period; the sixth puts him out.
        let foulKeyOf;
        const foulerId = event.type === "shot" && event.fouled ? event.defenderId : event.type === "inboundFoul" || event.type === "foul" ? event.foulerId : null;
        let foulCount;
        if (foulerId !== null) {
          // An offensive foul belongs to the offense: a personal foul, not a team foul.
          const foulKey = event.type === "foul" && event.offensive ? offenseKey : defenseKey;
          const foulSide = sides[foulKey];
          foulSide.fouls[foulerId] = (foulSide.fouls[foulerId] || 0) + 1;
          if (foulKey === defenseKey) {
            foulSide.teamFouls++;
          }
          box[foulKey][foulerId].fouls++;
          // An ejection (a flagrant foul of the highest level) puts the player out at once, like a sixth foul.
          if ((event.type === "foul" ? event.level : event.foulLevel) === 3) {
            foulSide.out[foulerId] = "ejected";
          }
          foulCount = foulSide.fouls[foulerId];
          foulKeyOf = foulKey;
        }
        // The game morale (temporary, see morale.js): what happens moves the people in it.
        if (event.type === "shot") {
          const shooterSide = sides[offenseSide];
          const defenderSide = sides[offenseSide === "home" ? "away" : "home"];
          if (event.made) {
            applyEventMorale(shooterSide, event.playerId, "made");
            if (event.kind === "three") {
              applyEventMorale(shooterSide, event.playerId, "madeThree");
            }
            if (event.assistId !== null && event.assistId !== undefined) {
              applyEventMorale(shooterSide, event.assistId, "assist");
            }
            if (event.posterized) {
              applyEventMorale(shooterSide, event.playerId, "posterizing");
              applyEventMorale(defenderSide, event.defenderId, "posterized");
              grieve(event.defenderId, event.playerId, GRIEVANCE_WEIGHTS.posterized);
            }
          }
          if (event.blocked && event.blockerId !== null) {
            applyEventMorale(shooterSide, event.playerId, "blocked");
            applyEventMorale(defenderSide, event.blockerId, "blockMade");
          }
          if (event.fouled) {
            applyEventMorale(shooterSide, event.playerId, "fouled");
            applyEventMorale(defenderSide, event.defenderId, "foulCommitted");
            if (!event.flopped && event.trueLevel > 0) {
              grieve(event.playerId, event.defenderId, GRIEVANCE_WEIGHTS.foulByLevel[event.trueLevel]);
            }
          }
        } else if (event.type === "turnover" && sides[offenseSide] !== undefined) {
          applyEventMorale(sides[offenseSide], event.playerId, "turnover");
          for (const mate of sides[offenseSide].lineup) {
            if (mate !== event.playerId) {
              grieve(mate, event.playerId, GRIEVANCE_WEIGHTS.teammateTurnover);
            }
          }
          const other = sides[offenseSide === "home" ? "away" : "home"];
          if (event.stealerId !== null && event.stealerId !== undefined && other.playersById[event.stealerId] !== undefined) {
            applyEventMorale(other, event.stealerId, "steal");
          }
        }
        if (event.type === "injury") {
          const hurtSide = sides[event.side === "offense" ? offenseKey : defenseKey];
          hurtSide.hurt[event.playerId] = event.severity;
          // He leaves only when a physical rating falls below the floor; otherwise the coach judges him as any player with the lower ratings.
          const hurtPlayer = getHurtPlayer(hurtSide.playersById[event.playerId], event.severity, basketballAttributes);
          if (INJURY_PHYSICAL_STATS.some(function (name) { return hurtPlayer[name] !== undefined && hurtPlayer[name] < INJURY_LEAVE_FLOOR; })) {
            hurtSide.out[event.playerId] = "injury";
          }
        }
        if (event.type === "shot" && event.playerId !== undefined && sides[offenseSide] !== undefined) {
          sides[offenseSide].shots[event.playerId] = (sides[offenseSide].shots[event.playerId] || 0) + 1;
          sides[offenseSide].shotTotal++;
        }
        events.push({ ...event, period: label, possession: possessionNumber, team: offenseSide, score: { ...running }, foulCount });
        if (foulKeyOf !== undefined && sides[foulKeyOf].out[foulerId] === "ejected" && (event.type === "foul" ? event.level : event.foulLevel) === 3) {
          events.push({ type: "ejected", playerId: foulerId, period: label, possession: possessionNumber, team: foulKeyOf, score: { ...running } });
        }
        if (foulCount === game.PERSONAL_FOUL_LIMIT) {
          events.push({ type: "foulOut", coachName: getShortName(sides[foulKeyOf].coach), playerId: foulerId, period: label, possession: possessionNumber, team: foulKeyOf, score: { ...running } });
        }
      }
      // The possessions pass for the players who were shaken, and a dunk over a defender shakes him.
      for (const key of ["home", "away"]) {
        for (const id of Object.keys(sides[key].shaken)) {
          sides[key].shaken[id]--;
        }
      }
      for (const event of result.events) {
        if (event.type === "shot" && event.posterized === true) {
          sides[defenseKey].shaken[event.defenderId] = POSTERIZER_SHAKEN.possessionsShaken;
        }
      }
      // Everyone on the court played this possession.
      for (const key of ["home", "away"]) {
        for (const id of sides[key].lineup) {
          box[key][id].possessions++;
          box[key][id].plusMinus += key === offenseKey ? scored : -scored;
          sides[key].stints[id]++;
          sides[key].played[id] = (sides[key].played[id] || 0) + 1;
        }
      }
      for (const key of ["home", "away"]) {
        settleGameMorale(sides[key]);
        updateEnergy(sides[key].energy, sides[key].playersById, sides[key].lineup, result.events);
      }
      substitute(sides, events, label, possessionNumber, score, seed, getLateSituation(label, i + 1, possessionsPerTeam), getLateSituation(label, i + 1, possessionsPerTeam).possessionsAfter + 1);
      takeSnapshot(label);
      // A foul that puts a player out stops the play: the same team has the ball again once the replacement is in (the possession is played again).
      if (result.ended === "foulStop") {
        i--;
      } else {
        offenseKey = defenseKey;
      }
    }
    periods.push(period);
  }

  for (let quarter = 1; quarter <= game.QUARTERS; quarter++) {
    const first = quarter === 1 || quarter === game.QUARTERS ? tip : other;
    yield* playPeriod("Q" + quarter, game.POSSESSIONS_PER_TEAM_PER_QUARTER, first, quarter === 1 ? firstTip : undefined);
    if (quarter < game.QUARTERS) {
      const amount = quarter === game.QUARTERS / 2 ? stamina.RECOVERY_HALFTIME : stamina.RECOVERY_QUARTER_BREAK;
      for (const key of ["home", "away"]) {
        recoverAtBreak(sides[key].energy, sides[key].playersById, amount);
      }
      substitute(sides, events, "Q" + quarter, possessionNumber, score, seed, undefined, (game.QUARTERS - quarter) * game.POSSESSIONS_PER_TEAM_PER_QUARTER * 2);
      if (options.coachSchemes !== false) {
        chooseSchemes(sides, events, "Q" + quarter, possessionNumber, score, seed);
      }
      yield* askCoach("break", "Q" + quarter, tip);
      setTimeouts("Q" + (quarter + 1));
      takeSnapshot("Q" + quarter);
    }
  }
  let overtime = 0;
  while (score.home === score.away && overtime < game.MAX_OVERTIMES) {
    overtime++;
    // A jump ball starts every overtime, between the best players on the floor.
    const overtimeTip = getTipOff(sides, seed, "OT" + overtime);
    const overtimeTipEvent = { type: "tip", team: overtimeTip.team, playerId: overtimeTip.winnerId, loserId: overtimeTip.loserId, period: "OT" + overtime, possession: possessionNumber, score: { ...score } };
    events.push(overtimeTipEvent);
    setTimeouts("OT" + overtime);
    takeSnapshot("OT" + overtime);
    yield* askCoach("overtime", "OT" + overtime, overtimeTip.team);
    yield* playPeriod("OT" + overtime, game.OVERTIME_POSSESSIONS_PER_TEAM, overtimeTip.team, overtimeTipEvent);
  }

  return { seed, score, periods, events, box, sides, snapshots, possessions: possessionNumber, grievances };
}

// Who the human controls in this possession, in the form startPossession takes, or undefined. control: { side, mode, playerId }.
function getControlled(control, sides, offenseKey) {
  if (control === undefined) {
    return undefined;
  }
  const mine = sides[control.side];
  const ids = control.mode === "lock" ? new Set([control.playerId]) : new Set(mine.lineup);
  if (offenseKey === control.side) {
    return { offense: { ids, scope: control.mode === "lock" ? "all" : "first" } };
  }
  return { defense: { ids, mode: control.mode === "lock" ? "lock" : "team" } };
}

// The coaches' substitutions after a possession or at a break.
// The possessions left in the game after the next one, when i possessions of this period are done (see the situation of a possession in playPeriod).
function getLateSituation(label, done, possessionsPerTeam) {
  const quartersAfter = label.startsWith("Q") ? game.QUARTERS - Number(label.slice(1)) : 0;
  return { possessionsAfter: Math.max(0, possessionsPerTeam * 2 - done + quartersAfter * game.POSSESSIONS_PER_TEAM_PER_QUARTER * 2 - 1) };
}

function substitute(sides, events, label, possessionNumber, score, seed, late, possessionsLeft) {
  for (const key of ["home", "away"]) {
    const side = sides[key];
    // His idea of each player's energy is off by his Fatigue management (same game, same noise).
    const perceive = function (id) {
      return getSeededNoise(getFatigueNoise(side.coach.fatigueManagement), seed, "fatigue", possessionNumber, label, key, id);
    };
    // First the fouls (see fouls.js): a man who fouled out leaves, and the coach sits a man in foul trouble. Those two kinds stay out of the other rules.
    const fouls = chooseFoulChanges(side, possessionsLeft, seed, label, key, perceive);
    const changes = [...fouls.changes];
    const moved = new Set(changes.flatMap(function (change) {
      return [change.outId, change.inId];
    }));
    const lineupNow = side.lineup.map(function (id) {
      const change = changes.find(function (entry) {
        return entry.outId === id;
      });
      return change === undefined ? id : change.inId;
    });
    const lead = score[key] - score[key === "home" ? "away" : "home"];
    const view = { ...side, winChance: getWinChance(lead, possessionsLeft), lineup: lineupNow, roster: side.roster.filter(function (player) {
      return !fouls.blocked.has(player.id) && (!moved.has(player.id) || lineupNow.includes(player.id));
    }) };
    for (const change of chooseSubstitutions(view, perceive)) {
      changes.push(change);
      moved.add(change.outId);
      moved.add(change.inId);
    }
    // Late in a close game the coach also fits the five to what his team needs (see lateLineup.js); the players already swapped stay out of it.
    if (late !== undefined) {
      const lineupAfter = side.lineup.map(function (id) {
        const change = changes.find(function (entry) {
          return entry.outId === id;
        });
        return change === undefined ? id : change.inId;
      });
      const lateView = { ...view, lineup: lineupAfter, roster: view.roster.filter(function (player) {
        return !moved.has(player.id) || lineupAfter.includes(player.id);
      }) };
      const extra = chooseLateLineup(lateView, { difference: score[key] - score[key === "home" ? "away" : "home"], possessionsAfter: late.possessionsAfter }, seed, label, key, possessionNumber, perceive).filter(function (change) {
        return !moved.has(change.outId) && !moved.has(change.inId);
      });
      changes.push(...extra);
    }
    if (changes.length === 0) {
      continue;
    }
    for (const change of changes) {
      // A starter who is stubborn or immovable does not like to be sat for foul trouble.
      if (change.foulTrouble === true) {
        const sat = side.playersById[change.outId];
        if (["stubborn", "immovable"].includes(getCoachability(sat).id)) {
          if (getCoachability(sat).moraleHit) {
            side.morale[sat.id] = (side.morale[sat.id] || 0) - MORALE_HIT;
          }
          events.push({ type: "annoyed", playerId: sat.id, team: key, morale: side.morale[sat.id] || 0, period: label, possession: possessionNumber, score: { ...score } });
        }
      }
      side.lineup[side.lineup.indexOf(change.outId)] = change.inId;
      side.stints[change.inId] = 0;
      events.push({ type: "substitution", team: key, outId: change.outId, inId: change.inId, late: change.late === true, threeWorth: change.threeWorth, foulTrouble: change.foulTrouble === true, foulOut: change.foulOut === true, capped: change.capped === true, injured: change.injured === true, ejected: change.ejected === true, period: label, possession: possessionNumber, score: { ...score } });
    }
    rebuildTeam(side);
  }
}

// At a break each coach picks a defensive scheme from what the other team did in the period that just ended.
function chooseSchemes(sides, events, label, possessionNumber, score, seed) {
  for (const key of ["home", "away"]) {
    const other = key === "home" ? "away" : "home";
    const opponentEvents = events.filter(function (event) {
      return event.period === label && event.team === other;
    });
    const side = sides[key];
    // He reads the opponent with the noise of his Tactics.
    const scale = getTacticsNoiseScale(side.coach.tactics);
    const read = {
      share: function (kind) {
        return getSeededNoise(TACTICS_SHARE_SD * scale, seed, "tacticsShare", label, key, kind);
      },
      count: function (type) {
        return getSeededNoise(TACTICS_COUNT_SD * scale, seed, "tacticsCount", label, key, type);
      },
    };
    const chosen = chooseScheme(opponentEvents, side.team.players, side.schemeId, read);
    if (chosen !== side.schemeId) {
      side.schemeId = chosen;
      events.push({ type: "scheme", team: key, schemeId: chosen, period: label, possession: possessionNumber, score: { ...score } });
    }
  }
}

// The box score of a game up to a point: the first eventCount events (a snapshot's eventCount), with minutes from the snapshots.
// Returns { home: { playerId: line }, away: { playerId: line } } with the same lines as game.box (possessions = possessions played).
export function getBoxAt(game, eventCount) {
  const box = { home: createBox(game.sides.home.roster), away: createBox(game.sides.away.roster) };
  const events = game.events.slice(0, eventCount);
  for (const event of events) {
    if (event.type === "substitution" || event.type === "scheme") {
      continue;
    }
    const defenseKey = event.team === "home" ? "away" : "home";
    addToBox(box[event.team], event);
    addDefenseToBox(box[defenseKey], event);
  }
  // A snapshot is taken after each possession: the players on the court in it played the possession before.
  const taken = game.snapshots.filter(function (snapshot) {
    return snapshot.eventCount <= eventCount;
  });
  taken.forEach(function (snapshot, index) {
    if (index === 0 || snapshot.possession === taken[index - 1].possession) {
      return;
    }
    for (const key of ["home", "away"]) {
      for (const id of taken[index - 1][key].lineup) {
        box[key][id].possessions++;
        const change = snapshot.score[key] - taken[index - 1].score[key];
        const against = snapshot.score[key === "home" ? "away" : "home"] - taken[index - 1].score[key === "home" ? "away" : "home"];
        box[key][id].plusMinus += change - against;
      }
    }
  });
  return box;
}

// The team that gets a fast break in the next possession, or null: the defense after a steal or a defensive rebound, sometimes.
// Does this coach call a timeout now? Returns the reason ("coach" for a human's call, "value" for the engine's) or null. The engine's coach values it in
// points per possession (see the timeouts in gameConfig.js): the rest for his five against the other team's, the shaken defenders, the set play on the inbound,
// less the timeout he gives up. periodLeft: possessions left in the period (both teams), periodLength: all of them.
function getTimeoutReason(sides, key, offenseKey, humanCoach, score, left, periodLeft, periodLength, seed, label, possessionNumber) {
  const side = sides[key];
  if (side.timeouts <= 0) {
    return null;
  }
  if (side.timeoutRequest === true) {
    side.timeoutRequest = false;
    return "coach";
  }
  if (humanCoach) {
    return null;
  }
  const other = key === "home" ? "away" : "home";
  const scale = getTacticsNoiseScale(side.coach.tactics);
  const horizon = Math.min(game.TIMEOUT_HORIZON, left);
  // What each five gets back in strength (the energies as this coach sees them).
  const regained = function (team) {
    let total = 0;
    for (const id of sides[team].lineup) {
      const player = sides[team].playersById[id];
      const energy = Math.min(100, Math.max(0, sides[team].energy[id] + getSeededNoise(getFatigueNoise(side.coach.fatigueManagement), seed, "timeoutEnergy", label, possessionNumber, key, id)));
      const after = Math.min(100, energy + getRecovery(player, stamina.RECOVERY_TIMEOUT));
      total += getPlayerStrength(getTiredPlayer(player, after)) - getPlayerStrength(getTiredPlayer(player, energy));
    }
    return total / sides[team].lineup.length;
  };
  const shakenPossessions = function (team) {
    return sides[team].lineup.reduce((sum, id) => sum + Math.max(0, sides[team].shaken[id] || 0), 0);
  };
  const situation = { difference: score[key] - score[other], possessionsAfter: left - 1 };
  const setPlay = game.TIMEOUT_SETPLAY_POINTS * (isContested(situation) ? game.TIMEOUT_CONTESTED_SETPLAY_MULTIPLIER : 1) * (key === offenseKey ? 1 : -1);
  const parts = { rest: (regained(key) - regained(other)) * game.TIMEOUT_POINTS_PER_STRENGTH * horizon, regroup: (shakenPossessions(key) - shakenPossessions(other)) * game.TIMEOUT_SHAKEN_POINTS, setPlay: setPlay * Math.min(1, horizon) };
  const gain = parts.rest + parts.regroup + parts.setPlay;
  const cost = (game.TIMEOUT_OPTION_POINTS * periodLeft) / periodLength / side.timeouts;
  const noise = getSeededNoise(game.TIMEOUT_NOISE_POINTS * scale, seed, "timeoutValue", label, possessionNumber, key);
  // The reason named is the biggest part of the gain.
  return gain + noise > cost ? Object.keys(parts).reduce((best, name) => (parts[name] > parts[best] ? name : best), "rest") : null;
}

function isStolen(result) {
  return result.events.some(function (event) {
    return event.type === "turnover" && event.stealerId !== null && event.defensive !== true;
  });
}

function getTransitionTeam(result, offenseKey, defenseKey, seed, possessionNumber) {
  const stolen = result.events.some(function (event) {
    return event.type === "turnover" && event.stealerId !== null && event.defensive !== true;
  });
  let chance = 0;
  if (stolen) {
    chance = game.TRANSITION_AFTER_STEAL;
  } else if (result.ended === "defensiveRebound") {
    chance = game.TRANSITION_AFTER_DEFENSIVE_REBOUND_BASE + game.TRANSITION_AFTER_DEFENSIVE_REBOUND_PER_CRASHER * (result.crashers === undefined ? 0 : result.crashers) + game.TRANSITION_AFTER_DEFENSIVE_REBOUND_PER_LEAKER * (result.leakers === undefined ? 0 : result.leakers) * (result.outletChance === undefined ? 0 : result.outletChance);
  }
  return chance > 0 && getSeededRandom(seed, possessionNumber, "transition") < chance ? defenseKey : null;
}
