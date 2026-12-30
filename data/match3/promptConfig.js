// Which decisions of the engine a human can answer (docs/planned/engine-interface.md, "Prompts"). The kinds are listed by decision (core/decideDoor.js: each roll name has a kind, what the page shows it as). A human controls one side in one of two modes: "lock" (one player: only the decisions of that man) or "team" (every man of the side, within the kinds
// the mode asks). The engine's own pick is the default answer to every prompt.

// The kinds asked in each mode. The rebound call is asked only of a locked man (Ola, 24 Dec: never in whole-team defence).
export const PROMPT_KINDS_BY_MODE = Object.freeze({
  lock: ["pick", "offBall", "screener", "inbound", "deny", "gamble", "coverage", "help", "rebound", "stance", "double"],
  team: ["pick", "screener", "inbound", "deny", "gamble", "coverage", "help", "double", "coach"],
});
