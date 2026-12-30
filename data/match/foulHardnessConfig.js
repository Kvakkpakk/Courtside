// How hard a foul is, who fouls, and what the referee misses (Ola, 24 Dec). First guesses, to tune. The code is js/match3/rules/foulCalls.js.
//
// Two stats on a player (not part of his value): foulProneness (how often he fouls: 50 is the league's usual rate) and roughness (how often his fouls are hard).
// A player can foul often and softly, or rarely and hard. They are generated a little against each other (physical.js), so both extremes exist.
// A foul has a level: 0 ordinary, 1 hard, 2 flagrant, 3 flagrant and ejected. The level costs the fouled player energy and can hurt him.
export const FOUL_LEVELS = [
  { id: "ordinary", label: "Foul", drain: 0, extraFreeThrows: 0, keepsBall: false, ejects: false, injury: 0 },
  { id: "hard", label: "Hard foul", drain: 3, extraFreeThrows: 0, keepsBall: false, ejects: false, injury: 0.03 },
  { id: "flagrant", label: "Flagrant foul", drain: 6, extraFreeThrows: 1, keepsBall: true, ejects: false, injury: 0.1 },
  { id: "ejection", label: "Flagrant foul, ejected", drain: 9, extraFreeThrows: 1, keepsBall: true, ejects: true, injury: 0.2 },
];
// The chance a foul is hard at roughness 50; flagrant is this share of the hard ones, and an ejection this share of the flagrant ones. Scaled by roughness / 50 (squared, so a rough player stands out).
export const HARD_CHANCE = 0.055;
export const FLAGRANT_SHARE = 0.05;
export const EJECTION_SHARE = 0.1;

// How often a player makes contact: his proneness (0.5 at 0 up to 1.5 at 100) times how his defensive skills fit the situation (1.3 at skill 0, 0.7 at 100).
export const CONTACT_PRONENESS_RANGE = [0.5, 1.5];
export const CONTACT_SKILL_RANGE = [1.3, 0.7];
// The skills (stat weights) that keep a defender clean, by the kind of foul. Defensive IQ is in all of them.
export const CAUSE_SKILLS = {
  rim: { rimProtection: 0.4, defensiveIQ: 0.6 },
  mid: { perimeterDefense: 0.4, defensiveIQ: 0.6 },
  three: { perimeterDefense: 0.4, defensiveIQ: 0.6 },
  post: { postDefense: 0.4, defensiveIQ: 0.6 },
  reach: { hands: 0.4, defensiveIQ: 0.6 },
  lane: { passingLanes: 0.3, defensiveIQ: 0.7 },
  // 30 Dec (Ola: B): a defender chasing a cutter holds or bumps him when his feet are slow.
  hold: { lateralQuickness: 0.5, defensiveIQ: 0.5 },
  boards: { defensiveRebounding: 0.4, defensiveIQ: 0.6 },
  screen: { strength: 0.3, offBallIQ: 0.7 },
  charge: { onBallIQ: 0.5, ballHandling: 0.5 },
};

// The referee misses a contact: MISS_BASE, plus MISS_PER_POINT for every point the defender's skill for the situation is above the referee's IQ (his rule IQ and
// his position IQ), and the other way round. A strict referee (strictness above 50) misses less. A missed foul has no call and the play goes on.
export const MISS_BASE = 0.1;
export const MISS_PER_POINT = 0.004;
export const MISS_MIN = 0.01;
export const MISS_MAX = 0.4;
export const STRICTNESS_SHARE = 0.4;

// Injury (in the game only; no season-long injuries). The chance from the level (FOUL_LEVELS.injury) is multiplied by (1 + this per point of stamina below
// 60, up to the cap) and by the physical resilience factor. An injured player's physical ratings (athletic stats) fall for the rest of the game; a severe one leaves.
export const INJURY_STAMINA_PER_POINT = 0.02;
export const INJURY_STAMINA_MAX_FACTOR = 2;
export const INJURY_SEVERE_SHARE = 0.3;
export const INJURY_STAT_LOSS = { minor: 0.1, severe: 0.25 };

// Resilience (0 to 100, 50 usual) turns a drop into a smaller or bigger one: factor 1.5 at 0, 1 at 50, 0.5 at 100. Physical resilience counters tiredness
// in athletic and skill stats and injuries; mental resilience counters tiredness in IQ stats, being dunked on (shaken) and going cold.
export function getResilienceFactor(resilience) {
  return 1.5 - (resilience === undefined ? 50 : resilience) / 100;
}

// Drawing fouls (Ola): foulDrawing raises the chance of contact on his shots (0.75 at 0 up to 1.25 at 100). Flopping: when there was no contact the player can still sell it,
// FLOP_CHANCE times his flopping / 50 (a usual player 50) on a shot at the rim or a mid-range jumper; the referee is fooled with a chance from the flopper's flopping against
// the referee's IQ. A fooled referee calls a foul that was not one (the event says so, for the boards).
export const DRAW_RANGE = [0.75, 1.25];
export const FLOP_CHANCE = 0.04;
export const FLOP_KINDS = ["rim", "mid", "post"];
export const FOOLED_BASE = 0.35;
export const FOOLED_PER_POINT = 0.006;
// The referee can also see the wrong level: a hard foul looks like a lighter one. Chance from the defender's skill for the situation against the referee's IQ.
export const LEVEL_DOWN_BASE = 0.2;
export const LEVEL_DOWN_PER_POINT = 0.004;
// A player who is hurt leaves the game when one of these physical ratings falls below the floor after the loss; otherwise he stays and the coach judges him as any player
// (the best players may play on with a bad injury).
export const INJURY_LEAVE_FLOOR = 32;
export const INJURY_PHYSICAL_STATS = ["strength", "speed", "lateralQuickness", "vertical"];
// The foul magnet card: the contact chance on his shots is this share higher.
export const FOUL_MAGNET_BONUS = 0.2;

// The foul floor (a league rule, data/league/ruleConfig.js): 0 every foul is called; 1 incidental contact is play on (an ordinary foul of a cause below); 2 hard and flagrant only;
// 3 flagrant only. Contact on a shooter, a drive or a rebound is never incidental.
export const INCIDENTAL_CAUSES = ["reach", "screen"];
