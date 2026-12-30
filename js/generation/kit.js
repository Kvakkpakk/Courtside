import { KIT_PRIMARY_COLORS, KIT_TRIM_COLORS, KIT_LIGHT_COLORS, KIT_MIN_DIFFERENCE, KIT_MIN_TRIM_DIFFERENCE } from "../../data/player/kitConfig.js";
import { PATTERN_PARTS } from "../shared/avatarBody.js";
import { hashText, createSeededRandom } from "../shared/seeded.js";

// The kits of a team: a home kit and an away kit that share the team's pattern. They are made from the team's identity, not from Math.random,
// so a team always has the same kits and old saves get them too. A team can later carry its own kits in team.kits.

function toLab(hex) {
  const channels = [1, 3, 5].map(function (i) {
    const value = parseInt(hex.slice(i, i + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4);
  });
  const x = (0.4124 * channels[0] + 0.3576 * channels[1] + 0.1805 * channels[2]) / 0.95047;
  const y = 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  const z = (0.0193 * channels[0] + 0.1192 * channels[1] + 0.9505 * channels[2]) / 1.08883;
  const f = function (t) {
    return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  };
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}

// How different two colors look, as the distance between them in Lab color space (about 2.3 is just noticeable, 40 is clearly different).
export function colorDifference(hexA, hexB) {
  const a = toLab(hexA);
  const b = toLab(hexB);
  return Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);
}

function numberColorFor(jersey) {
  return toLab(jersey)[0] > 62 ? "#1d1d1d" : "#ffffff";
}

function pick(random, list) {
  return list[Math.floor(random() * list.length)];
}

// A trim color that stands out from the jersey (and is not the same as avoid).
function pickTrim(random, jersey) {
  const options = KIT_TRIM_COLORS.filter(function (color) {
    return colorDifference(color, jersey) >= KIT_MIN_TRIM_DIFFERENCE;
  });
  return pick(random, options.length > 0 ? options : KIT_TRIM_COLORS);
}

export function createKits(team) {
  const random = createSeededRandom(hashText("kit|" + team.id + "|" + team.name));
  const primary = pick(random, KIT_PRIMARY_COLORS);
  const pattern = pick(random, Object.keys(PATTERN_PARTS));
  const trim = pickTrim(random, primary);
  const light = pick(random, KIT_LIGHT_COLORS);
  const awayTrim = colorDifference(primary, light) >= KIT_MIN_TRIM_DIFFERENCE ? primary : pickTrim(random, light);
  const homeShorts = random() < 0.5 ? primary : trim;
  const awayShorts = random() < 0.6 ? primary : awayTrim;
  return {
    home: { jersey: primary, shorts: homeShorts, trim: trim, pattern: pattern, numberColor: numberColorFor(primary) },
    away: { jersey: light, shorts: awayShorts, trim: awayTrim, pattern: pattern, numberColor: numberColorFor(light) },
  };
}

export function getKits(team) {
  return team.kits === undefined ? createKits(team) : team.kits;
}

// The kits worn in a match. The home team wears its home kit and the away team its away kit; if the two jerseys look too much alike, the away
// team switches kit first, then the home team, and if nothing is different enough the most different pair is used.
export function chooseMatchKits(homeTeam, awayTeam) {
  const homeKits = getKits(homeTeam);
  const awayKits = getKits(awayTeam);
  const homeChoices = [homeKits.home, homeKits.away];
  const awayChoices = [awayKits.away, awayKits.home];
  let best = null;
  let bestDifference = -1;
  for (const home of homeChoices) {
    for (const away of awayChoices) {
      const difference = colorDifference(home.jersey, away.jersey);
      if (difference >= KIT_MIN_DIFFERENCE) {
        return { home: home, away: away };
      }
      if (difference > bestDifference) {
        best = { home: home, away: away };
        bestDifference = difference;
      }
    }
  }
  return best;
}

// The kits of a new team, made from the two team colors. The home kit is in the first color with the second as trim; the away kit is light
// (white, or the second color when that is light) with the first color as trim. The pattern is picked from the team's identity, not Math.random.
export function createKitsFromColors(identity, primary, secondary) {
  const random = createSeededRandom(hashText("kit|" + identity.name));
  const pattern = pick(random, Object.keys(PATTERN_PARTS));
  const trim = secondary.hex;
  const light = secondary.light ? secondary.hex : "#ffffff";
  const awayTrim = colorDifference(primary.hex, light) >= KIT_MIN_TRIM_DIFFERENCE ? primary.hex : pickTrim(random, light);
  const homeShorts = random() < 0.5 ? primary.hex : trim;
  const awayShorts = random() < 0.6 ? primary.hex : awayTrim;
  return {
    home: { jersey: primary.hex, shorts: homeShorts, trim: trim, pattern: pattern, numberColor: numberColorFor(primary.hex) },
    away: { jersey: light, shorts: awayShorts, trim: awayTrim, pattern: pattern, numberColor: numberColorFor(light) },
  };
}

// The warm-up top the bench players wear (31 Dec, Ola): the team's colours swapped, the trim colour as the jersey and the jersey colour as the trim, without the pattern.
export function getWarmupKit(kit) {
  return { ...kit, jersey: kit.trim, trim: kit.jersey, pattern: "solid", numberColor: numberColorFor(kit.trim) };
}
