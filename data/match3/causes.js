// The reasons the engine can write on an event (`event.because`, an array of { cause, ...fields }), so the play by play can say why something happened and who did well (Ola, 29 Dec).
// One row per cause: where it is written and the fields it carries. Adding one: a row here, the engine writes it where it decides (js/match3/events/because.js `makeBecause`), a wording row
// in js/log3/causeWords.js. tools/logTableCheck.mjs fails when a cause has no wording row or a wording row has no cause.
export const CAUSES = Object.freeze({
  // A defender is late to his stance at the bring-up (flow/lateCause.js), by the cause in the name:
  pace: { on: "advance", fields: ["manId", "defenderId", "zone"], about: "the defender is slower than his man and ran the same seconds: the man outran him" },
  surprise: { on: "advance", fields: ["manId", "defenderId", "zone"], about: "the defender lost the ball to a steal and started late (STEAL_REACTION_SECONDS); without that he would have got there" },
  start: { on: "advance", fields: ["manId", "defenderId", "zone"], about: "late without either: he was too far from his stance when the ball turned" },
});
