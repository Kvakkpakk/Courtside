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

// The two moves of the post shot a man in the low-post session chooses between (plays/postSession.js): the shooter's own stat, and the stats of the defender that stop it, as weights
// that add up to 1. Without a move (no session) the post shot is the mix of `shotStats.post` against postDefense.
export const postMoves = {
  hook: { shooter: { hook: 1 }, defender: { rimProtection: 0.6, postDefense: 0.4 } },
  fadeaway: { shooter: { fadeaway: 1 }, defender: { rimProtection: 0.3, perimeterDefense: 0.4, postDefense: 0.3 } },
};

export const shotPoints = { three: 3, mid: 2, rim: 2, post: 2 };

// The chance to make a shot with a stat at the lowest rating (25) and the highest (99), with no defender
// and no other effect. The chance moves in a straight line between them.
export const shotChanceRange = {
  // three: set against the NBA bands (docs/planned/nba-check.md).
  three: { atMinRating: 0.23, atMaxRating: 0.52 },
  // mid: with three, the base of the mix of shots against the rim.
  mid: { atMinRating: 0.37, atMaxRating: 0.63 },
  // rim: set against the NBA restricted area, about 62-66% (docs/planned/rewrite-log.md).
  rim: { atMinRating: 0.47, atMaxRating: 0.85 },
  post: { atMinRating: 0.46, atMaxRating: 0.74 },
};

// The three by where it is taken. Offsets in chance, by the zone the shooter stands in;
// they add to a three's chance, with the corner specialist card on top. Centred so the overall three-point % stays where it was: wings and tops are most threes.
export const THREE_ZONE_OFFSET = { cornerLeft: 0, cornerRight: 0, wingLeft: -0.01, wingRight: -0.01, top: -0.01 };

// How open the shooter is. The defender's distance in feet, from 0 (on him) to OPEN_DISTANCE_FEET (open).
// A contested shot loses CONTEST_PENALTY, a fully open one gains OPEN_BONUS, in a straight line between.
export const OPEN_DISTANCE_FEET = 6;
// A contest costs a three more than any two-point shot, so a three is the shot a defender hurts most.
export const CONTEST_PENALTY = { three: 0.11, mid: 0.06, rim: 0.1, post: 0.07 };
export const OPEN_BONUS = { three: 0.01, mid: 0.03, rim: 0.03, post: 0.02 };

// The defender's quality. Each rating point above or below DEFENDER_REFERENCE_RATING changes the shooter's chance
// by this much, scaled by how contested the shot is. Three and mid use perimeterDefense, rim uses rimProtection and post uses postDefense.
// defensiveIQ is a smaller extra on top.
export const DEFENDER_REFERENCE_RATING = 60;
export const DEFENDER_CHANCE_PER_RATING = 0.0014;
// onBallIQ is decision making only: it has no effect on the chance of a shot. This is the reference rating for the pick and the drive read.
export const ON_BALL_IQ_REFERENCE_RATING = 60;

// Rim protection. The best rimProtection among defenders standing within RIM_PROTECT_RADIUS_FEET of the rim
// lowers the chance of a rim or post shot, up to RIM_PROTECT_MAX at the top rating. An empty paint (a stretch big
// pulled his defender out) means no protection.
export const RIM_PROTECT_RADIUS_FEET = 9;
export const RIM_PROTECT_MAX = 0.1;
// Every defender within the radius also crowds the rim: each one lowers the chance of a rim or post shot by this much.
export const RIM_CROWD_PENALTY = 0.012;

// Finishing through contact. On a rim shot (layup, dunk) the shooter's strength scales what contact costs him: the contest
// penalty and the rim protection (the protector's effect and the crowd in the paint). The scale is 1 at STRENGTH_CONTACT_REFERENCE,
// goes down by STRENGTH_CONTACT_PER_RATING for each point above it (a strong finisher barely loses anything) and up for each point
// below, and stays between the minimum and the maximum. An open shot is the same for everyone. Players without strength are 1.
export const STRENGTH_CONTACT_REFERENCE = 55;
export const STRENGTH_CONTACT_PER_RATING = 0.012;
export const STRENGTH_CONTACT_MIN = 0.3;
export const STRENGTH_CONTACT_MAX = 1.4;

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
  // scaleBy "contest": the bonus counts in proportion to how contested the shot is (a contested shooter loses less to a defender).
  contestedShooter: { kinds: ["three", "mid"], bonus: 0.06, needs: [], scaleBy: "contest" },
  transitionRunner: { kinds: ["rim", "mid", "three"], bonus: 0.05, needs: ["transition"] },
  cornerSpecialist: { kinds: ["three"], bonus: 0.02, needs: ["caught"], zones: ["cornerLeft", "cornerRight"] },
  // The cards added in the thin places of the offence. Foul magnet works through the contact roll (foulCalls.js), not as a shot bonus.
  midrangeAssassin: { kinds: ["mid"], bonus: 0.05, needs: [] },
  lobFinisher: { kinds: ["rim"], bonus: 0.07, needs: ["caught"] },
  // The passer cards: a flat bonus on the shot of the man who caught HIS pass (situation.passer).
  // The dimer on every caught shot, the transition passer on the caught shot of a break.
  dimer: { kinds: ["three", "mid", "rim", "post"], bonus: 0.03, needs: ["caught"] },
  transitionPasser: { kinds: ["three", "mid", "rim", "post"], bonus: 0.03, needs: ["caught", "transition"] },
};
// transitionRunner works in a transition possession (situation.transition). screener is used by the pick and roll below.

// Passing. The chance a pass is completed is PASS_BASE_CHANCE, minus PASS_DIFFICULTY_PENALTY for each point of
// difficulty (see passDifficulty.js), plus PASS_CHANCE_PER_RATING for each point of the passer's passing above the reference.
// A pass that is not completed is a turnover.
export const PASS_BASE_CHANCE = 0.965;
export const PASS_DIFFICULTY_PENALTY = 0.025;
export const PASS_REFERENCE_RATING = 60;
export const PASS_CHANCE_PER_RATING = 0.0007;
// A pull-up (a shot off the dribble, not after a catch) loses this much chance at offTheDribble 25, nothing at 99.
// A pull-up mid-range shot is easier to hit than a pull-up three. Rim and post shots have no pull-up penalty.
export const PULL_UP_PENALTY = { three: 0.06, mid: 0.02 };
// Free throw chance, from the shooter's average of threePoint and midRange.
// The NBA shoots about 78% from the line.
export const FREE_THROW_CHANCE = { atMinRating: 0.61, atMaxRating: 0.95 };

// Size in a rebound. A player's rebounding rating is his rebounding stat, with REBOUND_SIZE_SHARE of it replaced by his size:
// the average of his height rating and his strength. A player without those values uses the stat alone.
export const REBOUND_SIZE_SHARE = 0.25;
// The size part: height, wingspan, strength and vertical as ratings, with these weights.
export const REBOUND_SIZE_WEIGHTS = { height: 0.25, wingspan: 0.25, strength: 0.25, vertical: 0.25 };
// Reading where the ball comes off: this share of an offensive rebounding rating is his off-ball IQ.
export const REBOUND_OFFENSIVE_IQ_SHARE = 0.15;
// Reach for the ball, in three rings: the close radius is what he gets to standing where he is (height and wingspan, with his leap),
// quickness decides how far he gets beyond that with a step, and speed how far he gets when the ball is further away still.
// Closeness is 1 inside the close radius, then falls off exponentially: with a decay length from his quickness over the next
// REBOUND_STEP_ZONE_FEET, and with a decay length from his speed beyond that. A decay length is the base length grown by
// REBOUND_*_PER_RATING for each rating point above REBOUND_REACH_REFERENCE_RATING (longer length: falls off slower).
export const REBOUND_REACH_REFERENCE_RATING = 55;
export const REBOUND_CLOSE_RADIUS_BASE_FEET = 1.5;
export const REBOUND_CLOSE_RADIUS_TERMS = { height: 0.015, wingspan: 0.015, vertical: 0.006 };
export const REBOUND_STEP_ZONE_FEET = 6;
export const REBOUND_STEP_DECAY_FEET = 8;
export const REBOUND_STEP_DECAY_PER_QUICKNESS_RATING = 0.012;
export const REBOUND_FAR_DECAY_FEET = 8;
export const REBOUND_FAR_DECAY_PER_SPEED_RATING = 0.012;
// Boxing out with his head: a defender's defensive IQ above the reference counts as feet of position gained (so the box-out
// holds when he is not fully ahead), and makes the loss he causes bigger.
export const REBOUND_BOX_OUT_IQ_REFERENCE_RATING = 55;
export const REBOUND_BOX_OUT_FEET_PER_DEFENSIVE_IQ = 0.04;
export const REBOUND_BOX_OUT_PER_DEFENSIVE_IQ = 0.004;

// A missed shot is a contest between all ten players (see js/match3/rebound/). Each player gets a weight:
//   his rebounding rating (offensiveRebounding on offense, defensiveRebounding on defense, with size blended in, see above)
//   as a share of 100, to the power REBOUND_RATING_POWER, times how close he is to where the ball comes down.
// Closeness is 1 inside his close radius and then falls off with the distance, by his quickness and then his speed (see REBOUND_CLOSE_RADIUS_BASE_FEET).
// The ball comes down at a random spot in the half circle around the rim that faces the court, and the radius of that half circle
// (REBOUND_LANDING_RADIUS_FEET) depends on the kind of shot: a long shot bounces farther. Every spot in it is equally likely.
export const REBOUND_RATING_POWER = 4;
export const REBOUND_LANDING_RADIUS_FEET = { rim: 5, post: 6, mid: 12, three: 20 };
// Boxed out: an offensive player whose defender stands between him and the rim loses up to REBOUND_BOX_OUT_MAX of his weight
// (the full amount when the defender is REBOUND_BOX_OUT_FULL_FEET closer to the rim). Each point of the defender's strength above
// his own adds REBOUND_BOX_OUT_PER_STRENGTH to that loss (and a weaker defender loses some of it). Without strength, it is the plain amount.
export const REBOUND_BOX_OUT_MAX = 0.5;
export const REBOUND_BOX_OUT_FULL_FEET = 6;
export const REBOUND_BOX_OUT_PER_STRENGTH = 0.01;

// The offensive rebound is a gamble. Each offensive player chooses to crash the boards or to retreat. A player who retreats keeps
// REBOUND_RETREAT_FACTOR of his rebound weight, and when the other team gets the rebound he is back on defense (his position is moved
// REBOUND_RETREAT_BACK_FEET toward the basket he defends, which the transition reads), and the break he allows is priced by the race (reboundCalls.js getLateSeconds:
// seconds he would be later to the basket than the man he guards, times BREAK_LATE_POINTS_PER_SECOND in breakConfig.js). He crashes when the offensive rebound he adds (worth
// REBOUND_PUTBACK_VALUE_POINTS) is worth more than that. He sees the difference with noise that shrinks with his defensiveIQ (what is at risk is the defense). First guesses.
export const REBOUND_RETREAT_FACTOR = 0.15;
export const REBOUND_RETREAT_BACK_FEET = 30;
export const REBOUND_PUTBACK_VALUE_POINTS = 1;
export const REBOUND_BREAK_VALUE_POINTS = 0.3;
export const REBOUND_CRASH_NOISE_BASE = 0.02;
export const REBOUND_CRASH_NOISE_PER_IQ = 0.0006;
export const REBOUND_CRASH_NOISE_MIN = 0.002;
export const REBOUND_CRASH_IQ_REFERENCE_RATING = 55;
// The offense's weights are multiplied by this before the board is drawn (one draw over all ten men within reach, no side roll and no clamp). Not tuned to a target; the NBA's offensive share is about 0.22 to 0.28.
export const REBOUND_OFFENSE_MULTIPLIER = 0.36;
// The auto-picker. It scores every option by expected points and picks with a softmax, so a slightly worse option is
// still chosen sometimes. A higher temperature means more random choices.
export const PICK_TEMPERATURE = 0.12;
// On-ball IQ: the handler's onBallIQ sets how well he picks. His temperature is PICK_TEMPERATURE times
// exp(-(onBallIQ - ON_BALL_IQ_REFERENCE_RATING) * PICK_TEMPERATURE_PER_ON_BALL_IQ), kept between the min and max factor. A high onBallIQ
// takes the best option nearly every time, a low one often takes a worse one (a bad shot, a missed pass).
export const PICK_TEMPERATURE_PER_ON_BALL_IQ = 0.02;
export const PICK_TEMPERATURE_MIN_FACTOR = 0.3;
export const PICK_TEMPERATURE_MAX_FACTOR = 3;
// Each pass is worth this much of the shot it leads to (a pass takes time and can be lost).
export const PASS_VALUE_FACTOR = 0.97;

// Steals. A defender's hands (on the dribble) or passingLanes (on a pass) rating makes the offense's turnovers more or less likely: his factor is 1 at STEAL_REFERENCE_RATING,
// STEAL_FACTOR_PER_RATING more for each point above it (less below), kept between the min and max.
// Hands multiply the handler's chance of losing the ball on a dribble action (his own defender). Passing lanes multiply the chance a
// pass is not completed (the better of the passer's defender and the receiver's defender).
export const STEAL_REFERENCE_RATING = 55;
export const STEAL_FACTOR_PER_RATING = 0.012;
// Blocks (a shot at the rim should be blocked more often than other shots). A defender within BLOCK_REACH_FEET (by kind of shot, longest at the rim) of the shooter
// can block the shot (the reach is longest at the rim, where a defender comes over from the paint): his chance is BLOCK_CHANCE (by kind of shot) when he is right on the shooter, fading to nothing at the reach,
// times his block rating over BLOCK_REFERENCE_RATING (between the min and max factor). All defenders in reach count, a helper too.
// A blocked shot is a miss with no foul, and the rebound is contested as usual. First guesses, to tune in the harness.
export const BLOCK_CHANCE = { three: 0.012, mid: 0.04, post: 0.07, rim: 0.15 };
export const BLOCK_REACH_FEET = { three: 4, mid: 4, post: 4, rim: 8 };
export const BLOCK_REFERENCE_RATING = 55;
export const BLOCK_MIN_FACTOR = 0.3;
export const BLOCK_MAX_FACTOR = 2;
// A defender's block rating for a block (vertical combines with block and height, and wingspan is another size): the block stat
// mixed with his vertical leap, his height and his wingspan as ratings. The weights add up to 1.
export const BLOCK_STAT_WEIGHTS = { block: 0.55, vertical: 0.2, height: 0.1, wingspan: 0.15 };

// A turnover is credited as a steal to a defender (the better his steal factor, the likelier it is him) with this chance.
// The rest are plain mistakes: a bad pass, a travel, a lost handle.
export const TURNOVER_STEAL_SHARE = 0.55;

// Transition (a fast break): see transitionConfig.js.

// A posterizer is flavor for now (no effect on the numbers): a made rim shot by a player with at least POSTERIZER_MIN_DUNK dunk
// with a defender within POSTERIZER_MAX_DISTANCE_FEET of him. The log says he dunked over that defender. ("Y dunks on Z".)
export const POSTERIZER_MIN_DUNK = 75;
export const POSTERIZER_MAX_DISTANCE_FEET = 3;

// How much the coach wants the team to crash the offensive boards, the other side of limiting the opponent's transitions. The
// setting scales how much a player values the offensive rebound he adds against the fast break he allows: "all" sends everyone,
// "more" and "less" lean one way, "normal" leaves it to the players, "getBack" keeps almost everyone back (a player still crashes when it is clearly worth it, like
// a switching "lastResort"). First guesses.
export const CRASHING_LEVELS = { all: Infinity, more: 2.5, normal: 1, less: 0.4, getBack: 0.1 };
export const DEFAULT_CRASHING = "normal";

// The other side of the same gamble (pushing the transition is the opposite lever): a defender can leak out to run instead of going
// for the defensive rebound. A leaker keeps REBOUND_LEAK_FACTOR of his rebound weight and, when his team gets the rebound, is
// REBOUND_LEAK_AHEAD_FEET farther up the court in the position record the transition reads, and the chance of a transition grows
// (TRANSITION_AFTER_DEFENSIVE_REBOUND_PER_LEAKER in gameConfig.js). The coach's pushing setting scales how much the fast break is worth
// to the defender against the rebound he gives up: "allOut" sends everyone, "more" and "less" lean one way, "normal" leaves it to the
// players, "boxOut" keeps almost everyone on the boards (a player still leaks when it is clearly worth it). First guesses.
export const REBOUND_LEAK_FACTOR = 0.15;
export const REBOUND_LEAK_AHEAD_FEET = 20;
export const PUSHING_LEVELS = { allOut: Infinity, more: 2.5, normal: 1, less: 0.4, boxOut: 0.1 };
export const DEFAULT_PUSHING = "normal";

// The outlet pass. A leaker only helps if the player who gets the rebound can pass him the ball. The chance of that is
// OUTLET_BASE_CHANCE, plus OUTLET_CHANCE_PER_RATING for each point of the rebounder's passing above PASS_REFERENCE_RATING, minus
// OUTLET_PENALTY_PER_CRASHER for each offensive player who crashed (the more players around the rebounder, the harder it is to
// get the ball out). If the outlet fails the break is gone (the team just sets up). A leaker's break is worth this chance.
export const OUTLET_BASE_CHANCE = 0.9;
export const OUTLET_CHANCE_PER_RATING = 0.006;
export const OUTLET_PENALTY_PER_CRASHER = 0.04;
export const OUTLET_MIN_CHANCE = 0.2;
export const OUTLET_MAX_CHANCE = 0.98;
// A failed outlet is a turnover (picked off, the offense has the ball again with the short clock) with this chance; otherwise the
// rebounder just holds the ball. A leaker's decision counts the cost of that turnover in points.
export const OUTLET_TURNOVER_SHARE = 0.25;
export const OUTLET_TURNOVER_COST_POINTS = 0.3;

// Wingspan (it should count for interceptions, contests, on-ball steals, finishing and the tip-off). Wingspan in cm against
// WINGSPAN_REFERENCE_CM (about the average of the league).
export const WINGSPAN_REFERENCE_CM = 206;
// A defender with long arms contests from further away: his distance to the shooter counts this many feet shorter per centimetre of wingspan above the reference (longer than the reference: shorter distance; shorter: further).
export const WINGSPAN_CONTEST_FEET_PER_CM = 0.03;
// The shooter's own reach in the contest: his height plus this many cm, the average extra length of a wingspan (about 6 cm). The contest distance moves by
// (defender's wingspan - shooter's reach) feet per cm above, so two players of average build give 0 and the effect is relative, not absolute.
export const SHOOTER_REACH_EXTRA_CM = 6;
