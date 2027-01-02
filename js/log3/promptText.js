// Rules (rule-inventory): PRM-01, PRM-02, PRM-04, PRM-05, PRM-06, PRM-07, PRM-08, PRM-09, PRM-13.
import { getShortName } from "../shared/names.js";
import { zoneLabels } from "../../data/match/zoneLabels.js";
import { PROMPT_TITLES, OPTION_LABELS, SHOT_NAMES, SIDE_NAMES, LIKELIHOOD_BANDS } from "../../data/match3/promptTextConfig.js";

// The text of a prompt (js/match3/flow/humanGame.js `getStep`), made from its kind and option ids; the engine hands out data, this makes the words. describePrompt(prompt, names)
// gives { title, options: [{ id, label, detail }] }; `names` is a function id -> short name. The words say how good an option looks (a band), never the numbers.
function readBand(kind, chance) {
  const band = LIKELIHOOD_BANDS[kind];
  let index = 0;
  while (index < band.limits.length && chance >= band.limits[index]) {
    index += 1;
  }
  return band.labels[index];
}

function zone(id) {
  return zoneLabels[id] === undefined ? id : zoneLabels[id];
}

function describePickOption(option, name) {
  const [word, first, second] = option.id.split(":");
  const detail = option.detail || {};
  if (word === "shoot") {
    return { label: SHOT_NAMES[detail.move] || SHOT_NAMES[detail.kind] || "Shoot", detail: detail.chance === undefined ? "" : readBand("shoot", detail.chance) };
  }
  if (word === "pass" || word === "lob") {
    const chance = detail.chances !== undefined ? detail.chances.complete : detail.complete;
    return { label: (word === "lob" ? "Lob to " : "Pass to ") + name(Number(first)), detail: chance === undefined ? "" : readBand("pass", chance) };
  }
  if (word === "drive") {
    return { label: "Drive " + SIDE_NAMES[first], detail: detail.finish === undefined ? "" : readBand("drive", Math.min(1, detail.finish)) };
  }
  if (word === "screen") {
    return { label: "Screen from " + name(Number(first)) + ", go " + SIDE_NAMES[second], detail: "" };
  }
  if (word === "handoff") {
    return { label: "Hand off to " + name(Number(first)), detail: detail.chance === undefined ? "" : readBand("shoot", detail.chance) };
  }
  return { label: OPTION_LABELS[option.id] || option.id, detail: "" };
}

function describeOffBall(option) {
  if (option.id === "stay") {
    return { label: "Stay", detail: "" };
  }
  const detail = option.detail;
  const screen = detail.screenerId === null ? "" : " off a screen";
  const shot = detail.shotKind === "three" ? " for a three" : detail.shotKind === "mid" ? " for a mid-range shot" : "";
  return { label: "Move to the " + zone(detail.toZone).toLowerCase() + shot + screen, detail: "" };
}

function describeScreener(option) {
  const [zoneId, move, stays] = option.id.split(":");
  const place = zone(zoneId).toLowerCase();
  const label = move === "roll" ? "Roll to the " + place : move === "pop" ? "Pop to the " + place : OPTION_LABELS[move] + " (" + place + ")";
  return { label: label + (stays === "stays" ? ", the ball handler stays" : ""), detail: "" };
}

export function describeOption(prompt, option, name) {
  if (prompt.kind === "pick") {
    return describePickOption(option, name);
  }
  if (prompt.kind === "offBall") {
    return describeOffBall(option);
  }
  if (prompt.kind === "screener") {
    return describeScreener(option);
  }
  return { label: OPTION_LABELS[option.id] || option.id, detail: "" };
}

export function describePrompt(prompt, names) {
  const name = function (id) {
    return names(id);
  };
  const actor = names(prompt.actorId);
  return {
    title: PROMPT_TITLES[prompt.kind] || prompt.kind,
    actor,
    options: prompt.options.map(function (option) {
      return { id: option.id, ...describeOption(prompt, option, name) };
    }),
  };
}

export function getNameFunction(sides) {
  const byId = {};
  for (const key of ["home", "away"]) {
    for (const player of sides[key].players) {
      byId[player.id] = getShortName(player);
    }
  }
  return function (id) {
    return byId[id] === undefined ? "Someone" : byId[id];
  };
}
