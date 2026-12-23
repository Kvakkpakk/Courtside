// What the handler reads of a shot or a pass (the labels in the player's pick prompt). First guesses, to tune.
// Openness is described in bands by the feet between the shooter and his defender. The bands are set from what the engine produces
// (measured on 300 possessions: 71% of the handler's own shots are within 0.5 feet of the defender, 42% of the catches, 77% of the
// catches within 1.5 feet), not from the 6 feet at which a shot counts as fully open (OPEN_DISTANCE_FEET). The handler's onBallIQ decides how clearly he reads
// it: the chance he reads the band next to the true one (one band too open or too tight) is READ_ERROR_AT_REFERENCE at the reference
// rating, falling with a higher rating (but never below READ_ERROR_FLOOR) and rising with a lower one, up to READ_ERROR_MAX. The mistake is rolled
// from the possession's own seed, so the same action reads the same way every time it is shown. Which pass receivers are listed at
// all is the vision roll (pass IQ), see visionConfig.js.
export const OPENNESS_BANDS = [
  { maxFeet: 0.5, label: "Smothered" },
  { maxFeet: 1.5, label: "Contested" },
  { maxFeet: 3, label: "Open" },
  { maxFeet: Infinity, label: "Wide open" },
];
export const READ_IQ_REFERENCE_RATING = 60;
export const READ_ERROR_AT_REFERENCE = 0.15;
// The misread chance never reaches zero (nobody is perfect, not even at 99). It falls from READ_ERROR_AT_REFERENCE at the reference
// rating toward READ_ERROR_FLOOR, halving the distance above the floor for every READ_ERROR_HALF_RATINGS rating points.
export const READ_ERROR_FLOOR = 0.05;
export const READ_ERROR_HALF_RATINGS = 20;
export const READ_ERROR_MAX = 0.45;

// The offset of the handler's defender: how far to one side of the handler he stands (feet, negative is the left side of the court, like
// the zones). Within OFFSET_SQUARE_FEET he is square, otherwise shaded to that side. A drive reads it (the lane he is beaten on).
// The handler misjudges it with the same chance as the openness (above): a square defender is read as shaded to a side, a shaded one
// as square or as shaded to the other side.
export const OFFSET_SQUARE_FEET = 1.5;

// The likelihood of success of an option, shown as one of five words (Ola: a word set per kind of option, never a number). The chance of
// success is the shot going in, the pass being completed, the drive beating the defender and the gamble getting the ball. A chance is
// in the first band whose limit it is below (limits has four numbers, labels five words, from least to most likely). The reader
// misjudges it like the openness: with the chance of his misread (see READ_ERROR_*) he reads the band next to the true one.
export const LIKELIHOOD_BANDS = {
  shoot: { labels: ["Bad look", "Tough", "Fair", "Good look", "Great look"], limits: [0.27, 0.34, 0.41, 0.48] },
  pass: { labels: ["Dangerous", "Risky", "Tight", "Clean", "Easy"], limits: [0.86, 0.89, 0.905, 0.92] },
  drive: { labels: ["Walled off", "Tough", "Even", "Advantage", "Blow-by"], limits: [0.3, 0.6, 0.8, 0.9] },
  gamble: { labels: ["Long shot", "Unlikely", "Fair shot", "Good chance", "Likely pick"], limits: [0.06, 0.1, 0.13, 0.15] },
};

// Measured on 400 possessions: a missed on-ball gamble costs 0.19 to 0.42 points (half of them 0.25 to 0.3), a missed lane gamble almost always
// the minimum (LANE_MIN_COST_POINTS, 0.2), so it reads as a small risk.
// How bad a missed gamble is, in points (the offset or the openness it gives the offense, see GAMBLE in gambleConfig.js), as a word.
export const RISK_BANDS = { labels: ["Small risk", "Risky", "Big risk"], limits: [0.22, 0.3] };
