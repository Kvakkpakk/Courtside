// Newspapers and journalists (docs/planned/media.md). Papers are made per save: a name from the patterns below, a type, three journalists.

export const PAPER_COUNT = 4;
export const JOURNALISTS_PER_PAPER = 3;

// A paper's type sets what it values. weights multiply the newsworthiness of an event type (default 1).  Papers have no home team (Ola, 24 Dec: it would be unfair to the other teams); the four types are the four papers.
// fixationChance is the chance that a journalist fixes on a person or a team and keeps writing about him or it.
export const PAPER_TYPES = [
  { id: "factual", label: "Factual", voice: "factual", fixationChance: 0.15,
    weights: { ownerBuys: 1.5, fanCrisis: 2, megaStar: 2, leagueMeeting: 1.6, ownerQuiet: 1, boardShift: 1.3, newCoach: 1.2, champion: 2, cupChampion: 2.2, leaderPoints: 1.3, leaderAssists: 1.2, leaderBoards: 1.2, leaderDefense: 1.2, star: 1.5, trade: 1.4, riser: 1.3, retirement: 1.3, topPick: 1.4, upset: 1, blowout: 0.8, thriller: 0.9, scoringNight: 0.9, cinderella: 0.9, flop: 0.9, winless: 0.5, nickname: 0.3 } },
  { id: "tabloid", label: "Tabloid", voice: "tabloid", fixationChance: 0.45,
    weights: { ownerBuys: 1.5, fanCrisis: 2, megaStar: 2, leagueMeeting: 1.6, ownerQuiet: 1, boardShift: 1.3, newCoach: 1.2, champion: 1.1, cupChampion: 1.4, upset: 1.9, blowout: 1.6, thriller: 1.4, scoringNight: 1.8, star: 1.3, flop: 2, winless: 1.8, cinderella: 1.3, nickname: 2.2, trade: 1.6, retirement: 1.2, leaderPoints: 0.6, leaderAssists: 0.4, leaderBoards: 0.4, leaderDefense: 0.4, riser: 0.7, topPick: 1.2 } },
  { id: "analytical", label: "Analytical", voice: "analytical", fixationChance: 0.1,
    weights: { ownerBuys: 1.5, fanCrisis: 2, megaStar: 2, leagueMeeting: 1.6, ownerQuiet: 1, boardShift: 1.3, newCoach: 1.2, champion: 1.2, cupChampion: 1.4, leaderAssists: 1.8, leaderBoards: 1.6, leaderDefense: 1.9, leaderPoints: 1.1, star: 1.4, riser: 2, cinderella: 1.6, flop: 1.5, trade: 1.5, topPick: 1.6, thriller: 0.8, blowout: 0.8, upset: 1.1, scoringNight: 0.6, winless: 0.6, nickname: 0.2, retirement: 1 } },
  { id: "contrarian", label: "Contrarian", voice: "contrarian", fixationChance: 0.4,
    weights: { ownerBuys: 1.5, fanCrisis: 2, megaStar: 2, leagueMeeting: 1.6, ownerQuiet: 1, boardShift: 1.3, newCoach: 1.2, upset: 2, flop: 2.2, cinderella: 1.8, winless: 1.4, champion: 0.8, cupChampion: 1, star: 0.8, nickname: 1.5, riser: 1.2, trade: 1.5, thriller: 1.1, scoringNight: 1, blowout: 1.2, leaderPoints: 0.5, leaderAssists: 0.5, leaderBoards: 0.5, leaderDefense: 0.5, retirement: 1, topPick: 1 } },
];

// Paper names: pattern + noun (+ adjective, or the league's own city). 4 papers share no noun.
export const PAPER_PATTERNS = [
  "The {noun}", "The Daily {noun}", "The {adjective} {noun}",
  "The {basketball} {noun}", "{basketball} {noun}", "The Weekly {noun}", "The Evening {noun}", "The {adjective} {basketball} {noun}",
];
export const PAPER_NOUNS = [
  "Herald", "Courier", "Gazette", "Tribune", "Chronicle", "Dispatch", "Ledger", "Standard", "Observer", "Sentinel", "Beacon", "Clarion", "Bulletin", "Telegraph", "Post", "Times", "Journal", "Register", "Mirror", "Echo",
  "Messenger", "Record", "Argus", "Star", "Sun", "Globe", "Inquirer", "Examiner", "Banner", "Crier", "Pennant", "Whistle", "Horn", "Scoreboard", "Press", "Digest", "Review", "Monitor", "Voice", "Report",
  "Wire", "Lantern", "Compass", "Almanac", "Sentry", "Vanguard", "Trumpet", "Bugle", "Reporter", "Tattler", "Whisper", "Rumor", "Gossip", "Insider", "Pulse", "Beat", "Ticker", "Spotlight", "Headline", "Front Page",
  "Late Edition", "Final Edition", "Sports Page", "Box Score", "Report Card", "Telegram", "Intelligencer", "Advertiser", "Recorder", "Enquirer", "Chronicler", "Townsman", "Citizen", "Patriot", "Union", "Independent", "Free Press", "Morning Call", "Night Owl", "Early Bird",
];
export const PAPER_ADJECTIVES = [
  "Daily", "Morning", "Evening", "Weekly", "Independent", "Honest", "Plain", "Loud", "Sharp", "Bold", "Brave", "True", "Free", "Fair", "Quick", "Late", "Early", "Midnight", "Sunday", "Golden",
  "Silver", "Iron", "Northern", "Southern", "Eastern", "Western", "Grand", "Royal", "Common", "Local",
];
export const PAPER_BASKETBALL_WORDS = [
  "Hardwood", "Baseline", "Fastbreak", "Paint", "Rim", "Buzzer", "Glass", "Hoop", "Tip-Off", "Pivot", "Triple", "Dribble", "Rebound", "Assist", "Crossover", "Layup", "Backboard", "Timeout", "Sideline", "Bench",
];

// Journalists: names come from the player name pools. A journalist has a skill for reading teams (how close his rankings are), and a voice leaning inherited from the paper.
export const JOURNALIST_SKILL = { average: 50, spread: 14, min: 20, max: 85 };
// The noise (rating points) a journalist's ranking puts on a team's strength: a better journalist has less.
export const RANKING_NOISE_BEST = 1.2;
export const RANKING_NOISE_WORST = 5;

// A front page: a lead and this many smaller stories.
export const FRONT_PAGE_STORIES = 4;
// An event is only news above this newsworthiness (before the paper's weights).
export const MIN_NEWSWORTHINESS = 0.15;
// A journalist's fixation (a player or a team he keeps writing about) multiplies the newsworthiness of stories on it.
export const FIXATION_BOOST = 1.8;
// The reputation a journalist gains for a story that leads the front page, and loses a little for none in a long time.
export const LEAD_REPUTATION = 2;
// How many places a team must beat or miss its strength rank by to be a Cinderella or a flop.
export const SURPRISE_PLACES = 5;
// An upset: the winner's strength rank is this many places worse than the loser's.
export const UPSET_GAP = 5;
// A close game: decided by this many points or fewer. A rout: by this many or more.
export const THRILLER_MARGIN = 3;
export const BLOWOUT_MARGIN = 35;
// The best single game of a tournament is news from this many points.
export const SCORING_NIGHT_MIN = 38;
// Leaders need this many games.
export const LEADER_MIN_GAMES = 3;
