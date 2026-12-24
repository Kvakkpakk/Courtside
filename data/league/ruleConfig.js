// The rules a league meeting can change (Ola, 24 Dec: "what rules are allowed to be adjusted in league meetings"). A DESIGN LIST, not built: each rule names the constant it would change,
// the range a meeting may move it in, and the fan values it serves (js/media/fans.js: a league in a fan crisis puts the rules of its weakest values on the agenda).
export const MEETING_RULES = [
  { id: "salaryCap", label: "Salary cap", constant: "SALARY_CAP in contractConfig.js", range: "+-20%", serves: ["winning", "underdogs"], text: "A lower cap evens the teams out; a higher one favors the rich." },
  { id: "minutesCap", label: "Minutes cap in tournament 3", constant: "minutesCap of the step in seasonConfig.js", range: "28 to 38, or none", serves: ["ego", "underdogs"], text: "Stars play less, benches matter more.", built: true, key: "minutesCap", steps: [28, 30, 32, 34, 36, 38, null], start: 32, moves: { ego: 1, underdogs: -1 } },
  { id: "foulFloor", label: "Lowest foul level that is called", constant: "rules.foulFloor, read by the match engine", range: "all fouls / no incidental contact / hard and flagrant only / flagrant only", serves: ["toughness", "scoring", "spectacle"], text: "Step 1: incidental contact (a reach-in, a hand check, a swipe at the ball, a moving screen) is play on; contact on a shooter, a drive or a rebound is still called. Step 2: only hard and flagrant fouls are called. Step 3: only flagrant.", built: true, key: "foulFloor", steps: [0, 1, 2, 3], start: 0, moves: { toughness: 1, scoring: 1, spectacle: 1 }, crisisOnlyFrom: 3 },
  { id: "foulLimit", label: "Fouls to foul out", constant: "FOUL_OUT in foulConfig.js", range: "5 to 7", serves: ["toughness", "scoring"], text: "More fouls allowed means rougher defense." },
  { id: "hardFoulLine", label: "Hard-foul line and penalty", constant: "foulHardnessConfig.js", range: "strict to lenient", serves: ["toughness", "spectacle"], text: "How roughly the referees are told to call it." },
  { id: "cupFormat", label: "Cup format", constant: "CUP_WINS, cup size in seasonConfig.js", range: "top 4 / 8 / 12; best of 1, 3, 5", serves: ["winning", "spectacle"], text: "A bigger field gives more teams a reason to care." },
  { id: "fourthMultiplier", label: "Tournament 4 circuit points", constant: "CIRCUIT_POINTS_MULTIPLIER in seasonConfig.js", range: "1x to 2x", serves: ["winning", "drama"], text: "How much the last tournament decides." },
  { id: "rosterSize", label: "Roster size", constant: "roster size in the generator and market config", range: "11 to 13", serves: ["youth"], text: "More spots for prospects and for depth." },
  { id: "draftLottery", label: "Draft order", constant: "getDraftOrder in offseason.js", range: "worst picks first / weighted lottery", serves: ["youth", "underdogs", "drama"], text: "A lottery keeps bad teams hopeful." },
  { id: "contractLength", label: "Longest contract", constant: "contractConfig.js", range: "3 to 6 years", serves: ["loyalty", "drama"], text: "Longer contracts keep stars in one place." },
  { id: "tradeWindows", label: "Trade windows", constant: "SEASON_STEPS windows", range: "1 to 3", serves: ["drama"], text: "More windows, more moves." },
  { id: "actionClock", label: "Action clock", constant: "not built (forced shot at zero)", range: "18 to 30 s", serves: ["scoring", "spectacle"], text: "A shorter clock raises the pace and the scores." },
];

// The league meeting is a vote of the 16 owners (Ola, 24 Dec). The league's lacking fan value picks the rule on the agenda and the direction (MEETING_RULES moves); each owner then votes by:
//  - the pressure from the fans: how far the pool has fallen (normal years only the gap of that value, in a crisis the whole fall), weighted by his financial trait;
//  - what the change does to his own team (its roster against the league, see getTeamEffect in js/league/meeting.js), weighted by his winning trait;
//  - the status quo: a team high in the table has little reason to change a rule that works for it, weighted by his patience and by how high the team ended.
// The change passes with at least PASS_VOTES of the votes. Every meeting can move a rule either way: if the fans' direction is closed (the end of the steps, or a step only a crisis opens),
// the rule is proposed the other way, with the fans' pressure against it. In a crisis more rules are on the agenda (rulesLooked) and the fans' pressure is much larger, so the vote is easier to carry,
// but an owner on top still holds it back unless the change favors his team.
export const MEETING = {
  normal: { rulesLooked: 1, pressureScale: 0.45 },
  crisis: { rulesLooked: 3, pressureScale: 1.6 },
};
export const VOTE = {
  PASS_VOTES: 10,      // at least this many of the 16 for a change to pass
  FANS_WEIGHT: 1,      // x pressure x financial/50
  SELF_WEIGHT: 1.1,    // x team effect (-1 to 1) x winning/50
  STATUS_WEIGHT: 0.7,  // x standing (1 top, 0 last) x patience/50
  NOISE: 0.12,
};
