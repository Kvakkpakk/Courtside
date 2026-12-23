import { createName } from "./nameGenerator.js";
import { randomBellAround } from "../shared/utils.js";
import {
  COACH_AGE_AVERAGE,
  COACH_AGE_SPREAD,
  COACH_MIN_AGE,
  COACH_MAX_AGE,
  COACH_FORMER_PLAYER_SHARE,
  COACH_STATS,
  COACH_RATING_AVERAGE,
  COACH_RATING_SPREAD,
  COACH_MIN_RATING,
  COACH_MAX_RATING,
  COACH_REPUTATION_AVERAGE,
  COACH_REPUTATION_SPREAD,
  COACH_MIN_REPUTATION,
  COACH_MAX_REPUTATION,
} from "../../data/league/coachGenerationConfig.js";

// Creates a coach: a person (the id is from the same counter as the players', so a person keeps one identity if he changes role), with a
// name, an age, the five coach stats, a reputation and the "former player" tag. teamId is the team he coaches (null for none).
export function createCoach(id, teamId) {
  const names = createName();
  const coach = {
    id: id,
    firstName: names.firstName,
    lastName: names.lastName,
    region: names.region,
    age: randomBellAround(COACH_AGE_AVERAGE, COACH_AGE_SPREAD, COACH_MIN_AGE, COACH_MAX_AGE),
    formerPlayer: Math.random() < COACH_FORMER_PLAYER_SHARE,
    reputation: randomBellAround(COACH_REPUTATION_AVERAGE, COACH_REPUTATION_SPREAD, COACH_MIN_REPUTATION, COACH_MAX_REPUTATION),
    teamId: teamId,
  };
  for (const stat of COACH_STATS) {
    coach[stat.name] = randomBellAround(COACH_RATING_AVERAGE, COACH_RATING_SPREAD, COACH_MIN_RATING, COACH_MAX_RATING);
  }
  return coach;
}
