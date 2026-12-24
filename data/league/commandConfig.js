// The chain of command (Ola, 24 Dec): owner → GM → coach → players. Each level is in charge of the one below, can promise anything to anyone, and can be
// obeyed, argued with or gone around. First guesses; the code is js/league/command.js.

// How willing a GM is to trade a player: his own level for that player. Index = distance from "would always trade".
export const WILLINGNESS = ["always", "often", "sometimes", "rarely", "never"];

// An order against his level costs the one who obeys morale: HIT_PER_LEVEL for every level above what he would do himself (an order to trade a player he would
// "sometimes" trade, when he would "never" is two levels), reduced by his coachability (a fully coachable man takes COACHABLE_RELIEF less).
export const HIT_PER_LEVEL = 6;
export const COACHABLE_RELIEF = 0.6;
// The relationship between the two also takes a hit per level.
export const RELATION_HIT_PER_LEVEL = 5;
// Obeying an order the person agrees with (levels 0) is free. If the owner backs down after the GM argues, nobody pays.

// The GM argues against an order: his chance to change the owner's mind is his negotiation against the owner's, shifted by relationship and by how many levels away the order is.
export const ARGUE_BASE = 0.35;
export const ARGUE_PER_LEVEL = 0.1;

// Promises. A promise is { id, fromId, toId, kind, terms, year, state }. States: "open", "kept", "broken".
// kinds: minutes (a player gets at least a role or minutes), contract, role, trade (not to be traded), money, ambition. Anyone can promise anything.
export const PROMISE_KINDS = ["minutes", "contract", "role", "keepPlayer", "money", "ambition"];
// How set a person is to keep one: his loyalty, plus the relationship to the one who asked (the owner telling the coach), plus his coachability if the one who asked is above him.
export const KEEP_LOYALTY_WEIGHT = 0.6;
export const KEEP_RELATION_WEIGHT = 0.25;
export const KEEP_COACHABILITY_WEIGHT = 0.15;
// Breaking a promise: the promiser takes this much morale, the person promised and the relationship take more; both fall further if the promised one counted on it.
export const BREAK_MORALE_HIT = 14;
export const BREAK_RELATION_HIT = 25;
export const KEPT_RELATION_GAIN = 6;
// A person goes across the order line (to the GM or owner) when his relationship to the one in between is below this, or a promise to him was broken.
export const GO_AROUND_RELATION = -25;

// A coach trying to keep a minutes promise adds this many points per possession (times how set he is to keep it, 0 to 1) to the worth of the promised player in
// his substitutions (data/match/staminaConfig.js SUB_POINTS_PER_STRENGTH: 0.0016 points is one strength point), so the player stays on or comes in sooner.
export const MINUTE_BOOST_POINTS = 0.008;
// A minutes promise is kept when the season average is at least the promised minutes minus this.
export const MINUTES_SLACK = 1;
// A player with this rank or worse on his team (by value, 1 is the best) is underperforming for the minutes he was given; the promiser may then break it.
export const UNDERPERFORM_RANK = 7;
// Not kept and not broken at the end of a season: the relationship to the person promised drops by this, and the promise stays open for this many seasons.
export const UNKEPT_RELATION_HIT = 4;
export const PROMISE_LIFETIME_YEARS = 2;

// Bonds (Ola, 24 Dec): loyalty is a bar between two people who stay together. It fills each season they are together and get on, and never past the person's own
// loyalty trait (a man with 40 loyalty can never fill it above 40). A person can hold only a few loyalty bars (LOYALTY_SLOTS) and, as the reverse, a few grudges
// against people he does not like (a grudge fills while the relationship is bad and its limit is the opposite of loyalty). A new bond past the limit pushes out the weakest.
// A person's slots: BASE_SLOTS plus one per SLOT_STEP points of the trait (loyalty for loyalty bars, 100 minus loyalty for grudges).
export const BASE_SLOTS = 1;
export const SLOT_STEP = 35;
export const LOYALTY_FILL_PER_SEASON = 12;
export const GRUDGE_FILL_PER_SEASON = 14;
// Bars drain this much a season when the people are no longer together (not on the same team) or no longer get on.
export const BOND_DECAY = 8;
// Labels of a bar by fill (the lower limit of each label).
export const LOYALTY_LABELS = [[0, "none"], [15, "acquainted"], [35, "attached"], [60, "devoted"], [85, "bound"]];
export const GRUDGE_LABELS = [[0, "none"], [15, "irritated"], [35, "resentful"], [60, "bitter"], [85, "sworn enemy"]];
// A loyalty bar adds this much (times its fill, 0 to 1) to how set a person is to keep a promise to the other and to stay with him.
export const BOND_KEEP_WEIGHT = 0.3;

// Relationship drift at the end of a season, by what happened: the team did better (+) or worse (-) than the journalists expected, minutes for rotation players, a hit when
// a trait that cares (winning) sees a losing team.
export const RELATION_DRIFT = { success: 5, failure: -6, minutesOk: 3, minutesShort: -4 };

// Staff changes at the end of a season (Ola: a low relationship between owner and coach can lead to a firing or a resignation, less so if the team is winning and
// the one deciding cares about winning). The chance is PRESSURE_SCALE times the pressure (0 to 1), which is the bad relationship, minus the loyalty bar, minus the
// winning trait times the team's success (a good finish) and plus it times a bad finish. Nobody leaves at a chance below FLOOR.
export const PRESSURE_SCALE = 0.6;
export const PRESSURE_FLOOR = 0.03;
export const GOOD_FINISH_RANK = 5;
export const BAD_FINISH_RANK = 11;

// Locks (Ola): a bar that reaches LOCK_FILL locks (a sworn enemy, a bound friend) and opens a dynamic slot. A person has at most MAX_LOCKS locks of each kind and at most
// MAX_DYNAMIC_SLOTS dynamic bars of each kind (so three locked and three dynamic). A person whose limit is below LOCK_FILL who stays at his limit for 3 (limit from
// LOCK_FAST_FROM), 4 (from LOCK_MID_FROM) or 5 seasons locks one label up; at most MAX_CAP_LOCKS of those.
export const LOCK_FILL = 85;
export const MAX_LOCKS = 3;
export const MAX_DYNAMIC_SLOTS = 3;
export const MAX_CAP_LOCKS = 2;
export const LOCK_FAST_FROM = 60;
export const LOCK_MID_FROM = 35;
// What fills a grudge (the same labels and the same limit rules as loyalty, reversed): a broken promise to him, an order against the GM's level (per level), a coach who
// keeps him on the bench (per season short of his minutes), being fired by the one in charge, and a relationship that stays bad (the season drift above).
export const GRUDGE_DRIVERS = { brokenPromise: 12, orderPerLevel: 3, benched: 3, fired: 25 };

// GM hiring by fit (Ola, 24 Dec): the weights of the four parts of getHiringFit. Reputation alone decides nothing.
export const HIRING = { type: 0.3, owner: 0.25, gm: 0.25, relationship: 0.2 };

// The baseline of relationships when a league is made (Ola, 24 Dec; docs/planned/league.md). From the 8-season harness (tools/leagueSim.js) a relation settles within about
// +-20 of 0 after 8 seasons with a small positive drift for owner-GM and owner-coach (mean +4 to +8) and a small negative one for coach-player (mean -6, from benching), so the
// start is drawn around these means, a little wider (a league has a history). mean and sd are in relation points (-100 to 100); `trait` adds up to +-TRAIT_SWING for people
// who think alike (winning and loyalty traits close together). A player's relation to his coach rises with his rank on the team. Pairs under MIN_STORED are not stored.
export const BASELINE = {
  ownerGm: { mean: 6, sd: 16 },
  ownerCoach: { mean: 4, sd: 16 },
  gmCoach: { mean: 5, sd: 16 },
  coachPlayer: { mean: -2, sd: 14, rankSwing: 10 },
  teammates: { mean: 3, sd: 13 },
  TRAIT_SWING: 8,
  MIN_STORED: 3,
  // Loyalty and grudge bars that go with a baseline relation: at or above BAR_UP loyalty starts at BAR_START, at or below -BAR_UP the grudge does.
  BAR_UP: 28,
  BAR_START: 20,
};
