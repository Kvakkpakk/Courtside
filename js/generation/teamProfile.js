import { basketballAttributeNames } from "../../data/player/playerConfig.js";
import { TEAM_LABEL_Z } from "../../data/league/teamConfig.js";

// How many of a team's best players count as its rotation.
const ROTATION_SIZE = 8;

// A player's strength: the average of his 8 best stats. A placeholder until the game defines an overall rating.
export function getPlayerStrength(player) {
  const best = basketballAttributeNames
    .map(function (name) {
      return player[name];
    })
    .sort(function (a, b) {
      return b - a;
    })
    .slice(0, 8);
  return average(best);
}

function average(numbers) {
  return numbers.reduce(function (sum, number) {
    return sum + number;
  }, 0) / numbers.length;
}

function getStandardDeviation(numbers) {
  const mean = average(numbers);
  return Math.sqrt(average(numbers.map(function (number) {
    return (number - mean) ** 2;
  })));
}

// What a team looks like right now, measured on its actual roster:
// age (average age of the rotation), strength (average strength of the rotation)
// and starGap (the best player's strength minus the average of the next four).
function measureTeam(rosterPlayers) {
  const rotation = rosterPlayers
    .map(function (player) {
      return { age: player.age, strength: getPlayerStrength(player) };
    })
    .sort(function (a, b) {
      return b.strength - a.strength;
    })
    .slice(0, ROTATION_SIZE);

  return {
    age: average(rotation.map(function (member) { return member.age; })),
    strength: average(rotation.map(function (member) { return member.strength; })),
    starGap: rotation[0].strength - average(rotation.slice(1, 5).map(function (member) { return member.strength; })),
  };
}

// Picks a label by comparing a team's value with the league's: far above the average is the high label,
// far below is the low label, and everything else is the middle one.
function pickLabel(value, allValues, labels) {
  const mean = average(allValues);
  const spread = getStandardDeviation(allValues);
  if (spread === 0) {
    return labels[1];
  }
  const z = (value - mean) / spread;
  if (z >= TEAM_LABEL_Z) {
    return labels[2];
  }
  if (z <= -TEAM_LABEL_Z) {
    return labels[0];
  }
  return labels[1];
}

// Describes every team from its actual roster, compared with the other teams, for example
// "veteran, star-led, strong". Because it reads the live roster, it is right at the start of the game
// and stays right as rosters change. Returns an object keyed by team id.
export function getTeamProfiles(teams, players) {
  const measures = teams.map(function (team) {
    const roster = players.filter(function (player) {
      return player.teamId === team.id;
    });
    return { teamId: team.id, ...measureTeam(roster) };
  });

  const ages = measures.map(function (measure) { return measure.age; });
  const strengths = measures.map(function (measure) { return measure.strength; });
  const gaps = measures.map(function (measure) { return measure.starGap; });

  const profiles = {};
  for (const measure of measures) {
    const age = pickLabel(measure.age, ages, ["young", "prime-age", "veteran"]);
    const shape = pickLabel(measure.starGap, gaps, ["deep", "balanced", "star-led"]);
    const strength = pickLabel(measure.strength, strengths, ["weak", "average", "strong"]);
    profiles[measure.teamId] = {
      age: age,
      shape: shape,
      strength: strength,
      label: age + ", " + shape + ", " + strength,
      labelNamed: "Age: " + age + " · Roster: " + shape,
      measures: measure,
    };
  }
  return profiles;
}
