// The fouls that are not shooting fouls (Ola), and where they happen. All first guesses, to tune. Each is the chance at that spot. A defensive foul gives the
// fouled player two free throws when the defense is in the bonus (TEAM_FOUL_BONUS in gameConfig.js), otherwise it only stops the play and the offense keeps the ball
// (the possession goes on). An offensive foul is a dead-ball turnover for the one who commits it (it counts as a personal foul, not as a team foul).
//   reach     a failed gamble on the ball: the defender reaches in
//   lane      a failed gamble in a passing lane: the defender holds or bumps
//   charge    a drive that is stopped by the defender in front of him: the handler runs him over
//   boardsDefense  fighting for the rebound after a missed shot: a defender fouls
//   boardsOffense  the same, an offensive player fouls
//   screen    an off-ball screen: the screener moves (an illegal screen)
export const FOUL_SPOTS = {
  reach: 0.12,
  lane: 0.05,
  charge: 0.06,
  boardsDefense: 0.025,
  boardsOffense: 0.015,
  screen: 0.006,
};
