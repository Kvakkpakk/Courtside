import { SHOT_POINTS } from "../plays/shotOdds.js";

// The box score of a game, derived from its events only (GAME-14: one path, no second count). `sides` = { home: [player ids], away: [player ids] }. A defensive rebound belongs to
// the rebounder's own team (his side, not the side of the possession); a turnover counts for the man who lost it and a steal for the man who took the ball. Blocks, fouls and
// plus-minus come when their events exist.
function emptyLine() {
  return { points: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, assists: 0, units: 0, plusMinus: 0, ftm: 0, fta: 0, fouls: 0, oreb: 0, dreb: 0, steals: 0, blocks: 0, turnovers: 0 };
}

export function buildBox(events, sides) {
  const players = {};
  const sideOf = {};
  const teams = { home: { possessions: 0, ...emptyLine() }, away: { possessions: 0, ...emptyLine() } };
  for (const side of ["home", "away"]) {
    for (const id of sides[side]) {
      players[id] = emptyLine();
      sideOf[id] = side;
    }
  }
  const credit = function (id, key, amount) {
    players[id][key] += amount;
    teams[sideOf[id]][key] += amount;
  };
  // Plus-minus: the score margin change over a possession, for every man on the floor at its end (the lineup changes only between possessions).
  let before = { home: 0, away: 0 };
  for (const event of events) {
    if (event.type === "possessionStart") {
      teams[event.team].possessions += 1;
    } else if (event.type === "shot") {
      // A shot fouled and missed is not an attempt (the NBA's rule: the free throws replace it); a fouled shot that goes in is both.
      const attempt = !(event.fouled === true && event.made !== true);
      const three = SHOT_POINTS[event.kind] === 3;
      if (attempt) {
        credit(event.actor, "fga", 1);
        if (three) { credit(event.actor, "tpa", 1); }
      }
      if (event.blocked === true) { credit(event.blockerId, "blocks", 1); }
      if (event.made) {
        credit(event.actor, "fgm", 1);
        credit(event.actor, "points", event.points);
        if (three) { credit(event.actor, "tpm", 1); }
        if (event.assistId !== null && event.assistId !== undefined) { credit(event.assistId, "assists", 1); }
      }
    } else if (event.type === "possessionEnd") {
      for (const id of event.onFloor) {
        players[id].units += event.units;
        players[id].plusMinus += (event.score[sideOf[id]] - before[sideOf[id]]) - (event.score[sideOf[id] === "home" ? "away" : "home"] - before[sideOf[id] === "home" ? "away" : "home"]);
      }
      before = { home: event.score.home, away: event.score.away };
    } else if (event.type === "freeThrows") {
      credit(event.actor, "fta", event.attempts);
      credit(event.actor, "ftm", event.made);
      credit(event.actor, "points", event.made);
    } else if (event.type === "foul") {
      credit(event.actor, "fouls", 1);
    } else if (event.type === "rebound") {
      credit(event.actor, event.offensive ? "oreb" : "dreb", 1);
    } else if (event.type === "turnover") {
      credit(event.actor, "turnovers", 1);
      if (event.stealerId !== null && event.stealerId !== undefined) { credit(event.stealerId, "steals", 1); }
    }
  }
  return { players, teams };
}
