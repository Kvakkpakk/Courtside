import { cleanSettings, isAnnoyedBy } from "../rules/coachSettings.js";
import { SETTING_STEPS } from "../../../data/match/coachSettingsConfig.js";
import { ROLL_NAMES } from "../core/rollNames.js";
import { isCoachAsked, askCoach } from "./coachDoor.js";
import { pushGameEvent } from "./gameLog.js";

// Rules (rule-inventory): SET-01, SET-02, POS-19.
// The coach's settings for each player (data/match/coachSettingsConfig.js; js/match3/rules/coachSettings.js holds the arithmetic): a step from -2 to 2 for drift, screening and shooting, nudging the
// man's own level within what his coachability allows. The plays read them from `context.offense.settings` (offBeat.js: drift and screening; pickPlay.js: the shooting bias). The game record may
// give them at the start (`game.settings: { home, away }`); a human coach changes them at a timeout and at a period break through the coach door (`coachSettings`), one change a prompt, the
// engine's own answer being "done" (the engine's coach makes none). A stubborn or immovable man who is given any step is annoyed (an `annoyed` event for the season layer).

const SETTING_NAMES = ["drift", "screening", "shooting"];
const MAX_CHANGES = 5;

export function createSettings(game) {
  const out = { home: {}, away: {} };
  for (const side of ["home", "away"]) {
    const raw = game.settings === undefined ? undefined : game.settings[side];
    out[side] = cleanSettings(raw, game.teams[side].players.concat((game.benches || {})[side] || []));
  }
  return out;
}

// The game's own settings at the start: the men who dislike them say so.
export function noteStartingSettings(game, state, log, team) {
  for (const side of ["home", "away"]) {
    for (const player of state.teams[side].players) {
      if (isAnnoyedBy(player, state.settings[side])) {
        pushGameEvent(log, "annoyed", team, { actor: player.id, side, reason: "settings" });
      }
    }
  }
}

function getStep(state, side, id, name) {
  const entry = state.settings[side][id];
  return entry === undefined || entry[name] === undefined ? 0 : entry[name];
}

// At a stop the coach may change settings (the human's side only; the engine's coach makes none).
export function runHumanSettings(game, state, log, team) {
  for (const side of ["home", "away"]) {
    if (!isCoachAsked(game, side)) {
      continue;
    }
    for (let changes = 0; changes < MAX_CHANGES; changes++) {
      const list = [{ id: "settings:done", detail: {} }];
      for (const player of state.teams[side].players) {
        for (const name of SETTING_NAMES) {
          for (const step of SETTING_STEPS) {
            if (step !== getStep(state, side, player.id, name)) {
              list.push({ id: "set:" + player.id + ":" + name + ":" + step, detail: { playerId: player.id, name, step, current: getStep(state, side, player.id, name) } });
            }
          }
        }
      }
      const answer = askCoach(game, state, side, ROLL_NAMES.COACH_SETTINGS, list, "settings:done");
      if (answer === "settings:done") {
        break;
      }
      const chosen = list.find(function (option) { return option.id === answer; }).detail;
      const entry = { ...(state.settings[side][chosen.playerId] || {}) };
      if (chosen.step === 0) {
        delete entry[chosen.name];
      } else {
        entry[chosen.name] = chosen.step;
      }
      if (Object.keys(entry).length === 0) {
        delete state.settings[side][chosen.playerId];
      } else {
        state.settings[side][chosen.playerId] = entry;
      }
      pushGameEvent(log, "setting", team, { actor: chosen.playerId, side, name: chosen.name, step: chosen.step });
      const player = state.teams[side].players.find(function (p) { return p.id === chosen.playerId; });
      if (chosen.step !== 0 && isAnnoyedBy(player, { [player.id]: { [chosen.name]: chosen.step } })) {
        pushGameEvent(log, "annoyed", team, { actor: player.id, side, reason: "settings" });
      }
    }
  }
}
