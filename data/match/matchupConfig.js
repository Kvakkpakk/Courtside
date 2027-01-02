// Who guards whom, and when the defense switches. Used for the transition matchup and for switches on a pick and roll. First guesses.
// The defense works toward the best matchup (the fewest points allowed). What a defender thinks a matchup is worth is its true value plus
// noise that shrinks with his defensiveIQ, so a low-IQ defense picks a worse matchup more often. A change only happens when it looks
// better by more than MATCHUP_SWITCH_THRESHOLD points.
export const MATCHUP_SWITCH_THRESHOLD = 0.05;
