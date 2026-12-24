// Season tags (Ola, 24 Dec): every team gets a mode when the season starts (after the whole offseason), from its average power ranking (the journalists' expected finish), its
// young high-potential players, and its owner. First guesses.
export const MODES = [
  { id: "contender", label: "Contender", text: "Good and in its window: wins now, the best players play the most.", favours: "top" },
  { id: "rising", label: "Rising contender", text: "Good and young: the core is still growing into the top.", favours: "top" },
  { id: "lastDance", label: "Last dance", text: "Good, but the core is past its prime: this is the window.", favours: "top" },
  { id: "starDriven", label: "Star-driven", text: "One player far above the rest carries the team.", favours: "top" },
  { id: "deep", label: "Deep team", text: "No big star, but many good players: a balanced rotation.", favours: "spread" },
  { id: "developing", label: "Developing", text: "A bad team with young high-potential players: they play, and are allowed to lose.", favours: "young" },
  { id: "rebuilding", label: "Rebuilding", text: "A bad team without the young pieces yet: gives minutes to the young it has and collects more.", favours: "young" },
  { id: "tanking", label: "Tanking", text: "Bad, old and going nowhere: the owner has the patience to take the losses.", favours: "young" },
  { id: "retooling", label: "Retooling", text: "Bad, but the owner wants wins now: veterans get the minutes.", favours: "vets" },
  { id: "middle", label: "Middle of the pack", text: "Neither winning now nor building: a steady rotation.", favours: "spread" },
];
// The thresholds of the tags (first guesses; the multi-season harness in tools/leagueSim.js shows what forms).
export const CONTENDER_RANK = 5;
export const BAD_RANK = 9;
// Age of the team's best TOP_LOOK players against their peak age (average years past peak): under YOUNG_CORE it is young, over OLD_CORE it is old.
export const TOP_LOOK = 8;
export const YOUNG_CORE = -1;
export const OLD_CORE = 1.5;
// Star-driven: the best player's value over the average of the next four is at least STAR_GAP points (value points).
export const STAR_GAP = 6.5;
// Deep: no star (the gap is under DEEP_GAP) and the eighth player is within DEEP_DROP of the first.
export const DEEP_GAP = 3.5;
// A young high-potential player: below peak age by YOUNG_YEARS and a potential in the top POTENTIAL_SHARE of the league's players, among the team's best YOUNG_LOOK players.
export const YOUNG_YEARS = 2;
export const POTENTIAL_SHARE = 0.25;
export const YOUNG_LOOK = 12;
// Developing needs at least this many of them.
export const YOUNG_NEEDED = 3;
// How much an owner's traits move a team's rank limits: winning raises the contender's rank limit, patience and development lower the bad rank limit (an owner who waits).
export const OWNER_RANK_SHIFT = 3;
// A bad team is "tanking" when its core is old and the owner's patience is at least TANK_PATIENCE; "retooling" when the owner's winning is at least RETOOL_WINNING.
export const TANK_PATIENCE = 55;
export const RETOOL_WINNING = 62;

// What a coach likes, 0 to 1 from his traits and stats: the sum of these weights, then the modes are ranked and the top 3 are shown.
export const COACH_LIKES = {
  contender: { trait: { winning: 0.5, patience: -0.1 }, stat: { tactics: 0.2, defense: 0.1 }, reputation: 0.2 },
  rising: { trait: { winning: 0.2, development: 0.3, patience: 0.1 }, stat: { development: 0.2, tactics: 0.1 }, reputation: 0.1 },
  lastDance: { trait: { winning: 0.4, loyalty: 0.2 }, stat: { fatigueManagement: 0.2, tactics: 0.1 }, reputation: 0.2 },
  starDriven: { trait: { winning: 0.3, coachability: -0.2 }, stat: { offense: 0.3 }, reputation: 0.2 },
  deep: { trait: { coachability: 0.2, loyalty: 0.1 }, stat: { fatigueManagement: 0.3, tactics: 0.2 }, reputation: 0 },
  developing: { trait: { development: 0.5, patience: 0.2 }, stat: { development: 0.3 }, reputation: 0 },
  rebuilding: { trait: { patience: 0.4, development: 0.2, winning: -0.2 }, stat: { development: 0.2 }, reputation: -0.1 },
  tanking: { trait: { patience: 0.5, winning: -0.3 }, stat: { development: 0.1 }, reputation: -0.2 },
  retooling: { trait: { winning: 0.3, negotiation: 0.2 }, stat: { tactics: 0.2, defense: 0.2 }, reputation: 0.1 },
  middle: { trait: { loyalty: 0.2, coachability: 0.2 }, stat: { fatigueManagement: 0.3 }, reputation: 0 },
};

// Minutes: how many points per possession (the engine's unit, like MINUTE_BOOST_POINTS) the mode adds to the players it favours, at full conviction.
// A coach follows the mode of his team by how high he ranks it among his likes: first 1, second 0.6, third 0.3, last 0.1.
export const MODE_BOOST_POINTS = 0.006;
export const CONVICTION_BY_PLACE = [1, 0.6, 0.3, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1];
// Contender favours the top PLAYERS by value; developing and rebuilding favour the young high-potential players (rebuilding also takes the young without the potential).
export const CONTENDER_TOP = 5;
// A coach with a loyalty bar to a player at or above PLEASE_FROM (the label index: 2 = attached) gives up his own mode for him: the player's boost is his wanted minutes,
// at PLEASE_POINTS per possession times the bar's fill.
export const PLEASE_FROM = 35;
export const PLEASE_POINTS = 0.008;

// How far a team's style moves from its preseason rank to its rank in the circuit points after each tournament (see updateCurrentModes): 0 stays, 1 follows the table fully.
export const CURRENT_WEIGHT = 0.6;

// The final push (Ola, 24 Dec): before the last tournament every team that still has a real chance at the Cup (top 8 by circuit points) plays for the win whatever its tag,
// the coach leans harder on the best players. A team is in reach when it is no more than HOPEFUL_GAP circuit points from the 8th place (above or below it), which is a bit
// under what the last tournament gives (240 for the title). Its boost is multiplied by HOPEFUL_BOOST_MULT and a team that is not already playing for the win plays as a
// "final push" (the top players favoured, like a contender). Cleared after the last tournament.
export const HOPEFUL_TOURNAMENT = 3;
export const HOPEFUL_GAP = 100;
export const HOPEFUL_BOOST_MULT = 2.5;
