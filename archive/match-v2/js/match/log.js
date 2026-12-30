import { getShortName } from "../shared/names.js";
import { zoneLabels } from "../../data/match/zoneLabels.js";
import { schemes } from "../../data/match/schemes.js";
import { DRIVE_POST_MOVE_NAMES } from "../../data/match/driveConfig.js";
import { GAMBLE_MISS_WORDS } from "../../data/match/gambleConfig.js";
import { OPENNESS_BANDS } from "../../data/match/readConfig.js";

function ordinal(number) {
  return number + (number === 1 ? "st" : number === 2 ? "nd" : number === 3 ? "rd" : "th");
}

// The play-by-play: one line of text for each event of a game (see simulateGame). names is { playerId: "First Last" }.

// How open the shooter was and his chance to score it, as a sentence ("Wide open, 41%."): the true values of the shot, for the shot lines when
// the setting is on (Ola). Nothing for an event without them.
function describeShotQuality(event) {
  if (event.openFeet === undefined || event.chance === undefined) {
    return "";
  }
  const band = OPENNESS_BANDS.find(function (entry) {
    return event.openFeet < entry.maxFeet;
  });
  return " " + band.label + ", " + Math.round(100 * event.chance) + "%.";
}

const SHOT_TEXT = { three: "a three-pointer", mid: "a mid-range jumper", rim: "at the rim", post: "from the post" };

function zone(id) {
  return zoneLabels[id].toLowerCase();
}

// A missed gamble: "X goes for the steal and misses." / "X jumps the lane and misses.", and what it cost: the handler getting an edge (a half
// step, the angle or a free lane, to the side the defender left, on the ball), or the man he left getting more room (in the passing lane).
// The cost is the true state of the court, so it is left out for the team that is not the gambler's while a game is played by a human
// (hideCost): the handler's onBallIQ decides what he sees (see readOpenness and readOffset in prompts.js). An event without the sizes
// (an old game) gets the short text.
function describeGamble(event, names, hideCost, showQuality) {
  const quality = showQuality === true && event.chance !== undefined ? " Steal chance " + Math.round(100 * event.chance) + "%." : "";
  const small = event.outFeet !== undefined && event.outFeet < GAMBLE_MISS_WORDS.smallFeet;
  const big = event.outFeet !== undefined && event.outFeet >= GAMBLE_MISS_WORDS.bigFeet;
  if (event.kind === "ball") {
    const text = names[event.defenderId] + " goes for the steal and misses." + quality;
    if (event.outFeet === undefined || hideCost) {
      return text;
    }
    // The defender is shaded to one side (event.side), so the handler has the other side.
    const lane = event.side < 0 ? "right" : "left";
    return text + " " + names[event.playerId] + (small ? " has a half step on him." : big ? " has a free lane to the " + lane + "." : " has the angle to the " + lane + ".");
  }
  const text = names[event.defenderId] + " jumps the lane and misses." + quality;
  if (event.outFeet === undefined || event.manId === undefined || hideCost) {
    return text;
  }
  return text + " " + names[event.manId] + (small ? " has a little room." : big ? " is wide open." : " is open.");
}

// The text of one event, or null for an event that gets no line of its own.
// hideCost: leave out what a missed gamble cost (see describeGamble).
export function describeEvent(event, names, hideCost, showQuality) {
  const who = names[event.playerId];
  switch (event.type) {
    case "pass":
      return who + " passes to " + names[event.toId] + " (" + zone(event.to) + ").";
    case "inbound": {
      const against = event.press === "deny" || event.press === "full" ? " against the press" : "";
      if (event.option === "screen") {
        return who + " inbounds to " + names[event.toId] + " off a screen from " + names[event.screenerId] + against + ".";
      }
      if (event.option === "long") {
        return who + " throws a long pass to " + names[event.toId] + against + ".";
      }
      return who + " inbounds to " + names[event.toId] + (event.option === "quick" ? ", who pushes it up" : "") + against + ".";
    }
    case "foul": {
      const count = event.foulCount === undefined ? "" : ", his " + ordinal(event.foulCount);
      const text = {
        reach: names[event.foulerId] + " reaches in and fouls " + names[event.playerId],
        lane: names[event.foulerId] + " fouls " + names[event.playerId] + " in the passing lane",
        charge: names[event.foulerId] + " runs over " + names[event.playerId] + " for an offensive foul",
        boards: names[event.foulerId] + (event.offensive ? " commits an offensive foul against " : " fouls ") + names[event.playerId] + " on the boards",
        screen: names[event.foulerId] + " sets an illegal screen on " + names[event.playerId],
      }[event.cause];
      const hardness = { 1: " A hard foul.", 2: " A flagrant foul.", 3: " A flagrant foul, and he is ejected." }[event.level] || "";
      return text + count + "." + hardness;
    }
    case "missedFoul":
      return "Contact between " + names[event.foulerId] + " and " + names[event.playerId] + ", and no call.";
    case "injury":
      return who + (event.severity === "severe" ? " is hurt and cannot go on." : " is hurt, and is not the same for the rest of the game.");
    case "ejected":
      return who + " is ejected.";
    case "inboundFoul":
      return names[event.foulerId] + " fouls " + names[event.playerId] + " on the inbound" + (event.foulCount === undefined ? "" : ", his " + ordinal(event.foulCount)) + ".";
    case "timeout":
      return "Timeout, " + event.teamName + ({ rest: ": the five needs a rest.", regroup: ": the defense needs to regroup.", setPlay: ": the inbound is drawn up." }[event.reason] === undefined ? "." : { rest: ": the five needs a rest.", regroup: ": the defense needs to regroup.", setPlay: ": the inbound is drawn up." }[event.reason]);
    case "annoyed":
      return who + " is not happy about it.";
    case "foulOut":
      return who + " has fouled out and is livid. " + event.coachName + " is not happy either.";
    case "entry": {
      const place = event.position === "halfCourt" ? "" : " to the " + zone(event.position);
      return event.toId === null
        ? who + " brings the ball up" + place + "."
        : who + " brings it up" + place + " and passes to " + names[event.toId] + ".";
    }
    case "drive": {
      const move = DRIVE_POST_MOVE_NAMES[event.from] === undefined ? null : DRIVE_POST_MOVE_NAMES[event.from][event.side];
      let text = move !== null
        ? (event.stopped ? who + " tries a " + move + " but " + names[event.defenderId] + " holds his ground." : who + " goes to work with a " + move + " on " + names[event.defenderId] + " and gets to the rim.")
        : event.stopped
        ? who + " tries to drive from the " + zone(event.from) + " but " + names[event.defenderId] + " stops him."
        : who + " drives from the " + zone(event.from) + " to the " + zone(event.to) + (event.beaten ? ", past " + names[event.defenderId] : "") + ".";
      if (event.helperId !== undefined) {
        text += " " + names[event.helperId] + " helps";
        text += event.rotatorId !== undefined ? ", " + names[event.rotatorId] + " rotates over." : ".";
      }
      return text;
    }
    case "isolation":
      return who + " goes one-on-one against " + names[event.defenderId] + ".";
    case "offBall": {
      // Only a move that changed something gets a line (a relocation with no effect stays silent).
      if (event.silent === true) {
        return null;
      }
      const place = zone(event.to);
      if (event.kind === "screen") {
        return who + (event.cut ? " cuts to the " : " comes off a screen from " + names[event.screenerId] + " to the ") + place + (event.cut ? " off a screen from " + names[event.screenerId] : "") + ".";
      }
      return who + (event.kind === "cut" ? " cuts to the " : " moves to the ") + place + ".";
    }
    case "pickAndRoll":
      // The screener's move: "rolls to the left block", "pops to the top of the key" (a pop in place just "pops").
      const moved = event.screenerTo !== undefined && event.screenerTo !== event.screenerFrom;
      const move = event.role === undefined ? "" : (event.role === "roll" ? ", who rolls" : ", who pops") + (moved ? " to the " + zoneLabels[event.screenerTo].toLowerCase() : "");
      return who + " runs a pick and roll with " + names[event.screenerId] + move + (event.switched ? ", and the defenders switch." : ".");
    case "lowPost":
      return who + " posts up " + names[event.defenderId] + (event.doubledBy !== undefined ? ", and " + names[event.doubledBy] + " doubles him." : ".");
    case "gamble":
      return describeGamble(event, names, hideCost === true, showQuality);
    case "highPost":
      return who + " works from the high post" + (event.cutterId !== null && event.cutterId !== undefined ? ", looking for " + names[event.cutterId] : "") + ".";
    case "transition":
      return "Fast break!";
    case "shot": {
      const place = SHOT_TEXT[event.kind];
      if (event.posterized) {
        return who + " dunks over " + names[event.defenderId] + (event.assistId !== null ? " (assist " + names[event.assistId] + ")" : "") + "!";
      }
      if (event.blocked) {
        return who + " goes up " + place + ", blocked by " + names[event.blockerId] + "." + (showQuality === true ? describeShotQuality(event) : "");
      }
      let text = who + (event.made ? " scores " : " misses ") + place;
      if (event.made && event.assistId !== null) {
        text += " (assist " + names[event.assistId] + ")";
      }
      text += "." + (showQuality === true ? describeShotQuality(event) : "");
      if (event.fouled) {
        text += " Fouled by " + names[event.defenderId] + (event.foulCount === undefined ? "" : ", his " + ordinal(event.foulCount)) + ".";
      }
      return text;
    }
    case "freeThrows":
      return who + " makes " + event.made + " of " + event.attempts + " free throws.";
    case "rebound":
      return who + " gets the " + (event.offensive ? "offensive" : "defensive") + " rebound.";
    case "tip":
      return who + " wins the tip over " + names[event.loserId] + (event.toId === undefined || String(event.toId) === String(event.playerId) ? "." : " and taps it to " + names[event.toId] + ".");
    case "turnover":
      if (event.defensive === true) {
        return who + " throws the outlet pass away, and " + names[event.stealerId] + " picks it off.";
      }
      if (event.stealerId !== null) {
        const quality = showQuality === true && event.cause === "gamble" && event.chance !== undefined ? " Steal chance " + Math.round(100 * event.chance) + "%." : "";
        return who + " loses the ball, stolen by " + names[event.stealerId] + "." + quality;
      }
      if (event.cause === "foul") {
        return null;
      }
      return who + (event.cause === "inbound" ? " turns the ball over on the inbound." : " turns the ball over.");
    case "scheme":
      return "The defense changes to: " + schemes[event.schemeId].label.toLowerCase() + ".";
    case "substitution":
      return names[event.inId] + " comes in for " + names[event.outId] + (event.injured ? ", who is hurt." : event.ejected ? ", who is ejected." : event.foulOut ? ", who has fouled out." : event.capped ? ", who has played his limit." : event.foulTrouble ? ", who is in foul trouble." : ".");
    default:
      return null;
  }
}

// All lines of a game: [{ index (of the event in game.events), period, text, score, team }].
// viewerSide ("home" or "away", or left out for the whole truth): while a human plays that side, what a gamble cost is left out for him when
// the gamble was against his team (his team had the ball).
export function describeGame(game, viewerSide, showQuality) {
  const names = {};
  for (const key of ["home", "away"]) {
    for (const player of game.sides[key].roster) {
      names[player.id] = getShortName(player);
    }
  }
  const lines = [];
  game.events.forEach(function (event, index) {
    const text = describeEvent(event, names, viewerSide !== undefined && event.team === viewerSide, showQuality);
    if (text !== null) {
      lines.push({ index, period: event.period, text, score: event.score, team: event.team });
    }
  });
  return lines;
}
