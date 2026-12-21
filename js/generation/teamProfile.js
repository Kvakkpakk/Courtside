import { AGE_LABEL_YEARS, SHAPE_LABEL_POWER, STRENGTH_LABEL_POINTS } from "../../data/league/teamConfig.js";

// Describes a team from its dials, for example "Veteran, star-led, strong".
export function getTeamProfile(team) {
  let age = "prime-age";
  if (team.ageLean >= AGE_LABEL_YEARS) {
    age = "veteran";
  } else if (team.ageLean <= -AGE_LABEL_YEARS) {
    age = "young";
  }

  let shape = "balanced";
  if (team.starPower >= SHAPE_LABEL_POWER) {
    shape = "star-led";
  } else if (team.starPower <= -SHAPE_LABEL_POWER) {
    shape = "deep";
  }

  let strength = "average";
  if (team.strength >= STRENGTH_LABEL_POINTS) {
    strength = "strong";
  } else if (team.strength <= -STRENGTH_LABEL_POINTS) {
    strength = "weak";
  }

  return { age: age, shape: shape, strength: strength, label: age + ", " + shape + ", " + strength };
}
