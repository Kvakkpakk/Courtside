// Personality traits (Ola, 24 Dec): one set of traits for every kind of person (player, coach, GM, owner, journalist), 0 to 100, on the same scale.
// First guesses; everything here can move to settings. The code is js/league/personality.js.
export const TRAITS = [
  { id: "coachability", label: "Coachability", text: "How far a person can be pushed or directed by the one in charge of him, and how much it costs him." },
  { id: "winning", label: "Winning", text: "How much he cares about results, over everything else." },
  { id: "loyalty", label: "Loyalty", text: "How set he is to keep a promise and to stay, and how long a bad time lasts before he looks elsewhere." },
  { id: "negotiation", label: "Negotiation", text: "How well he argues his case: for a better deal, against an order, for a promise." },
  { id: "financial", label: "Financial", text: "How much money decides for him." },
  { id: "playingTime", label: "Playing time", text: "How much minutes and role decide for him." },
  { id: "development", label: "Development", text: "How much he cares about getting better, or making others better, over results." },
  { id: "patience", label: "Patience", text: "How long he waits before he acts on a bad state." },
];

// The mean of each trait by kind of person (the rest is noise), so owners care about money and patience and players about minutes.
export const TRAIT_MEANS = {
  player: { coachability: 55, winning: 55, loyalty: 50, negotiation: 45, financial: 55, playingTime: 60, development: 55, patience: 45 },
  coach: { coachability: 60, winning: 65, loyalty: 55, negotiation: 55, financial: 40, playingTime: 40, development: 55, patience: 50 },
  gm: { coachability: 55, winning: 60, loyalty: 50, negotiation: 65, financial: 55, playingTime: 35, development: 50, patience: 55 },
  owner: { coachability: 40, winning: 60, loyalty: 55, negotiation: 60, financial: 65, playingTime: 30, development: 40, patience: 45 },
  journalist: { coachability: 50, winning: 50, loyalty: 50, negotiation: 50, financial: 50, playingTime: 40, development: 50, patience: 50 },
};
export const TRAIT_SPREAD = 18;

// A player's coachability type (data/player/behaviorConfig.js) sets his coachability trait; the rest of the range is the noise around it.
export const COACHABILITY_BY_TYPE = { immovable: 10, stubborn: 30, normal: 55, coachable: 80 };

// What a person cares about shifts with his stage (Ola, 24 Dec): the trait is the base, these multiply it for a player, so a hit to morale lands on what he cares about at that
// moment. Young: before peak age minus YOUNG_YEARS; past prime: after peak age plus PAST_YEARS; top: value rank in the top TOP_SHARE of the league's players.
export const STAGE = { YOUNG_YEARS: 2, PAST_YEARS: 3, TOP_SHARE: 0.1 };
export const STAGE_MULTIPLIER = {
  young: { playingTime: 1.4, development: 1.5, winning: 0.8, financial: 0.8 },
  prime: { winning: 1.3, financial: 0.9 },
  top: { winning: 1.35 },
  past: { financial: 1.5, playingTime: 0.8, development: 0.4, winning: 1.1 },
};
// How a morale hit is scaled by a trait: a person at CARE_NEUTRAL feels it as given; at 100 he feels CARE_MAX times, at 0 he feels CARE_MIN times.
export const CARE = { NEUTRAL: 50, MAX: 1.8, MIN: 0.3 };
