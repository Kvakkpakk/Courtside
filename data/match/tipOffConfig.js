// The tip-off that starts a game (Ola). Each team sends the player of its lineup with the best tip score, the one most likely to win it. The score is his height, his vertical leap and his
// offensive rebounding, plus luck, and the higher score wins the tip: his team has the first possession. The team that lost the tip
// starts the second and third quarters, the winner the fourth (see playGame). First guesses, to tune.
//
// Height counts in points per centimetre above the reference, the ratings in points per rating point. Luck is a random amount between
// minus and plus TIP_LUCK_POINTS added to each jumper's score.
export const TIP_HEIGHT_REFERENCE_CM = 200;
export const TIP_POINTS_PER_CM = 2;
// Wingspan counts in points per centimetre above the reference (the reach for the ball).
export const TIP_WINGSPAN_REFERENCE_CM = 206;
export const TIP_POINTS_PER_WINGSPAN_CM = 1;
export const TIP_VERTICAL_WEIGHT = 0.5;
export const TIP_OFFENSIVE_REBOUNDING_WEIGHT = 0.3;
export const TIP_LUCK_POINTS = 15;
