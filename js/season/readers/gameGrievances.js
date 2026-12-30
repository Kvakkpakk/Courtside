import { GRIEVANCE_WEIGHTS } from "../../../data/match/moraleConfig.js";

// The season layer's reader of a match3 result's grievances (GAME-17, layer 5): "victimId>sourceId" -> weight. A foul by its true level on the victim (not a flop), a
// teammate's turnover (every other man in the offence's lineup, from the possession's matchup record). Being posterized: a made rim shot with a `posterizerId` (plays of 29 Dec).
export function readGrievances(result) {
  const grievances = {};
  const grieve = function (victimId, sourceId, weight) {
    const key = victimId + ">" + sourceId;
    grievances[key] = (grievances[key] || 0) + weight;
  };
  let offence = [];
  for (const event of result.log.events) {
    if (event.type === "possessionStart") {
      offence = Object.keys(event.matchup).map(Number);
    } else if (event.type === "shot" && event.posterizerId !== null && event.posterizerId !== undefined) {
      grieve(event.defenderId, event.posterizerId, GRIEVANCE_WEIGHTS.posterized);
    } else if (event.type === "foul" && !event.flopped && event.trueLevel > 0 && !event.offensive) {
      grieve(event.victimId, event.actor, GRIEVANCE_WEIGHTS.foulByLevel[event.trueLevel]);
    } else if (event.type === "turnover" && event.actor !== null) {
      for (const mate of offence) {
        if (mate !== event.actor) {
          grieve(mate, event.actor, GRIEVANCE_WEIGHTS.teammateTurnover);
        }
      }
    }
  }
  return grievances;
}
