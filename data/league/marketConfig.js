// The offseason in rounds (Ola, 24 Dec). The order: the Cup, the draft (the staff of that season is still in charge), the owners' market (free owners look to buy teams), the
// staffing market (GMs and coaches), then player free agency. Markets run in rounds with a limit of offers per team per round. First guesses.

// Owners' reverse free agency: a pool of free owners (rich people with no team). A team's owner is willing to sell by SELL_* (low morale, a bad finish, money talks).
export const OWNER_POOL_SIZE = 4;
export const OWNER_ROUNDS = 3;
export const OWNER_OFFERS_PER_TEAM_PER_ROUND = 1;
export const SELL_BASE = 0.02;
export const SELL_LOW_MORALE = 0.12;      // per 50 morale points under 50, times the share
export const SELL_BAD_FINISH = 0.08;      // when the team finished BAD_FINISH_RANK or worse
export const SELL_FINANCIAL = 0.1;        // times the owner's financial trait (0 to 1)
export const SELL_IMPATIENT = 0.08;       // times (1 - patience) of the owner
export const BAD_FINISH_RANK = 11;
// A free owner buys the team that fits his traits best: winning wants a good team, development wants a team with young players, financial wants a cheap one.
// A free owner who is not bought into a team in OWNER_ROUNDS stays in the pool; a seller joins it.

// Staffing: a team with an empty GM or coach seat makes up to STAFF_OFFERS_PER_ROUND offers per round, in STAFF_ROUNDS rounds; the candidate takes the best offer.
export const STAFF_ROUNDS = 3;
export const STAFF_OFFERS_PER_ROUND = 2;
// The pool is topped up so there are at least this many candidates more than seats.
export const STAFF_POOL_EXTRA = 2;

// Player free agency: teams with fewer than ROSTER_SIZE players make up to PLAYER_OFFERS_PER_ROUND offers per round, for at most PLAYER_ROUNDS rounds; after that the rest
// is filled at the minimum. A player takes the best offer by what he cares about (money, winning, playing time).
export const PLAYER_ROUNDS = 8;
export const PLAYER_OFFERS_PER_ROUND = 3;

// Recruiting (Ola, 24 Dec): the GM's own wish for his team type counts RECRUIT_OWN_WEIGHT, the coach's wish (what his top liked style favours) RECRUIT_COACH_WEIGHT times
// the relationship between GM and coach (0 to 1), the same way an owner pushes a GM. Points on the value scale.
export const RECRUIT_OWN_WEIGHT = 1;
export const RECRUIT_COACH_WEIGHT = 0.8;

// Loyalty in free agency: a player counts the strongest LOYALTY_TIES_LOOK ties (loyalty bar, relation, grudge) he has to people at the offering team, times his loyalty trait
// and LOYALTY_TIES_WEIGHT.
export const LOYALTY_TIES_LOOK = 4;
export const LOYALTY_TIES_WEIGHT = 1;

// Playing time in the contract (Ola, 24 Dec): at signing the contract carries the minutes a game the team gives him for his place on the roster by value (best first). A player
// who cares at least CONTRACT_MINUTES_CARE (his playingTime trait) also gets the GM's promise of those minutes, so the coach is pushed to keep it. After free agency the roster
// has changed: if his place now gives RENEGOTIATE_SLACK minutes or more away from the term, the term is rewritten to what his place gives. A cut costs the relation with the coach
// RENEGOTIATE_RELATION_HIT times how much he cares (per 10 minutes cut) and RENEGOTIATE_MORALE_HIT the same way.
export const MINUTES_BY_RANK = [39, 36, 32, 29, 25, 20, 18, 15, 12, 9, 6, 3];
export const CONTRACT_MINUTES_CARE = 50;
// Only a term of at least this many minutes becomes a promise by the coach (nobody promises a bench player 3 minutes).
export const CONTRACT_PROMISE_FROM = 12;
export const RENEGOTIATE_SLACK = 4;
export const RENEGOTIATE_RELATION_HIT = 4;
export const RENEGOTIATE_MORALE_HIT = 2;
export const RENEGOTIATE_RELATION_GAIN = 2;
// The share of a cut's relation hit the coach takes on top of the GM's (the GM makes the contract, the coach gives the minutes).
export const RENEGOTIATE_COACH_SHARE = 0.5;

// A fired player (coach or GM seat) gets this many offers from teams (the best fits), see getJobOffers.
export const JOB_OFFERS = 3;
