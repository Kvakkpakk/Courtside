import { zoneLabels } from "../../data/match/zoneLabels.js";
import { schemes } from "../../data/match/schemes.js";
import { DRIVE_POST_MOVE_NAMES } from "../../data/match/driveConfig.js";

// The play-by-play: one line of text for each event of a game (see simulateGame). names is { playerId: "First Last" }.

const SHOT_TEXT = { three: "a three-pointer", mid: "a mid-range jumper", rim: "at the rim", post: "from the post" };

function zone(id) {
  return zoneLabels[id].toLowerCase();
}

// The text of one event, or null for an event that gets no line of its own.
export function describeEvent(event, names) {
  const who = names[event.playerId];
  switch (event.type) {
    case "pass":
      return who + " passes to " + names[event.toId] + " (" + zone(event.to) + ").";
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
    case "pickAndRoll":
      return who + " runs a pick and roll with " + names[event.screenerId] + (event.switched ? ", and the defenders switch." : ".");
    case "lowPost":
      return who + " posts up " + names[event.defenderId] + (event.doubledBy !== undefined ? ", and " + names[event.doubledBy] + " doubles him." : ".");
    case "gamble":
      return event.kind === "ball" ? names[event.defenderId] + " gambles for the ball and misses." : names[event.defenderId] + " jumps the passing lane and misses.";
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
        return who + " goes up " + place + ", blocked by " + names[event.blockerId] + ".";
      }
      let text = who + (event.made ? " scores " : " misses ") + place;
      if (event.made && event.assistId !== null) {
        text += " (assist " + names[event.assistId] + ")";
      }
      text += ".";
      if (event.fouled) {
        text += " Fouled by " + names[event.defenderId] + ".";
      }
      return text;
    }
    case "freeThrows":
      return who + " makes " + event.made + " of " + event.attempts + " free throws.";
    case "rebound":
      return who + " gets the " + (event.offensive ? "offensive" : "defensive") + " rebound.";
    case "turnover":
      if (event.defensive === true) {
        return who + " throws the outlet pass away, and " + names[event.stealerId] + " picks it off.";
      }
      return event.stealerId !== null ? who + " loses the ball, stolen by " + names[event.stealerId] + "." : who + " turns the ball over.";
    case "scheme":
      return "The defense changes to: " + schemes[event.schemeId].label.toLowerCase() + ".";
    case "substitution":
      return names[event.inId] + " comes in for " + names[event.outId] + ".";
    default:
      return null;
  }
}

// All lines of a game: [{ index (of the event in game.events), period, text, score, team }].
export function describeGame(game) {
  const names = {};
  for (const key of ["home", "away"]) {
    for (const player of game.sides[key].roster) {
      names[player.id] = player.firstName + " " + player.lastName;
    }
  }
  const lines = [];
  game.events.forEach(function (event, index) {
    const text = describeEvent(event, names);
    if (text !== null) {
      lines.push({ index, period: event.period, text, score: event.score, team: event.team });
    }
  });
  return lines;
}
