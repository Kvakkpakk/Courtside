import { roll } from "../core/rolls.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { createUtility } from "../rules/winChance.js";
import { defaultSchemeId, schemeIds } from "../../../data/match/schemes.js";
import { LEADING_DEFENSE_SCHEME, TRAILING_DEFENSE_SCHEME } from "../../../data/match/winChanceConfig.js";
import * as coachConfig from "../../../data/match/coachConfig.js";
import * as stageConfig from "../../../data/match3/coachStageConfig.js";
import * as energyConfig from "../../../data/match3/energyConfig.js";
import { getTacticsNoise } from "./coachStages.js";
import { pushGameEvent } from "./gameLog.js";
import { isCoachAsked, askCoach } from "./coachDoor.js";

// Rules (rule-inventory): CCH-04.
// Defensive schemes in the game loop (GAME-10, GAME-12; docs/planned/flow-plan.md "Schemes"): each team has a scheme (data/match/schemes.js; the game gives `game.schemes`, else the default), which the coach
// re-picks at each period break and at a timeout from what the other team's offence did in the period, with the noise of his Tactics. Late in a game that can still go either way the leading team plays
// "tight" and the trailing one "trap" for the possession (it does not replace the picked scheme). The scheme reaches the possession as `defense.scheme` (the stance's gap and sag, the coverage nudge).

const OTHER = { home: "away", away: "home" };

export function createSchemeState(game) {
  const given = game.schemes || {};
  return { home: given.home === undefined ? defaultSchemeId : given.home, away: given.away === undefined ? defaultSchemeId : given.away };
}

// The scheme `side` defends with in the possession about to start: the late one in a contested game with few possessions left and a lead (or a deficit), else the picked one. unitsLeft: the game's.
export function getSchemeNow(state, side, margin, unitsLeft) {
  const possessionsAfter = unitsLeft / energyConfig.UNITS_PER_POSSESSION;
  if (margin !== 0 && possessionsAfter <= stageConfig.COACH_LATE_POSSESSIONS_AFTER && createUtility({ difference: margin, possessionsAfter }) !== null) {
    return margin > 0 ? LEADING_DEFENSE_SCHEME : TRAILING_DEFENSE_SCHEME;
  }
  return state.schemes[side];
}

function getNoise(seed, possession, name, id, sd) {
  let sum = 0;
  for (let step = 0; step < 3; step++) {
    sum += roll(seed, possession, name, id, step);
  }
  return (sum - 1.5) * 2 * sd;
}

// The scheme to pick for the next period from the other team's offence events of the last one. `current` stays with too few shots.
export function chooseScheme(events, players, current, noise) {
  const shots = events.filter(function (event) { return event.type === "shot"; });
  if (shots.length < coachConfig.MIN_SHOTS) {
    return current;
  }
  const share = function (kind) { return shots.filter(function (event) { return event.kind === kind; }).length / shots.length + noise.share(kind); };
  const count = function (type) { return events.filter(function (event) { return event.type === type; }).length + noise.count(type); };
  if (share("three") >= coachConfig.THREE_SHARE_FOR_TIGHT) {
    return "tight";
  }
  if (share("rim") >= coachConfig.RIM_SHARE_FOR_PACKED || count("drive") >= coachConfig.DRIVES_FOR_PACKED) {
    return "packed";
  }
  if (share("post") >= coachConfig.POST_SHARE_FOR_TRAP || count("lowPost") >= coachConfig.POST_UPS_FOR_TRAP) {
    return "trap";
  }
  if (count("screen") >= coachConfig.PICK_AND_ROLLS_FOR_COVERAGE) {
    const average = function (list) { return list.reduce(function (sum, value) { return sum + value; }, 0) / list.length; };
    const bigs = players.filter(function (player) { return player.positions[0] === "pf" || player.positions[0] === "c"; });
    if (bigs.length > 0 && average(bigs.map(function (player) { return player.rimProtection; })) >= coachConfig.DROP_RIM_PROTECTION) {
      return "drop";
    }
    if (average(players.map(function (player) { return player.lateralQuickness; })) >= coachConfig.SWITCH_LATERAL_QUICKNESS) {
      return "switch";
    }
    return "hedge";
  }
  return defaultSchemeId;
}

// The end of a step: the events of its log after the last pick are kept for the next pick, the next step's log starts at 0.
export function closeSchemeStep(state, log) {
  state.schemeCarry = state.schemeCarry.concat(log.events.slice(state.schemeMark));
  state.schemeMark = 0;
}

// Each coach picks his scheme from what the other team's offence did since the last pick, writes a `scheme` event when it changes. reason: "period" or "timeout".
export function runSchemePicks(game, state, log, reason) {
  const events = state.schemeCarry.concat(log.events.slice(state.schemeMark));
  state.schemeCarry = [];
  state.schemeMark = log.events.length;
  for (const side of ["home", "away"]) {
    const coach = (game.coaches || {})[side];
    const scale = getTacticsNoise(coach === undefined || coach.tactics === undefined ? stageConfig.DEFAULT_TACTICS : coach.tactics);
    const other = OTHER[side];
    const theirs = events.filter(function (event) { return event.team === other; });
    const noise = {
      share: function (kind) { return getNoise(game.seed, state.possession, ROLL_NAMES.SCHEME_READ, kind === "three" ? 1 : kind === "rim" ? 2 : 3, 0.03 * scale); },
      count: function (type) { return getNoise(game.seed, state.possession, ROLL_NAMES.SCHEME_READ, type === "drive" ? 4 : type === "lowPost" ? 5 : 6, 1 * scale); },
    };
    let chosen = chooseScheme(theirs, state.teams[side].players, state.schemes[side], noise);
    // A human coach picks the scheme himself; the engine's choice (or keeping the one he has) is the default.
    if (isCoachAsked(game, side)) {
      const engineId = "scheme:" + (schemeIds.includes(chosen) ? chosen : state.schemes[side]);
      const list = schemeIds.map(function (id) { return { id: "scheme:" + id, detail: { schemeId: id, current: id === state.schemes[side] } }; });
      chosen = askCoach(game, state, side, ROLL_NAMES.COACH_SCHEME, list, engineId).slice("scheme:".length);
    }
    if (schemeIds.includes(chosen) && chosen !== state.schemes[side]) {
      pushGameEvent(log, "scheme", side, { side, from: state.schemes[side], to: chosen, reason });
      state.schemes[side] = chosen;
    }
  }
}
