import {
  TEAM_COLORS,
  TEAM_MIN_PRIMARY_DIFFERENCE,
  TEAM_PRIMARY_RELAX,
  TEAM_MIN_SECONDARY_DIFFERENCE,
  TEAM_COLOR_NAME_CHANCE,
  TEAM_NICKNAME_PRIMARY_WEIGHT,
  TEAM_NICKNAME_GROUPS,
  PLACE_STARTS,
  PLACE_ENDINGS,
  PLACE_PATTERNS,
  PLACE_NAMES,
  TEAM_REGIONS,
  TEAM_FIXED_CITIES,
  PLACE_KIND_CHANCES,
} from "../../data/league/teamIdentityConfig.js";
import { colorDifference, createKitsFromColors } from "./kit.js";

// The identity of each team in a new league: a place, a nickname and two colors, plus kits made from the colors.
// Every save draws its own. The random function is a parameter so a test can seed it.

function pickWeighted(random, items, weightOf) {
  let total = 0;
  for (const item of items) {
    total += weightOf(item);
  }
  let roll = random() * total;
  for (const item of items) {
    roll -= weightOf(item);
    if (roll <= 0) {
      return item;
    }
  }
  return items[items.length - 1];
}

function takeOut(list, item) {
  const index = list.indexOf(item);
  if (index >= 0) {
    list.splice(index, 1);
  }
}

// The primary colors of the league: weighted by how common a color is, and kept apart from each other so the teams can be told apart.
function pickPrimaries(random, count) {
  const chosen = [];
  let minimum = TEAM_MIN_PRIMARY_DIFFERENCE;
  while (chosen.length < count) {
    const options = TEAM_COLORS.filter(function (color) {
      return !color.light && !chosen.includes(color) && chosen.every(function (other) {
        return colorDifference(color.hex, other.hex) >= minimum;
      });
    });
    if (options.length === 0) {
      // Out of colors that stand apart: relax the distance, and when it is gone allow repeats.
      minimum = Math.max(0, minimum - TEAM_PRIMARY_RELAX);
      if (minimum === 0 && TEAM_COLORS.every(function (color) { return color.light || chosen.includes(color); })) {
        chosen.push(pickWeighted(random, TEAM_COLORS.filter(function (color) { return !color.light; }), function (color) { return color.weight; }));
      }
      continue;
    }
    chosen.push(pickWeighted(random, options, function (color) { return color.weight; }));
  }
  return chosen;
}

function pickSecondary(random, primary) {
  const options = TEAM_COLORS.filter(function (color) {
    return color !== primary && colorDifference(color.hex, primary.hex) >= TEAM_MIN_SECONDARY_DIFFERENCE;
  });
  return pickWeighted(random, options, function (color) { return color.weight; });
}

// Every nickname with the color families it fits (a nickname in several groups fits all of them).
const NICKNAME_FAMILIES = new Map();
for (const family of Object.keys(TEAM_NICKNAME_GROUPS)) {
  for (const nickname of TEAM_NICKNAME_GROUPS[family]) {
    if (!NICKNAME_FAMILIES.has(nickname)) {
      NICKNAME_FAMILIES.set(nickname, new Set());
    }
    NICKNAME_FAMILIES.get(nickname).add(family);
  }
}
const NICKNAMES = Array.from(NICKNAME_FAMILIES.keys());

// A nickname of a color word and a noun with the same first letter ("Purple Panthers"), for one of the team's colors. Null when none fits.
function pickColorNickname(random, primary, secondary, used) {
  const colors = random() < 0.7 ? [primary, secondary] : [secondary, primary];
  for (const color of colors) {
    const letter = color.word[0].toLowerCase();
    const options = NICKNAMES.filter(function (noun) {
      return noun[0].toLowerCase() === letter && noun.endsWith("s") && !noun.includes(" ") && !noun.toLowerCase().startsWith(color.word.toLowerCase().slice(0, 4)) && !used.has(color.word + " " + noun);
    });
    if (options.length > 0) {
      return color.word + " " + options[Math.floor(random() * options.length)];
    }
  }
  return null;
}

// A nickname that fits the colors: the ones tied to the first color's family count most, then the ones tied to the second's.
function pickNickname(random, primary, secondary, used) {
  if (random() < TEAM_COLOR_NAME_CHANCE) {
    const colorNickname = pickColorNickname(random, primary, secondary, used);
    if (colorNickname !== null) {
      return colorNickname;
    }
  }
  let options = NICKNAMES.filter(function (nickname) {
    const families = NICKNAME_FAMILIES.get(nickname);
    return !used.has(nickname) && (families.has(primary.family) || families.has(secondary.family));
  });
  if (options.length === 0) {
    options = NICKNAMES.filter(function (nickname) {
      return !used.has(nickname);
    });
  }
  return pickWeighted(random, options, function (nickname) {
    return NICKNAME_FAMILIES.get(nickname).has(primary.family) ? TEAM_NICKNAME_PRIMARY_WEIGHT : 1;
  });
}

function pickOne(random, list) {
  return list[Math.floor(random() * list.length)];
}

// A place: a start and an ending ("Ironvale"), a pattern ("Port Calder", "Alder Falls"), a region or a written out city. No place is used twice in a league.
function pickPlace(random, used) {
  for (let attempt = 0; attempt < 50; attempt++) {
    let roll = random();
    let place;
    if ((roll -= PLACE_KIND_CHANCES.compound) < 0) {
      place = pickOne(random, PLACE_STARTS) + pickOne(random, PLACE_ENDINGS);
    } else if ((roll -= PLACE_KIND_CHANCES.pattern) < 0) {
      const base = random() < 0.5 ? pickOne(random, PLACE_NAMES) : pickOne(random, PLACE_STARTS);
      place = pickOne(random, PLACE_PATTERNS).replace("%", base);
    } else if ((roll -= PLACE_KIND_CHANCES.region) < 0) {
      place = pickOne(random, TEAM_REGIONS);
    } else {
      place = pickOne(random, TEAM_FIXED_CITIES);
    }
    if (!used.has(place)) {
      used.add(place);
      return place;
    }
  }
  return "Place " + used.size;
}

export function createTeamIdentities(count, random = Math.random) {
  const primaries = pickPrimaries(random, count);
  const usedPlaces = new Set();
  const usedNicknames = new Set();
  const identities = [];
  for (const primary of primaries) {
    const secondary = pickSecondary(random, primary);
    const nickname = pickNickname(random, primary, secondary, usedNicknames);
    usedNicknames.add(nickname);
    const city = pickPlace(random, usedPlaces);
    const identity = {
      city: city,
      nickname: nickname,
      name: city + " " + nickname,
      colors: { primary: primary.id, secondary: secondary.id },
    };
    identity.kits = createKitsFromColors(identity, primary, secondary);
    identities.push(identity);
  }
  // Teams that were picked in color order should not end up in color order in the league.
  for (let i = identities.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [identities[i], identities[j]] = [identities[j], identities[i]];
  }
  return identities;
}
