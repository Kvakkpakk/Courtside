import * as config from "../../../data/match/coachSettingsConfig.js";
import { COACHABILITY_TYPES, MAX_BEHAVIOR_LEVEL } from "../../../data/player/behaviorConfig.js";
import { clamp } from "../../shared/utils.js";

// The coach's settings for each player (see data/match/coachSettingsConfig.js). settings: { [playerId]: { drift, screening, shooting } } (steps).

export function getCoachability(player) {
  return COACHABILITY_TYPES.find((type) => type.id === player.coachability) || COACHABILITY_TYPES.find((type) => type.id === "normal");
}

function getStep(settings, player, name) {
  const entry = settings === undefined ? undefined : settings[player.id];
  return entry === undefined || entry[name] === undefined ? 0 : clamp(Math.round(entry[name]), -2, 2);
}

// The level (0 to 4) of his drift or screening with the coach's nudge, within what his coachability allows.
export function getEffectiveLevel(player, settings, name) {
  const own = player[name] === undefined ? 2 : player[name];
  const max = getCoachability(player).maxNudge;
  return clamp(own + clamp(getStep(settings, player, name), -max, max), 0, MAX_BEHAVIOR_LEVEL);
}

export function getDriftScale(player, settings) {
  return config.DRIFT_VALUE_SCALE[getEffectiveLevel(player, settings, "drift")];
}

export function getScreenScale(player, settings) {
  return config.SCREEN_VALUE_SCALE[getEffectiveLevel(player, settings, "screening")];
}

// Points added to the value of his own shots.
export function getShootBias(player, settings) {
  return getStep(settings, player, "shooting") * config.SHOOT_BIAS_POINTS * config.COACHABILITY_EFFECT[getCoachability(player).id];
}

// What the player does not like: any nonzero step on a stubborn or immovable player.
export function isAnnoyedBy(player, settings) {
  const type = getCoachability(player).id;
  if (type !== "stubborn" && type !== "immovable") {
    return false;
  }
  const entry = settings === undefined ? undefined : settings[player.id];
  return entry !== undefined && ["drift", "screening", "shooting"].some((name) => getStep(settings, player, name) !== 0);
}

// Cleans up what the screen sends: only known players and steps.
export function cleanSettings(raw, roster) {
  const clean = {};
  for (const player of roster) {
    const entry = raw === undefined || raw === null ? undefined : raw[player.id];
    if (entry === undefined) {
      continue;
    }
    const steps = {};
    for (const name of ["drift", "screening", "shooting"]) {
      const step = getStep(raw, player, name);
      if (step !== 0) {
        steps[name] = step;
      }
    }
    if (Object.keys(steps).length > 0) {
      clean[player.id] = steps;
    }
  }
  return clean;
}
