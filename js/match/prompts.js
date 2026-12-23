import { zones } from "../../data/match/zones.js";
import { playtypes } from "../../data/player/playtypes.js";
import { getPassDifficultyLabel } from "./passDifficulty.js";
import { getSeededRandom } from "./seededRandom.js";
import { clamp } from "../shared/utils.js";
import { OPENNESS_BANDS, READ_IQ_REFERENCE_RATING, READ_ERROR_AT_REFERENCE, READ_ERROR_FLOOR, READ_ERROR_HALF_RATINGS, READ_ERROR_MAX, OFFSET_SQUARE_FEET, LIKELIHOOD_BANDS, RISK_BANDS } from "../../data/match/readConfig.js";

// What the player sees when the game stops for a call (see startPossession in possession.js). Only labels: never the expected value
// of an option (Ola). The answer to a prompt is the index of the option in prompt.options.

const SHOT_LABELS = { three: "Shoot a three", mid: "Shoot a mid-range jumper", rim: "Go up at the rim", post: "Shoot from the post" };

// The offense's pick: the ball handler's options, in the order the engine lists them, except that a drive with more than one lane is one option
// for each lane (left, center, right), so he picks his side (Ola). The answer is the index of the option in prompt.options; an option
// says which of the engine's options it is (engineIndex) and, for a lane, which one (laneIndex, an index into the drive's candidates).
export function getPickPrompt(context, options, distances) {
  const described = [];
  options.forEach(function (option, engineIndex) {
    if (option.type === "drive" && option.candidates.length > 1) {
      const lanes = option.candidates.map(function (candidate, laneIndex) {
        return { candidate, laneIndex };
      });
      lanes.sort(function (a, b) {
        return LANE_ORDER.indexOf(a.candidate.step.side) - LANE_ORDER.indexOf(b.candidate.step.side);
      });
      for (const lane of lanes) {
        const side = lane.candidate.step.side;
        const chance = (1 - lane.candidate.step.stopChance) * (1 - lane.candidate.turnover);
        described.push({
          index: described.length,
          engineIndex,
          laneIndex: lane.laneIndex,
          type: "drive",
          side,
          target: lane.candidate.step.targetZone,
          label: "Drive " + side,
          offset: readOffset(context, distances.offsetFeet, "drive-" + engineIndex),
          likelihood: readLikelihood(context, "drive", chance, "drive-" + engineIndex + "-" + side, getHandlerRating(context)),
        });
      }
      return;
    }
    const entry = describeOption(context, option, engineIndex, distances);
    entry.index = described.length;
    entry.engineIndex = engineIndex;
    described.push(entry);
  });
  // The coach's timeout, when the team may ask for one (see the timeouts in gameConfig.js): it is taken at the next stop.
  if (context.timeoutAvailable === true) {
    described.push({ index: described.length, engineIndex: -1, type: "timeout", label: "Call a timeout", likelihood: "taken at the next stop" });
  }
  return {
    kind: "pick",
    side: "offense",
    deciderId: context.handlerId,
    handlerId: context.handlerId,
    actionsLeft: context.actionsLeft,
    options: described,
  };
}

const LANE_ORDER = ["left", "center", "right"];

function describeOption(context, option, index, distances) {
  const handlerId = context.handlerId;
  if (option.type === "shoot") {
    return { index, type: "shoot", label: SHOT_LABELS[option.kind] || "Shoot", shotKind: option.kind, openness: readOpenness(context, distances.shoot, "shoot-" + index), likelihood: readLikelihood(context, "shoot", option.chance, "shoot-" + index, getHandlerRating(context)) };
  }
  if (option.type === "pass") {
    return { index, type: "pass", label: "Pass", receiverId: option.receiverId, difficulty: getPassDifficultyLabel(context.zoneOf[handlerId], context.zoneOf[option.receiverId], context.defenders, handlerId), openness: readOpenness(context, distances.pass[option.receiverId], "pass-" + index), likelihood: readLikelihood(context, "pass", option.passChance, "pass-" + index, getHandlerRating(context)) };
  }
  if (option.type === "drive") {
    return { index, type: "drive", label: "Drive", offset: readOffset(context, distances.offsetFeet, "drive-" + index), likelihood: readLikelihood(context, "drive", option.chance, "drive-" + index, getHandlerRating(context)) };
  }
  const label = playtypes[option.type] === undefined ? option.type : playtypes[option.type].label;
  const described = { index, type: option.type, label };
  if (option.chance !== undefined) {
    // The cards (pick and roll, isolation, the posts): the chance that the action ends in a made shot, on the scale of a shot.
    described.likelihood = readLikelihood(context, "shoot", option.chance, "card-" + index, getHandlerRating(context));
  }
  if (option.screenerId !== undefined) {
    described.screenerId = option.screenerId;
  }
  return described;
}

// A defender's yes or no call to gamble: on the ball handler, or in the passing lane of a pass.
// details: { context, chance (of the steal), costPoints (of a miss) }, only used to make the likelihood and risk words, as the defender
// reads them (his defensiveIQ).
export function getGamblePrompt(where, handlerId, defenderId, details) {
  const gamble = { index: 1, type: "gamble", label: where === "ball" ? "Gamble for the ball" : "Jump the passing lane" };
  if (details !== undefined) {
    const rating = details.context.defense.playersById[defenderId].defensiveIQ;
    gamble.likelihood = readLikelihood(details.context, "gamble", details.chance, "gamble-" + where, rating);
    gamble.risk = readWord(details.context, RISK_BANDS, details.costPoints, "risk-" + where, rating);
  }
  return {
    kind: "gamble",
    where,
    handlerId,
    defenderId,
    options: [
      { index: 0, type: "stay", label: where === "ball" ? "Stay in front" : "Stay home" },
      gamble,
    ],
  };
}

// A defender who is not guarding the post player can leave his man and double him.
export function getDoublePrompt(handlerId, defenderId) {
  return {
    kind: "double",
    handlerId,
    defenderId,
    options: [
      { index: 0, type: "stay", label: "Stay with your man" },
      { index: 1, type: "double", label: "Leave your man and double" },
    ],
  };
}

// The coverage of a screen on the ball (option 0 leaves it to the scheme). COVERAGE_SCHEMES[index] is the scheme whose
// pick-and-roll numbers it uses.
export const COVERAGE_SCHEMES = [undefined, "drop", "hedge", "switch", "trap"];

export function getCoveragePrompt(handlerId, screenerId, defenderId) {
  return {
    kind: "coverage",
    handlerId,
    screenerId,
    defenderId,
    options: [
      { index: 0, type: "scheme", label: "Play the scheme" },
      { index: 1, type: "drop", label: "Drop back" },
      { index: 2, type: "hedge", label: "Hedge and recover" },
      { index: 3, type: "switch", label: "Switch" },
      { index: 4, type: "trap", label: "Trap the ball" },
    ],
  };
}

// The chance the handler misreads something, from his onBallIQ.
function getReadError(context) {
  const handler = context.offense.playersById[context.handlerId];
  return getReadErrorOf(handler.onBallIQ);
}

// The same from a rating (the handler's onBallIQ, or a defender's defensiveIQ).
function getReadErrorOf(rating) {
  const iq = rating === undefined ? READ_IQ_REFERENCE_RATING : rating;
  return clamp(READ_ERROR_FLOOR + (READ_ERROR_AT_REFERENCE - READ_ERROR_FLOOR) * Math.pow(2, -(iq - READ_IQ_REFERENCE_RATING) / READ_ERROR_HALF_RATINGS), READ_ERROR_FLOOR, READ_ERROR_MAX);
}

// How open the handler reads a shot or a catch: the true band, or the band next to it with the chance set by his onBallIQ.
export function readOpenness(context, feet, key) {
  let band = OPENNESS_BANDS.findIndex(function (entry) {
    return feet < entry.maxFeet;
  });
  if (getSeededRandom(context.visionSeed, "read", context.actionsLeft, key) < getReadError(context)) {
    band += getSeededRandom(context.visionSeed, "readSide", context.actionsLeft, key) < 0.5 ? -1 : 1;
    band = clamp(band, 0, OPENNESS_BANDS.length - 1);
  }
  return OPENNESS_BANDS[band].label;
}

// A locked defender's stance off the ball. STANCES[index] is the stance. schemeStance is the one the scheme gives him: that option is
// marked as the scheme's (Ola: "Play the scheme" in brackets behind the relevant one), and choosing it leaves it to the scheme.
export const STANCES = ["home", "gap", "sag"];

export function getStancePrompt(manId, defenderId, schemeStance) {
  const labels = { home: "Stay tight", gap: "Play the gap", sag: "Sag off" };
  return {
    kind: "stance",
    manId,
    defenderId,
    options: STANCES.map(function (stance, index) {
      return { index, type: stance, label: labels[stance], scheme: stance === schemeStance };
    }),
  };
}

// A locked offensive player's call on a shot: crash the boards, or get back on defense. Option 1 is get back.
export function getCrashPrompt(playerId) {
  return {
    kind: "crash",
    playerId,
    options: [
      { index: 0, type: "crash", label: "Crash the boards" },
      { index: 1, type: "retreat", label: "Get back" },
    ],
  };
}

// A defender's call on a shot: box out, or leak out to run (see the leak decision in rebound.js). Option 1 is leak out.
export function getReboundPrompt(defenderId) {
  return {
    kind: "rebound",
    defenderId,
    options: [
      { index: 0, type: "box", label: "Box out" },
      { index: 1, type: "leak", label: "Leak out" },
    ],
  };
}

// Where the handler reads his defender: "Square", "Shaded left" or "Shaded right". The handler with a low onBallIQ misjudges the offset.
export function readOffset(context, offsetFeet, key) {
  let side = Math.abs(offsetFeet) < OFFSET_SQUARE_FEET ? 0 : offsetFeet < 0 ? -1 : 1;
  if (getSeededRandom(context.visionSeed, "read", context.actionsLeft, key) < getReadError(context)) {
    const pick = getSeededRandom(context.visionSeed, "readSide", context.actionsLeft, key);
    if (side === 0) {
      side = pick < 0.5 ? -1 : 1;
    } else {
      side = pick < 0.5 ? 0 : -side;
    }
  }
  return side === 0 ? "Square" : side < 0 ? "Shaded left" : "Shaded right";
}

function getHandlerRating(context) {
  return context.offense.playersById[context.handlerId].onBallIQ;
}

// The word of a value in a set of bands (labels and the limits between them), or the word next to it with the chance of a misread,
// from the rating of the one who reads it. key keeps the roll of one thing the same while the call waits.
function readWord(context, bands, value, key, rating) {
  let band = bands.limits.filter(function (limit) {
    return value >= limit;
  }).length;
  if (getSeededRandom(context.visionSeed, "read", context.actionsLeft, key) < getReadErrorOf(rating)) {
    band += getSeededRandom(context.visionSeed, "readSide", context.actionsLeft, key) < 0.5 ? -1 : 1;
    band = clamp(band, 0, bands.labels.length - 1);
  }
  return bands.labels[band];
}

// The likelihood of success of an option, as a word (see LIKELIHOOD_BANDS in readConfig.js).
export function readLikelihood(context, kind, chance, key, rating) {
  return readWord(context, LIKELIHOOD_BANDS[kind], chance, "likelihood-" + key, rating);
}
