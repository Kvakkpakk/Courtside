import { zoneWord } from "./lineTable.js";

// The sentence for each cause (data/match3/causes.js) in the play by play: who did well or who slipped, as a coach wants to read it (Ola, 29 Dec). `text.name(id)` gives a short name.
// One row per cause; tools/logTableCheck.mjs fails when a cause has no row or a row has no cause.
export const CAUSE_WORDS = {
  pace: function (because, text) {
    return text.name(because.manId) + " outruns " + text.name(because.defenderId) + " to the " + zoneWord(because.zone) + ".";
  },
  surprise: function (because, text) {
    return text.name(because.defenderId) + " is caught napping after the steal, and " + text.name(because.manId) + " gets to the " + zoneWord(because.zone) + " first.";
  },
  start: function (because, text) {
    return text.name(because.defenderId) + " is still getting back to " + text.name(because.manId) + ".";
  },
};
