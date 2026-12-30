import { zoneLabels } from "../../data/match/zoneLabels.js";
import { schemes } from "../../data/match/schemes.js";
import { OPENNESS_BANDS } from "../../data/match/readConfig.js";
import * as words from "../../data/match3/logWords.js";

// The play-by-play of match3 (LOG-01 in docs/planned/rule-inventory.md): one function per event type, each returning the line of text or null (an event with no line of its own).
// The text is made from the fields of the event, never stored in it. A type with no entry has no line (court3ReaderCheck-style tools list the types without one).
// Each function gets (event, text) where text is { name(id), zone(id), quality(event) }.

function ordinal(number) {
  return number + (number === 1 ? "st" : number === 2 ? "nd" : number === 3 ? "rd" : "th");
}

export function zoneWord(id) {
  return zoneLabels[id] === undefined ? String(id) : zoneLabels[id].toLowerCase();
}

// How open the shooter was and his chance, as a sentence ("Wide open, 41%."): the true values, shown only when the setting is on.
export function qualityWords(event) {
  if (event.openFeet === undefined || event.chance === undefined) {
    return "";
  }
  const band = OPENNESS_BANDS.find(function (entry) {
    return event.openFeet < entry.maxFeet;
  });
  return " " + band.label + ", " + Math.round(100 * event.chance) + "%.";
}

function fill(template, fouler, victim) {
  return template.replace("{fouler}", fouler).replace("{victim}", victim);
}

function foulLine(event, text) {
  const key = event.cause === "boards" && event.offensive ? "boardsOffensive" : event.cause;
  const template = words.FOUL_WORDS[key] === undefined ? words.FOUL_WORDS.shot : words.FOUL_WORDS[key];
  const count = event.personal === undefined ? "" : ", his " + ordinal(event.personal);
  return fill(template, text.name(event.actor), text.name(event.victimId)) + count + "." + (words.HARDNESS_WORDS[event.level] || "");
}

function shotLine(event, text) {
  const who = text.name(event.actor);
  if (event.blocked === true) {
    return who + "'s " + words.BLOCKED_SHOT_WORDS[event.kind] + " is blocked by " + text.name(event.blockerId) + ".";
  }
  let line = who + (event.made ? " scores " : " misses ") + words.SHOT_WORDS[event.kind];
  if (event.posterizerId !== null && event.posterizerId !== undefined) {
    line = who + " dunks on " + text.name(event.defenderId);
  }
  if (event.made && event.assistId !== null && event.assistId !== undefined) {
    line += " (assist " + text.name(event.assistId) + ")";
  }
  line += "." + (text.showQuality ? qualityWords(event) : "");
  return event.fouled ? line + " Fouled by " + text.name(event.defenderId) + "." : line;
}

function turnoverLine(event, text) {
  const who = text.name(event.actor);
  if (event.stealerId !== null && event.stealerId !== undefined) {
    return who + " loses the ball, stolen by " + text.name(event.stealerId) + ".";
  }
  const cause = event.outOfBounds === true ? "outOfBounds" : event.cause;
  return who + (words.TURNOVER_WORDS[cause] === undefined ? words.TURNOVER_WORDS.default : words.TURNOVER_WORDS[cause]);
}

function inboundLine(event, text) {
  const against = event.press === "deny" || event.press === "full" ? " against the press" : "";
  const who = text.name(event.actor);
  if (event.setPlay !== undefined) {
    return who + " inbounds to " + text.name(event.receiverId) + " off the set play" + against + ".";
  }
  if (event.option === "screen") {
    return who + " inbounds to " + text.name(event.receiverId) + " off a screen" + against + ".";
  }
  return who + " inbounds to " + text.name(event.receiverId) + (event.option === "quick" ? ", who pushes it up" : "") + against + ".";
}

function advanceLine(event, text) {
  const who = text.name(event.actor);
  if (event.how === "bringUp") {
    return who + " brings the ball up.";
  }
  return event.how === "break" ? who + " leads the break." : null;
}

function offBallLine(event, text) {
  const who = text.name(event.actor);
  const place = zoneWord(event.toZone);
  if (event.kind === "offScreen") {
    return who + " comes off a screen from " + text.name(event.screenerId) + " to the " + place + (event.switched ? ", and the defenders switch." : ".");
  }
  return who + " cuts to the " + place + ".";
}

function screenLine(event, text) {
  const who = text.name(event.handlerId);
  const move = event.role === undefined ? "" : (event.role === "roll" ? ", who rolls" : ", who pops") + (event.screenerTo !== undefined && event.screenerTo !== event.screenerFrom ? " to the " + zoneWord(event.screenerTo) : "");
  return who + " runs a pick and roll with " + text.name(event.actor) + move + (event.coverage === "switch" ? ", and the defenders switch." : ".");
}

function driveLine(event, text) {
  const who = text.name(event.actor);
  let line = event.stopped ? who + " tries to drive " + event.side + " but is stopped." : who + " drives " + event.side + ".";
  if (event.helperId !== undefined && event.helperId !== null) {
    line += " " + text.name(event.helperId) + " helps.";
  }
  return line;
}

function lowPostLine(event, text) {
  const who = text.name(event.actor);
  const double = event.doubledBy !== undefined ? ", and " + text.name(event.doubledBy) + " doubles him." : ".";
  return who + (event.result === "backDown" ? " backs down " : " posts up ") + text.name(event.defenderId) + double;
}

function substitutionLine(event, text) {
  const reason = words.SUBSTITUTION_WORDS[event.reason];
  return text.name(event.inId) + " comes in for " + text.name(event.outId) + (reason === undefined ? "." : reason);
}

export const LINE_TABLE = {
  periodStart: function (event) {
    return "Start of " + event.periodName + ".";
  },
  periodEnd: function (event) {
    return "End of " + event.periodName + ".";
  },
  possessionStart: null,
  possessionEnd: null,
  tip: function (event, text) {
    return text.name(event.actor) + " wins the tip over " + text.name(event.loserId) + (event.toId === event.actor ? "." : " and taps it to " + text.name(event.toId) + ".");
  },
  advance: advanceLine,
  inbound: inboundLine,
  pass: function (event, text) {
    return event.completed ? text.name(event.actor) + (event.lob === true ? " lobs it to " : " passes to ") + text.name(event.receiverId) + "." : null;
  },
  catch: null,
  deny: function (event, text) {
    return text.name(event.actor) + " denies " + text.name(event.manId) + " the ball.";
  },
  gamble: function (event, text) {
    return event.stole ? null : text.name(event.actor) + (event.cause === "ball" ? " goes for the steal and misses." : " jumps the lane and misses.");
  },
  offBall: offBallLine,
  screen: screenLine,
  roll: null,
  drive: driveLine,
  isolation: function (event, text) {
    return text.name(event.actor) + " goes one-on-one against " + text.name(event.defenderId) + ".";
  },
  stepback: function (event, text) {
    return text.name(event.actor) + " steps back on " + text.name(event.defenderId) + ".";
  },
  lowPost: lowPostLine,
  highPost: function (event, text) {
    return text.name(event.actor) + " works from the high post.";
  },
  handoff: function (event, text) {
    return text.name(event.actor) + " hands off to " + text.name(event.receiverId) + (event.switched ? ", and the defenders switch." : ".");
  },
  wait: null,
  shot: shotLine,
  freeThrowSetup: null,
  freeThrows: function (event, text) {
    return text.name(event.actor) + " makes " + event.made + " of " + event.attempts + " free throws.";
  },
  boardRun: null,
  rebound: function (event, text) {
    return text.name(event.actor) + " gets the " + (event.offensive ? "offensive" : "defensive") + " rebound.";
  },
  turnover: turnoverLine,
  foul: foulLine,
  missedFoul: function (event, text) {
    return "Contact between " + text.name(event.actor) + " and " + text.name(event.victimId) + ", and no call.";
  },
  injury: function (event, text) {
    return text.name(event.actor) + (words.INJURY_WORDS[event.severity] === undefined ? words.INJURY_WORDS.default : words.INJURY_WORDS[event.severity]);
  },
  foulOut: function (event, text) {
    return text.name(event.actor) + " has fouled out.";
  },
  ejected: function (event, text) {
    return text.name(event.actor) + " is ejected.";
  },
  setting: function (event, text) {
    return text.name(event.actor) + ": " + words.SETTING_WORDS[event.name][event.step + 2] + ".";
  },
  annoyed: function (event, text) {
    return text.name(event.actor) + " is not happy about it.";
  },
  timeout: function (event, text) {
    return "Timeout, " + text.teamName(event.side) + (words.TIMEOUT_WORDS[event.reason] === undefined ? "." : words.TIMEOUT_WORDS[event.reason]);
  },
  scheme: function (event) {
    return schemes[event.to] === undefined ? null : "The defense changes to: " + schemes[event.to].label.toLowerCase() + ".";
  },
  substitution: substitutionLine,
  stays: function (event, text) {
    return text.name(event.actor) + ": " + (words.STAYS_WORDS[event.reason] || "stays in.");
  },
  technical: function (event) {
    return words.TECHNICAL_WORDS[event.cause] || "Technical foul.";
  },
};
