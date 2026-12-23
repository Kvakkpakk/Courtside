// Who guards whom, and when the defense switches. Used for the transition matchup and for switches on a pick and roll. First guesses.
// The defense works toward the best matchup (the fewest points allowed). What a defender thinks a matchup is worth is its true value plus
// noise that shrinks with his defensiveIQ, so a low-IQ defense picks a worse matchup more often. A change only happens when it looks
// better by more than MATCHUP_SWITCH_THRESHOLD points.
export const MATCHUP_SWITCH_THRESHOLD = 0.05;
export const MATCHUP_NOISE_BASE = 0.12;
export const MATCHUP_NOISE_PER_IQ = 0.003;
export const MATCHUP_NOISE_MIN = 0.01;
export const MATCHUP_IQ_REFERENCE_RATING = 60;

// How much switching the coach allows (Ola: the players keep the options to do what they think is right, the coach sets how much
// switching is allowed). The setting scales the threshold above for switches on a pick and roll (not in transition, where the coach's
// lever is the crashing setting in outcomeConfig.js): "lastResort" needs a huge gain, so the defenders switch only when the matchup
// has been wrecked, "little" needs a clearly better matchup, "normal" is the threshold as it is, "much" switches for a small gain.
// The "switch" scheme (always switch on a pick and roll) is a coverage the coach chose on purpose and ignores this setting.
export const SWITCHING_LEVELS = { lastResort: 20, little: 3, normal: 1, much: 0.3 };
export const DEFAULT_SWITCHING = "normal";
