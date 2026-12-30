// What court3 does with each event type of the engine (the schema check of court-model-v3-schema.md). "frame": the event has a frame, so the picture at its time comes from
// the record (its `moves` and `ball` legs are drawn between the frames). "mark": no picture of its own, it takes the court time of the frame before it (the log line shows
// then). "walk": the picture is made by the reader (substitution walks, period set-down). A type missing here fails tools/court3ReaderCheck.mjs, so a new engine event
// is never silently left out of the court.
export const COURT_EVENT_READERS = Object.freeze({
  periodStart: "walk", periodEnd: "mark", tip: "frame", possessionStart: "frame", possessionEnd: "mark",
  advance: "frame", inbound: "frame", gamble: "frame", pass: "frame", catch: "frame", deny: "frame", offBall: "frame", handoff: "frame", screen: "frame", roll: "frame",
  drive: "frame", stepback: "frame", isolation: "frame", lowPost: "frame", highPost: "frame", wait: "frame", shot: "frame", boardRun: "frame", rebound: "frame",
  turnover: "frame", foul: "mark", missedFoul: "mark", freeThrowSetup: "frame", freeThrows: "frame",
  timeout: "mark", substitution: "walk", injury: "mark", foulOut: "mark", stays: "mark", technical: "mark", annoyed: "mark", scheme: "mark",
});
