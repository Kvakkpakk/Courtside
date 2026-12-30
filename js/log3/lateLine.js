import { COURT_LENGTH_FEET, RIM_FROM_BASELINE_FEET } from "../../data/match3/courtGeometryConfig.js";
import { CAUSE_WORDS } from "./causeWords.js";
import { LATE_LINE_RIM_FEET, LATE_LINE_GAP_FEET } from "../../data/match3/lateDefenderLineConfig.js";

// The late-defender line (Ola, 29 Dec): once a possession at its first advance (bring-up or break), when a man near the rim has a defender far from him.
// The wording is the cause the engine wrote for that defender on the advance event (event.because; CAUSE_WORDS), "X is still getting back to Y" when there is none (a break). The line belongs to the advance event. Returns { index, text } for each possession that has one; `text.name(id)` gives a short name.
function getWorstGap(event, frame, possession) {
  const rimX = possession.team === "home" ? COURT_LENGTH_FEET - RIM_FROM_BASELINE_FEET : RIM_FROM_BASELINE_FEET;
  let worst = null;
  for (const man of frame.players) {
    const defenderId = possession.matchup[man.id];
    const defender = defenderId === undefined ? undefined : frame.players.find(function (player) { return player.id === defenderId; });
    if (defender === undefined) {
      continue;
    }
    const toRim = Math.hypot(man.x - rimX, man.y);
    const gap = Math.hypot(defender.x - man.x, defender.y - man.y);
    if (toRim <= LATE_LINE_RIM_FEET && gap >= LATE_LINE_GAP_FEET && (worst === null || gap > worst.gap)) {
      worst = { manId: man.id, defenderId, gap };
    }
  }
  return worst;
}

export function getLateLines(log, text) {
  const frames = new Map(log.frames.map(function (frame) { return [frame.id, frame]; }));
  const lines = [];
  let possession = null;
  let done = true;
  log.events.forEach(function (event, index) {
    if (event.type === "possessionStart") {
      possession = event;
      done = event.matchup === undefined;
    }
    if (done || event.type !== "advance" || (event.how !== "bringUp" && event.how !== "break") || frames.get(event.frameId) === undefined) {
      return;
    }
    done = true;
    const worst = getWorstGap(event, frames.get(event.frameId), possession);
    if (worst !== null) {
      const because = (event.because || []).find(function (reason) { return reason.defenderId === worst.defenderId && reason.manId === worst.manId; });
      lines.push({ index, text: CAUSE_WORDS[because === undefined ? "start" : because.cause](because === undefined ? { manId: worst.manId, defenderId: worst.defenderId } : because, text) });
    }
  });
  return lines;
}
