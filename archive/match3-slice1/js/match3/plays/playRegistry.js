// The plays registry (decided 25 Dec). An action type is one file exporting { id, requires, options, resolve, moves, events }; a new play is a file plus a line in
// js/match3/plays/allPlays.js. The registry checks the shape on registration, so a half-written play fails when the game starts, not when the play is first drawn.
//   requires(context)       -> true when the play is available to this handler in this situation
//   options(context)        -> [{ id (stable, like "drive:left"), value (expected points), cost (units), detail }]
//   resolve(context, optionId, helpers) -> the outcome, written as events through helpers.events and moved through helpers.floor
//   moves(result)           -> the declared moves for the court
//   events                  -> the event types the play may write (checked against the schema)
const REQUIRED = ["id", "requires", "options", "resolve", "moves", "events"];
const plays = new Map();

export function registerPlay(play) {
  for (const key of REQUIRED) {
    if (play[key] === undefined) {
      throw new Error("Play " + (play.id || "?") + " has no " + key);
    }
  }
  if (plays.has(play.id)) {
    throw new Error("Play " + play.id + " is registered twice");
  }
  plays.set(play.id, play);
}

export function getPlay(id) {
  const play = plays.get(id);
  if (play === undefined) {
    throw new Error("Unknown play: " + id);
  }
  return play;
}

export function getPlays() {
  return [...plays.values()];
}

export function getAvailablePlays(context) {
  return getPlays().filter(function (play) {
    return play.requires(context);
  });
}
