// Limits for the court checks (js/pages/courtChecks.js, the Shift+D overlay and checks/run_checks.mjs). A figure that breaks one of them is flagged, so a glitch is found by a number
// before it is found by eye. Feet and milliseconds. They are limits of what looks real, not tuning of the game.
export const COURT_CHECK = {
  // A person never moves faster than this (the run limit peaks at 1.5 x COURT_RUN_FEET_PER_SECOND), and the ball (a pass, a shot with its arc) never faster than this.
  personFeetPerSecond: 40,
  ballFeetPerSecond: 80,
  // Frames further apart than this (a stalled tab) are not measured.
  frameMaxMs: 100,
  // A figure's upright angle on the screen may be off by this many degrees at most (nobody upside down or tilted).
  uprightDegrees: 3,
  // Two players on the court closer than this for this long overlap.
  minGapFeet: 0.5,
  minGapMs: 500,
  // The ball with nobody and no hoop within this many feet, for this long, is lost.
  ballNearFeet: 6,
  hoopNearFeet: 9,
  ballLostMs: 300,
  // A player on the court (not the bench, coaches, referees) outside the lines by more than this many feet for this long (an inbounder stands just outside).
  outFeet: 6,
  outMs: 2500,
  // When an event's motion is over, the ball is within these feet of whom it should be with (checked this many ms before the motion ends).
  endNearFeet: { rebound: 4, pass: 4.5, steal: 4.5, made: 9 },
  endCheckBeforeMs: 30,
  // How many violations are kept.
  maxViolations: 400,
};
