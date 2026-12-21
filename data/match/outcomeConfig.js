// The numbers behind what happens in a possession. Everything here is a first guess, to be tuned in the
// simulation harness (tools/simulate.js) against the targets in docs/planned/match.md.
//
// A shot has a kind. The kind decides which stats it uses, what it is worth and how it is contested:
//   three: threePoint, 3 points.   mid: midRange, 2 points.
//   rim: layup and dunk, 2 points.   post: hook and fadeaway, 2 points.

// How the shot rating is built from the stats, as weights that add up to 1.
export const shotStats = {
  three: { threePoint: 1 },
  mid: { midRange: 1 },
  rim: { layup: 0.6, dunk: 0.4 },
  post: { hook: 0.6, fadeaway: 0.4 },
};

export const shotPoints = { three: 3, mid: 2, rim: 2, post: 2 };

// The chance to make a shot with a stat at the lowest rating (25) and the highest (99), with no defender
// and no other effect. The chance moves in a straight line between them.
export const shotChanceRange = {
  three: { atMinRating: 0.2, atMaxRating: 0.47 },
  mid: { atMinRating: 0.32, atMaxRating: 0.58 },
  rim: { atMinRating: 0.42, atMaxRating: 0.8 },
  post: { atMinRating: 0.4, atMaxRating: 0.68 },
};

// How open the shooter is. The defender's distance in feet, from 0 (on him) to OPEN_DISTANCE_FEET (open).
// A contested shot loses CONTEST_PENALTY, a fully open one gains OPEN_BONUS, in a straight line between.
export const OPEN_DISTANCE_FEET = 6;
export const CONTEST_PENALTY = { three: 0.07, mid: 0.07, rim: 0.12, post: 0.08 };
export const OPEN_BONUS = { three: 0.04, mid: 0.03, rim: 0.03, post: 0.02 };

// The defender's quality. Each rating point above or below DEFENDER_REFERENCE_RATING changes the shooter's chance
// by this much, scaled by how contested the shot is. Three and mid use perimeterDefense, rim and post use interiorDefense.
// defensiveIQ is a smaller extra on top.
export const DEFENDER_REFERENCE_RATING = 60;
export const DEFENDER_CHANCE_PER_RATING = 0.0014;
export const DEFENSIVE_IQ_CHANCE_PER_RATING = 0.0005;

// A better shotIQ than the reference gives a better chance on every shot, a worse one a worse chance.
export const SHOT_IQ_REFERENCE_RATING = 60;
export const SHOT_IQ_CHANCE_PER_RATING = 0.0006;

// Rim protection. The best interiorDefense among defenders standing within RIM_PROTECT_RADIUS_FEET of the rim
// lowers the chance of a rim or post shot, up to RIM_PROTECT_MAX at the top rating. An empty paint (a stretch big
// pulled his defender out) means no protection.
export const RIM_PROTECT_RADIUS_FEET = 9;
export const RIM_PROTECT_MAX = 0.1;
// Every defender within the radius also crowds the rim: each one lowers the chance of a rim or post shot by this much.
export const RIM_CROWD_PENALTY = 0.012;

// Finishing through contact. On a rim shot (layup, dunk) the shooter's strength scales what contact costs him: the contest
// penalty and the rim protection (the protector's effect and the crowd in the paint). The scale is 1 at STRENGTH_CONTACT_REFERENCE,
// goes down by STRENGTH_CONTACT_PER_RATING for each point above it (a strong finisher barely loses anything) and up for each point
// below, and stays between the minimum and the maximum. An open shot is the same for everyone. Players without strength (old saves) are 1.
export const STRENGTH_CONTACT_REFERENCE = 55;
export const STRENGTH_CONTACT_PER_RATING = 0.012;
export const STRENGTH_CONTACT_MIN = 0.3;
export const STRENGTH_CONTACT_MAX = 1.4;

// A shot taken when the clock is almost out is harder.
export const LATE_CLOCK_PENALTY = 0.05;

// Cards in the loadout. A passive card gives a bonus on a matching shot, up to the amount at the card's top fit.
// when: "caught" the shooter has just received a pass. "afterPickAndRoll" it came out of a pick and roll.
export const passiveBonuses = {
  spotUp: { kinds: ["three"], bonus: 0.05, needs: ["caught"] },
  offScreenShooter: { kinds: ["three", "mid"], bonus: 0.04, needs: ["caught"] },
  popper: { kinds: ["three", "mid"], bonus: 0.04, needs: ["caught", "afterPickAndRoll"] },
  cutter: { kinds: ["rim"], bonus: 0.08, needs: ["caught"] },
  roller: { kinds: ["rim"], bonus: 0.1, needs: ["caught", "afterPickAndRoll"] },
  // zones: the bonus only counts for a shot from one of these zones. Corner threes are about 3 points better than
  // other threes in the real data (38.6% against 35.2%), so this card is worth about as much as that gap at its top fit.
  cornerSpecialist: { kinds: ["three"], bonus: 0.04, needs: ["caught"], zones: ["cornerLeft", "cornerRight"] },
};
// transitionRunner has no effect yet, there is no transition. screener is used by the pick and roll below.

// On-ball cards. Each gives the ball handler separation from his defender, in feet.
// The size is the card's feet at the top of its stat mix, scaled by the mix minus the defender's perimeterDefense (isolation,
// pick and roll) or interiorDefense (low post). Separation never goes below 0 feet.
export const ISOLATION = { maxFeet: 5, turnoverChance: 0.06 };
// navigationReference and navigationFeetPerRating: the screen takes the handler's defender off him by the feet above. His screenNavigation
// above the reference takes navigationFeetPerRating feet off for each point (below it, adds feet).
export const PICK_AND_ROLL = { maxFeet: 5, rollerFeet: 4, turnoverChance: 0.055, screenerBonusFeet: 1.5, navigationReference: 55, navigationFeetPerRating: 0.08 };
export const LOW_POST = { maxFeet: 4, turnoverChance: 0.05 };
// The high post card. The hub gives himself separation like the low post, but less (a face-up from the high post is a mid-range
// shot). Or he finds the best cutter on his team: the cutter gets cutterFeet at the top of his card fit, and a cut ends in a rim shot.
export const HIGH_POST = { maxFeet: 3.5, turnoverChance: 0.035, cutterFeet: 3.5 };

// Lateral quickness on a drive: the handler's lateral quickness minus his defender's gives this many feet of separation per point
// of difference (it can be negative, separation never goes below 0). It applies to these on-ball cards.
export const SEPARATION_PER_LATERAL_QUICKNESS_DIFFERENCE = 0.03;
export const LATERAL_QUICKNESS_SEPARATION_CARDS = ["isolation", "pickAndRoll"];

// Passing. The chance a pass is completed is PASS_BASE_CHANCE, minus PASS_DIFFICULTY_PENALTY for each point of
// difficulty (see passDifficulty.js), plus PASS_CHANCE_PER_RATING for each point of the passer's passing above the reference.
// A pass that is not completed is a turnover.
export const PASS_BASE_CHANCE = 0.965;
export const PASS_DIFFICULTY_PENALTY = 0.025;
export const PASS_REFERENCE_RATING = 60;
export const PASS_CHANCE_PER_RATING = 0.0007;
export const PASS_MIN_CHANCE = 0.6;
export const PASS_MAX_CHANCE = 0.995;

// Fouls. The chance of a shooting foul by kind, when the shot is open. A contested shot is multiplied by up to CONTEST_FOUL_MULTIPLIER.
// A foul gives free throws (2, or 3 on a three-point shot, or 1 if the shot went in).
export const FOUL_CHANCE = { three: 0.03, mid: 0.06, rim: 0.17, post: 0.13 };
export const CONTEST_FOUL_MULTIPLIER = 1.6;

// Free throw chance, from the shooter's average of threePoint and midRange.
export const FREE_THROW_CHANCE = { atMinRating: 0.55, atMaxRating: 0.92 };

// Size in a rebound. A player's rebounding rating is his rebounding stat, with REBOUND_SIZE_SHARE of it replaced by his size:
// the average of his height rating and his strength. A player without those values (old save) uses the stat alone.
export const REBOUND_SIZE_SHARE = 0.25;

// A missed shot is a contest between all ten players (see js/match/rebound.js). Each player gets a weight:
//   his rebounding rating (offensiveRebounding on offense, defensiveRebounding on defense, with size blended in, see above)
//   as a share of 100, to the power REBOUND_RATING_POWER, times how close he is to where the ball comes down.
// Closeness is exp(-distance in feet / reach), where reach is REBOUND_REACH_FEET, bigger for a faster player
// (REBOUND_REACH_PER_SPEED_RATING per speed point above SPEED_REFERENCE_RATING in defenseConfig.js).
// The ball comes down at a random spot in the half circle around the rim that faces the court, and the radius of that half circle
// (REBOUND_LANDING_RADIUS_FEET) depends on the kind of shot: a long shot bounces farther. Every spot in it is equally likely.
export const REBOUND_RATING_POWER = 4;
export const REBOUND_REACH_FEET = 8;
export const REBOUND_REACH_PER_SPEED_RATING = 0.01;
export const REBOUND_LANDING_RADIUS_FEET = { rim: 5, post: 6, mid: 12, three: 20 };
// Boxed out: an offensive player whose defender stands between him and the rim loses up to REBOUND_BOX_OUT_MAX of his weight
// (the full amount when the defender is REBOUND_BOX_OUT_FULL_FEET closer to the rim). Each point of the defender's strength above
// his own adds REBOUND_BOX_OUT_PER_STRENGTH to that loss (and a weaker defender loses some of it). Without strength, it is the plain amount.
export const REBOUND_BOX_OUT_MAX = 0.5;
export const REBOUND_BOX_OUT_FULL_FEET = 6;
export const REBOUND_BOX_OUT_PER_STRENGTH = 0.01;
// The offense's weights are multiplied by this before the share is taken. It is tuned so that an average offense gets
// about OFFENSIVE_REBOUND_TARGET of the misses (real NBA about 0.22 to 0.28).
export const REBOUND_OFFENSE_MULTIPLIER = 0.36;
export const OFFENSIVE_REBOUND_TARGET = 0.26;
// The chance of an offensive rebound never goes outside these.
export const OFFENSIVE_REBOUND_MIN = 0.1;
export const OFFENSIVE_REBOUND_MAX = 0.5;
// After an offensive rebound the shot clock is partly reset: this many actions are left.
export const ACTIONS_AFTER_OFFENSIVE_REBOUND = 3;

// The auto-picker. It scores every option by expected points and picks with a softmax, so a slightly worse option is
// still chosen sometimes. A higher temperature means more random choices.
export const PICK_TEMPERATURE = 0.12;
// Each pass is worth this much of the shot it leads to (a pass takes time and can be lost).
export const PASS_VALUE_FACTOR = 0.97;

// How many actions (a pass, a card, a shot) fit in one possession. The last one has to be a shot.
export const ACTIONS_PER_POSSESSION = 7;
